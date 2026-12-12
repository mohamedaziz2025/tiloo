const router = require('express').Router();
const { Child, Usage, GameResult, Mission, Video, Friendship, User, StarTx, Challenge, Conversation } = require('../models');
const { authenticate, requireAdult, requireParent, loadOwnChild, sign } = require('../middleware/auth');
const { HttpError, wrap, randomCode, dayKey, ageOf } = require('../utils');
const { PRESETS, presetForAge, summary } = require('../services/presets');
const { THEMES, GAMES } = require('../services/catalog');
const usageSvc = require('../services/usage');
const realtime = require('../services/realtime');
const { assertLimit } = require('../services/access');

router.use(authenticate, requireAdult);

const CHILD_COLORS = ['#FF7A45', '#1FB5C9', '#2FCB8B', '#8C7BF7', '#FFC933'];

async function uniqueFriendCode() {
  for (;;) {
    const code = randomCode(6);
    if (!(await Child.exists({ friendCode: code }))) return code;
  }
}

router.get(
  '/',
  wrap(async (req, res) => res.json(await Child.find({ family: req.familyId }).sort({ createdAt: 1 })))
);

router.get('/presets', (req, res) => {
  const age = Number(req.query.age || 10);
  const key = presetForAge(age);
  res.json({ key, preset: PRESETS[key], summary: summary(PRESETS[key]), all: PRESETS });
});

router.post(
  '/',
  requireParent,
  wrap(async (req, res) => {
    const { firstName, grade, color, avatar, passions } = req.body || {};
    if (!firstName) throw new HttpError(400, 'Le prénom est requis');
    const count = await Child.countDocuments({ family: req.familyId });
    await assertLimit(req, 'maxChildren', count);
    // Date de naissance complète (jj/mm/aaaa) ou seulement l'année.
    const birthDate = req.body.birthDate ? new Date(req.body.birthDate) : undefined;
    const birthYear = birthDate && !Number.isNaN(birthDate.getTime()) ? birthDate.getFullYear() : Number(req.body.birthYear) || undefined;
    const age = ageOf(birthYear);
    if (age < 7 || age > 15) throw new HttpError(400, 'Tiloo est fait pour les 8-14 ans');
    const child = await Child.create({
      family: req.familyId,
      firstName: String(firstName).trim(),
      birthYear,
      birthDate: birthDate && !Number.isNaN(birthDate.getTime()) ? birthDate : undefined,
      grade,
      color: color || CHILD_COLORS[count % CHILD_COLORS.length],
      avatar,
      passions,
      friendCode: await uniqueFriendCode(),
      settings: PRESETS[presetForAge(age)],
    });
    await Conversation.create({ kind: 'family', title: 'Ma famille', children: [child._id], users: (await User.find({ family: req.familyId })).map((u) => u._id) });
    res.status(201).json(child);
  })
);

router.get('/:id', wrap(async (req, res) => res.json(await loadOwnChild(req, req.params.id))));

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    for (const k of ['firstName', 'birthYear', 'birthDate', 'grade', 'color', 'passions', 'pseudo']) if (req.body[k] !== undefined) child[k] = req.body[k];
    if (req.body.avatar) child.avatar = { ...child.avatar.toObject(), ...req.body.avatar };
    await child.save();
    res.json(child);
  })
);

router.delete(
  '/:id',
  requireParent,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    await Friendship.deleteMany({ $or: [{ a: child._id }, { b: child._id }] });
    await Child.deleteOne({ _id: child._id });
    res.json({ ok: true });
  })
);

/* Réglages */

const deepMerge = (target, src) => {
  for (const [k, v] of Object.entries(src || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) target[k] = deepMerge({ ...(target[k] || {}) }, v);
    else target[k] = v;
  }
  return target;
};

router.put(
  '/:id/settings',
  requireParent,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const current = child.settings.toObject();
    child.settings = deepMerge(current, { ...req.body, preset: 'custom' });
    await child.save();
    realtime.toChild(child._id, 'settings', child.settings);
    res.json(child.settings);
  })
);

