const router = require('express').Router();
const { Child, Mission, Note, Challenge, Friendship, Video, Conversation, Message, User, Reel } = require('../models');
const { authenticate, requireChild } = require('../middleware/auth');
const { HttpError, wrap, dayKey } = require('../utils');
const usageSvc = require('../services/usage');
const { accessOf, reelQuota, FREE_SUBJECTS } = require('../services/access');
const { OFFSCREEN_IDEAS } = require('../services/catalog');
const { uploader, mediaUrl } = require('../services/upload');
const realtime = require('../services/realtime');
const { goalOf } = require('../services/goal');
const stars = require('../services/stars');
const tiloo = require('../services/tiloo');

/* --- Messages de Tiloo écrits par le parent (côté adulte) --- */
const adult = require('express').Router();
const { requireAdult, loadOwnChild } = require('../middleware/auth');
adult.use(authenticate, requireAdult);
adult.get(
  '/',
  wrap(async (req, res) => {
    const q = { family: req.familyId };
    if (req.query.child) q.child = req.query.child;
    res.json(await Note.find(q).sort({ createdAt: -1 }).limit(50).populate('child', 'firstName color'));
  })
);
adult.post(
  '/',
  uploader('notes', 20).single('voice'),
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.body.child);
    if (!req.body.text && !req.file) throw new HttpError(400, 'Écrivez un mot ou enregistrez un vocal');
    const note = await Note.create({
      family: req.familyId, child: child._id, from: req.user._id, text: req.body.text,
      voiceUrl: req.file ? mediaUrl('notes', req.file.filename) : undefined,
      sendAt: req.body.sendAt ? new Date(req.body.sendAt) : new Date(),
    });
    realtime.toChild(child._id, 'note', { id: note._id });
    // Le message arrive aussi dans la conversation avec Tiloo, lu par Tiloo.
    if (note.sendAt <= new Date()) {
      if (note.text) await tiloo.sayTo(child._id, note.text);
      if (note.voiceUrl) await tiloo.sayTo(child._id, '', { kind: 'voice', mediaUrl: note.voiceUrl });
    }
    res.status(201).json(note);
  })
);
module.exports.notesAdult = adult;

/* --- Espace enfant --- */
router.use(authenticate, requireChild);

// Profil vu par l'enfant : jamais de mention des parents ni des réglages.
const publicChild = (c) => ({
  id: c._id, firstName: c.firstName, age: c.age, grade: c.grade, color: c.color, avatar: c.avatar, passions: c.passions,
  friendCode: c.friendCode, stars: c.stars, starsTotal: c.starsTotal, level: c.level, streak: c.streak, badges: c.badges,
  inventory: c.inventory, equipped: c.equipped, house: c.house, metTilooAt: c.metTilooAt, rulesAcceptedAt: c.rulesAcceptedAt,
  pseudo: c.pseudo, trophies: c.trophies || 0, goal: c.goal, tourDoneAt: c.tourDoneAt,
  settings: {
    blueLight: c.settings?.blueLight || 'evening', blockScreenshots: c.settings?.blockScreenshots !== false,
    games: { perAnswer: c.settings?.games?.starsPerAnswer ?? 3, cap: c.settings?.games?.dailyCap ?? 60 },
    keyboard: !!c.settings?.messaging?.keyboard, messaging: c.settings?.messaging?.enabled !== false,
    voice: c.settings?.messaging?.voice !== false, photos: c.settings?.messaging?.photos !== false, drawings: c.settings?.messaging?.drawings !== false,
    creation: c.settings?.creation?.enabled !== false, maxDuration: c.settings?.creation?.maxDuration || 30,
    videoQuota: c.settings?.videoQuota || 15, sounds: c.settings?.sounds !== false, reduceMotion: !!c.settings?.reduceMotion,
    friendVideos: c.settings?.friendVideos !== false,
    track: !!(c.settings?.location?.enabled && c.settings?.location?.ownDevice),
  },
});

// Profil + fonctions ouvertes par la formule de la famille (pour masquer ce qui est fermé).
async function childOut(c) {
  const a = await accessOf(c.family);
  const out = publicChild(c);
  out.settings.videoQuota = await reelQuota(c);
  out.access = { ...a.features, freeSubjects: FREE_SUBJECTS };
  return out;
}

router.get('/me', wrap(async (req, res) => res.json(await childOut(req.child))));