router.post(
  '/:id/settings/preset',
  requireParent,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const key = req.body.preset || presetForAge(child.age);
    if (!PRESETS[key]) throw new HttpError(400, 'Modèle inconnu');
    child.settings = { ...child.settings.toObject(), ...PRESETS[key] };
    await child.save();
    realtime.toChild(child._id, 'settings', child.settings);
    res.json(child.settings);
  })
);

/* Passer la main : jeton de session enfant (appareil partagé ou appareil de l'enfant) */

router.post(
  '/:id/session',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const token = sign({ sub: String(child._id), kind: 'child', family: String(child.family) }, '365d');
    res.json({ token, child });
  })
);

/* Pause à distance (« à table ! ») */

router.post(
  '/:id/pause',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const minutes = Number(req.body.minutes || 30);
    child.pause = { active: true, reason: req.body.reason || 'meal', startedAt: new Date(), until: new Date(Date.now() + minutes * 60000) };
    await child.save();
    realtime.toChild(child._id, 'pause', child.pause);
    res.json(child.pause);
  })
);

router.delete(
  '/:id/pause',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    child.pause = { active: false };
    await child.save();
    realtime.toChild(child._id, 'pause', child.pause);
    res.json({ ok: true });
  })
);

/* Tableau de bord */

const minutes = (u) => Math.round((u?.seconds || 0) / 60);
const mapToObj = (m) => (m instanceof Map ? Object.fromEntries(m) : m || {});

function sentence(today, avg, topThemes) {
  let s;
  if (!avg) s = 'Première semaine avec Tiloo.';
  else if (today > avg * 1.3) s = 'Un peu plus que d’habitude.';
  else if (today < avg * 0.7) s = 'Moins que d’habitude.';
  else s = 'Comme d’habitude.';
  if (topThemes.length) {
    const labels = topThemes.map((t) => (THEMES.find((x) => x.key === t)?.label || t).toLowerCase());
    s += ` Surtout ${labels.length > 1 ? `de l’${labels[0]} et du ${labels[1]}` : `de ${labels[0]}`}.`;
    s = s.replace('de l’sciences', 'des sciences').replace('du maths', 'des maths').replace('de l’animaux', 'des animaux');
  }
  return s;
}

async function dashboard(child) {
  const days = [...Array(7)].map((_, i) => dayKey(new Date(Date.now() - (6 - i) * 86400000)));
  const usages = await Usage.find({ child: child._id, date: { $in: days } });
  const byDate = Object.fromEntries(usages.map((u) => [u.date, u]));
  const today = byDate[dayKey()];
  const state = usageSvc.timeState(child, today);
  const past = days.slice(0, 6).map((d) => minutes(byDate[d])).filter((m) => m > 0);
  const avg = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;

  const themes = {};
  const activity = { videos: 0, games: 0, chat: 0, create: 0, other: 0 };
  for (const u of usages) {
    for (const [k, v] of Object.entries(mapToObj(u.themes))) themes[k] = (themes[k] || 0) + v;
    for (const [k, v] of Object.entries(mapToObj(u.byActivity))) activity[k in activity ? k : 'other'] += v;
  }
  const topThemes = Object.entries(themes).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);

  const since = new Date(Date.now() - 30 * 86400000);
  const results = await GameResult.find({ child: child._id, createdAt: { $gte: since } });
  const subjects = {};
  for (const r of results) {
    const s = (subjects[r.subject] ||= { subject: r.subject, games: 0, score: 0, total: 0 });
    s.games++; s.score += r.score || 0; s.total += r.total || 0;
  }
  const progress = Object.values(subjects).map((s) => ({
    ...s,
    label: GAMES.find((g) => g.subject === s.subject)?.subjectLabel || s.subject,
    rate: s.total ? Math.round((s.score / s.total) * 100) : 0,
  }));

  const missionsToday = await Mission.countDocuments({ child: child._id, status: 'done', confirmedAt: { $gte: new Date(`${dayKey()}T00:00:00`) } });
  return {
    child,
    today: {
      minutes: minutes(today),
      limit: state.limit,
      videos: today?.videos?.length || 0,
      games: today?.games || 0,
      messages: today?.messages || 0,
      missions: missionsToday,
      learned: today?.learned || [],
      sentence: sentence(minutes(today), avg, topThemes),
    },
    state,
    week: days.map((d) => ({ date: d, minutes: minutes(byDate[d]) })),
    activity,
    themes: Object.entries(themes).sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count, label: THEMES.find((t) => t.key === key)?.label || key })),
    progress,
    streak: child.streak,
    stars: child.stars,
  };
}

router.get('/:id/dashboard', wrap(async (req, res) => res.json(await dashboard(await loadOwnChild(req, req.params.id)))));

// Résumé hebdomadaire : appris, créé, joué avec, réussites.
router.get(
  '/:id/weekly',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const since = new Date(Date.now() - 7 * 86400000);
    const days = [...Array(7)].map((_, i) => dayKey(new Date(Date.now() - i * 86400000)));
    const usages = await Usage.find({ child: child._id, date: { $in: days } });
    const learned = [...new Set(usages.flatMap((u) => u.learned || []))];
    const playedWith = [...new Set(usages.flatMap((u) => u.playedWith || []))];
    const videos = await Video.find({ child: child._id, createdAt: { $gte: since } }).select('title status');
    const games = await GameResult.countDocuments({ child: child._id, createdAt: { $gte: since } });
    const missions = await Mission.find({ child: child._id, status: 'done', confirmedAt: { $gte: since } }).select('title stars');
    const challenges = await Challenge.find({ 'participants.child': child._id, updatedAt: { $gte: since } }).select('title participants');
    const stars = await StarTx.aggregate([{ $match: { child: child._id, createdAt: { $gte: since }, amount: { $gt: 0 } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]);
    const totalMin = usages.reduce((a, u) => a + minutes(u), 0);
    res.json({
      child: { id: child._id, firstName: child.firstName, color: child.color },
      minutes: totalMin,
      learned,
      created: videos,
      games,
      playedWith,
      missions,
      challengesDone: challenges.filter((c) => c.participants.some((p) => String(p.child) === String(child._id) && p.status === 'done')).length,
      stars: stars[0]?.sum || 0,
      streak: child.streak,
    });
  })
);

/* Contacts de l'enfant */

router.get(
  '/:id/contacts',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const list = await Friendship.find({ $or: [{ a: child._id }, { b: child._id }], status: { $in: ['accepted', 'blocked'] } })
      .populate('a', 'firstName avatar color family')
      .populate('b', 'firstName avatar color family');
    const out = [];
    for (const f of list) {
      const other = String(f.a._id) === String(child._id) ? f.b : f.a;
      const parent = await User.findOne({ family: other.family, role: 'parent' }).select('name');
      out.push({ id: f._id, status: f.status, since: f.acceptedAt || f.createdAt, child: { id: other._id, firstName: other.firstName, avatar: other.avatar, color: other.color }, parentName: parent?.name });
    }
    res.json(out);
  })
);

router.delete(
  '/:id/contacts/:fid',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    const f = await Friendship.findOne({ _id: req.params.fid, $or: [{ a: child._id }, { b: child._id }] });
    if (!f) throw new HttpError(404, 'Contact introuvable');
    f.status = req.query.block ? 'blocked' : 'removed';
    if (req.query.block) f.blockedBy = req.familyId;
    await f.save();
    res.json({ ok: true });
  })
);

router.get(
  '/:id/videos',
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.id);
    res.json(await Video.find({ child: child._id, status: { $ne: 'removed' } }).sort({ createdAt: -1 }));
  })
);

module.exports = router;
module.exports.dashboard = dashboard;