router.patch(
  '/me',
  wrap(async (req, res) => {
    const c = req.child;
    if (req.body.avatar) c.avatar = { ...c.avatar.toObject(), ...req.body.avatar };
    if (Array.isArray(req.body.passions)) c.passions = req.body.passions.slice(0, 12);
    if (req.body.metTiloo) c.metTilooAt = new Date();
    if (req.body.rulesAccepted) c.rulesAcceptedAt = new Date();
    // Pseudo proposé à partir du prénom, sans nom de famille : lettres, chiffres, point.
    if (req.body.pseudo !== undefined) {
      const p = String(req.body.pseudo).toLowerCase().normalize('NFC').replace(/[^a-zà-ÿ0-9._]/g, '').slice(0, 20);
      if (p.length < 3) throw new HttpError(400, 'Ton pseudo doit faire au moins 3 lettres');
      c.pseudo = p;
    }
    if (req.body.color) c.color = String(req.body.color).slice(0, 9);
    let welcome = 0;
    // Visite guidée terminée : 20 premières étoiles offertes, une seule fois.
    if (req.body.tourDone && !c.tourDoneAt) {
      c.tourDoneAt = new Date();
      welcome = 20;
    }
    await c.save();
    if (welcome) await stars.award(c._id, welcome, 'welcome', 'Bienvenue dans Tiloo');
    const fresh = welcome ? await Child.findById(c._id) : c;
    res.json(await childOut(fresh));
  })
);

// Accueil : prochaine récompense avec sa jauge, missions du jour, jeu du jour, nouveaux reels, défis en cours.
router.get(
  '/home',
  wrap(async (req, res) => {
    const c = req.child;
    c.lastSeenAt = new Date();
    await c.save();
    const usage = await usageSvc.today(c._id);
    const state = usageSvc.timeState(c, usage);
    const { dueText } = require('./missions');
    const { dailyGame } = require('./play');
    const { seenRecently } = require('./reels');
    const missions = await Mission.find({ child: c._id, status: { $in: ['todo', 'submitted'] } }).sort({ dueAt: 1, createdAt: 1 });
    const challenges = await Challenge.find({ participants: { $elemMatch: { child: c._id, status: { $in: ['received', 'redo'] } } } }).sort({ createdAt: -1 }).limit(10);
    const fromNames = [];
    for (const ch of challenges) {
      if (ch.fromTiloo) fromNames.push('Tiloo');
      else if (ch.from?.child) fromNames.push((await Child.findById(ch.from.child).select('firstName'))?.firstName);
      else if (ch.from?.user) {
        const u = await User.findById(ch.from.user).select('name relation');
        fromNames.push(u?.relation && !['Parent', 'Proche'].includes(u.relation) ? u.relation : u?.name);
      }
    }
    const convs = await Conversation.find({ children: c._id }).select('_id readBy lastMessageAt');
    let unread = 0;
    for (const conv of convs) {
      const seen = conv.readBy.find((r) => String(r.who) === String(c._id))?.at || new Date(0);
      unread += await Message.countDocuments({ conversation: conv._id, createdAt: { $gt: seen }, senderChild: { $ne: c._id }, status: 'sent' });
    }
    const seen = await seenRecently(c._id);
    const kept = await Reel.find({ child: c._id, status: 'kept' }).sort({ decidedAt: -1 }).select('title color accent shape mediaUrl thumbUrl platform via author');
    const fresh = kept.filter((r) => !seen.has(String(r._id)));
    const notes = await Note.find({ child: c._id, readAt: null, sendAt: { $lte: new Date() } }).sort({ sendAt: 1 });
    const intros = await Friendship.find({ status: 'accepted', $or: [{ a: c._id }, { b: c._id }], introSeenBy: { $ne: c._id } })
      .populate('a', 'firstName avatar color')
      .populate('b', 'firstName avatar color');
    const reviewed = await Video.find({ child: c._id, status: { $in: ['published', 'refused'] }, reviewedAt: { $gte: new Date(Date.now() - 3 * 86400000) } })
      .select('title status reviewNote reviewedAt')
      .sort({ reviewedAt: -1 })
      .limit(3);
    const daily = dailyGame();
    const cap = c.settings?.games?.dailyCap ?? 60;
    const per = c.settings?.games?.starsPerAnswer ?? 3;
    res.json({
      child: await childOut(c),
      state,
      goal: await goalOf(c),
      missions: missions.map((m) => ({ id: m._id, title: m.title, kind: m.kind, template: m.template, stars: m.stars, status: m.status, due: dueText(m), announced: !!m.announcedAt, proofRequired: m.proofRequired })),
      game: { ...daily, upTo: Math.max(0, Math.min(10 * per, cap - (usage.gameStars || 0))) },
      reels: { fresh: fresh.length, preview: (fresh.length ? fresh : kept).slice(0, 3) },
      challenges: { waiting: challenges.length, from: [...new Set(fromNames.filter(Boolean))].slice(0, 3) },
      badges: { messages: unread, missions: missions.filter((m) => m.status === 'todo').length },
      notes,
      intros: intros.map((f) => ({ id: f._id, friend: String(f.a._id) === String(c._id) ? f.b : f.a })),
      reviewed,
    });
  })
);

// Battement de cœur : compte le temps réellement passé, renvoie la phase (fin en douceur).
router.post(
  '/heartbeat',
  wrap(async (req, res) => {
    const seconds = Math.min(Math.max(Number(req.body.seconds || 0), 0), 120);
    const activity = String(req.body.activity || 'other');
    const usage = await usageSvc.today(req.child._id);
    usage.seconds += seconds;
    usage.byActivity.set(activity, (usage.byActivity.get(activity) || 0) + seconds);
    usage.lastBeatAt = new Date();
    await usage.save();
    req.child.lastSeenAt = new Date();
    await req.child.save();
    res.json(usageSvc.timeState(req.child, usage));
  })
);

router.get(
  '/state',
  wrap(async (req, res) => res.json(usageSvc.timeState(req.child, await usageSvc.today(req.child._id))))
);

// « Bonne nuit Tiloo » : l'appli reste fermée jusqu'au lendemain (sauf mission et messages des parents).
router.post(
  '/end',
  wrap(async (req, res) => {
    const usage = await usageSvc.today(req.child._id);
    usage.endedAt = new Date();
    await usage.save();
    res.json({ ok: true });
  })
);

// Récap du jour : ce que j'ai appris + idée hors écran.
router.get(
  '/recap',
  wrap(async (req, res) => {
    const usage = await usageSvc.today(req.child._id);
    const missions = await Mission.find({ child: req.child._id, status: 'done', confirmedAt: { $gte: new Date(`${dayKey()}T00:00:00`) } });
    const items = [...(usage.learned || [])];
    for (const m of missions) items.push(`Mission ${m.title.toLowerCase()} réussie`);
    const idea = OFFSCREEN_IDEAS[new Date().getDate() % OFFSCREEN_IDEAS.length];
    const { StarTx } = require('../models');
    const since = new Date(`${dayKey()}T00:00:00`);
    const agg = await StarTx.aggregate([{ $match: { child: req.child._id, amount: { $gt: 0 }, createdAt: { $gte: since } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]);
    res.json({ learned: items.slice(-6), count: items.length, games: usage.games, videos: (usage.videos?.length || 0) + (usage.reels?.length || 0), idea, stars: req.child.stars, starsToday: agg[0]?.sum || 0, goal: await goalOf(req.child) });
  })
);

/* Messages de Tiloo (écrits par le parent, lus par Tiloo) */
router.get(
  '/notes',
  wrap(async (req, res) => {
    const notes = await Note.find({ child: req.child._id, sendAt: { $lte: new Date() } }).sort({ sendAt: -1 }).limit(20);
    res.json(notes.map((n) => ({ id: n._id, text: n.text, voiceUrl: n.voiceUrl, sendAt: n.sendAt, readAt: n.readAt, replySticker: n.replySticker })));
  })
);

router.post(
  '/notes/:id/read',
  wrap(async (req, res) => {
    const note = await Note.findOne({ _id: req.params.id, child: req.child._id });
    if (!note) throw new HttpError(404, 'Message introuvable');
    note.readAt = note.readAt || new Date();
    if (req.body.sticker) note.replySticker = req.body.sticker;
    await note.save();
    if (req.body.sticker) {
      const from = await User.findById(note.from);
      realtime.toFamily(req.child.family, 'note-reply', { child: req.child.firstName, sticker: req.body.sticker, to: from?.name });
    }
    res.json({ ok: true });
  })
);

module.exports.router = router;
module.exports.publicChild = publicChild;
