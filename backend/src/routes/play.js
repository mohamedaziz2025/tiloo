const router = require('express').Router();
const mongoose = require('mongoose');
const { GameResult, Challenge, Child, User, Family, StarTx, Usage, RewardRequest, Conversation, Message, TrophyTx } = require('../models');
const { analyzeText, normalize } = require('../services/moderation');
const { authenticate } = require('../middleware/auth');
const { HttpError, wrap, weekStart, dayKey, localParts } = require('../utils');
const { GAMES, GRADES } = require('../services/catalog');
const Q = require('../services/questions');
const usageSvc = require('../services/usage');
const stars = require('../services/stars');
const { goalOf, goalPhrase } = require('../services/goal');
const realtime = require('../services/realtime');
const { uploader, mediaUrl } = require('../services/upload');
const { friendIds } = require('./videos');
const access = require('../services/access');

router.use(authenticate);

const who = (req) => (req.child ? { child: req.child._id } : { user: req.user._id });
// Mini-jeux : niveaux 1 (CP) à 6 (6e et plus).
const gradeLevel = (grade) => Math.min(6, Q.levelOf(grade) + 2);

/* ---------------- Mini-jeux (jouer avec son enfant côté parent) ---------------- */

router.get(
  '/games',
  wrap(async (req, res) => {
    const c = req.child;
    const base = c ? gradeLevel(c.grade) : 4;
    res.json({ games: GAMES.map((g) => ({ ...g, level: c?.gameLevels?.get(g.key) || base })), gradeLevel: base, grades: GRADES });
  })
);

router.post(
  '/games/results',
  wrap(async (req, res) => {
    const { game, score = 0, total = 0, durationSec, mode = 'solo', challenge } = req.body || {};
    const g = GAMES.find((x) => x.key === game);
    if (!g) throw new HttpError(400, 'Jeu inconnu');
    const result = await GameResult.create({ ...who(req), game, subject: g.subject, mode, score, total, stars: 0, durationSec, challenge });
    res.status(201).json({ result, stars: 0 });
  })
);

/* ---------------- Jeux scolaires : du CE2 à la 3e, étoiles par bonne réponse ---------------- */

const DAILY = [
  { subject: 'maths', topic: 'fractions', title: 'Les fractions en 10 questions', short: 'fractions' },
  { subject: 'hg', topic: 'capitales', title: 'Le quiz des capitales', short: 'capitales' },
  { subject: 'sciences', topic: 'planetes', title: 'Le quiz des planètes', short: 'planètes' },
  { subject: 'francais', topic: 'conjugaison', title: 'La conjugaison express', short: 'conjugaison' },
  { subject: 'anglais', topic: 'vocabulaire', title: 'Les mots anglais du jour', short: 'anglais' },
  { subject: 'logique', topic: 'suites', title: 'Les suites logiques', short: 'logique' },
];
const dailyGame = () => {
  const n = Math.floor(new Date(`${dayKey()}T12:00:00Z`).getTime() / 86400000);
  return DAILY[n % DAILY.length];
};

const scaleOf = (c) => ({ perAnswer: c.settings?.games?.starsPerAnswer ?? 3, cap: c.settings?.games?.dailyCap ?? 60 });
const subjectLevel = (c, subject) => c.gameLevels?.get(`school-${subject}`) || Q.levelOf(c.grade);

router.get(
  '/school',
  wrap(async (req, res) => {
    const c = req.child;
    if (!c) throw new HttpError(403, 'Réservé à l’espace enfant');
    const usage = await usageSvc.today(c._id);
    const { perAnswer, cap } = scaleOf(c);
    const since = new Date(Date.now() - 30 * 86400000);
    const results = await GameResult.find({ child: c._id, game: 'school', createdAt: { $gte: since } }).select('subject score total');
    const d = dailyGame();
    const all = (await access.accessOf(c.family)).features.allSubjects;
    res.json({
      grade: c.grade,
      subjects: Q.SUBJECTS.map((s) => {
        const mine = results.filter((r) => r.subject === s.key);
        const score = mine.reduce((a, r) => a + (r.score || 0), 0);
        const total = mine.reduce((a, r) => a + (r.total || 0), 0);
        return { ...s, played: mine.length, progress: total ? score / total : 0, level: Q.GRADES[subjectLevel(c, s.key) - 1], locked: !all && !access.FREE_SUBJECTS.includes(s.key) };
      }),
      daily: { ...d, upTo: Math.max(0, Math.min(10 * perAnswer, cap - (usage.gameStars || 0))) },
      today: { stars: usage.gameStars || 0, cap, perAnswer, answers: usage.answers || 0, correct: usage.correct || 0 },
    });
  })
);

router.get(
  '/school/:subject/questions',
  wrap(async (req, res) => {
    const c = req.child;
    const subject = Q.SUBJECTS.some((s) => s.key === req.params.subject) ? req.params.subject : 'maths';
    // Jeu du jour toujours ouvert ; les autres matières selon la formule de la famille.
    const daily = dailyGame();
    if (c && !access.FREE_SUBJECTS.includes(subject) && !(subject === daily.subject && req.query.topic === daily.topic)) await access.assertFeature(req, 'allSubjects');
    const level = c ? subjectLevel(c, subject) : Number(req.query.level) || 3;
    const n = Math.min(15, Number(req.query.n) || 10);
    res.json({ subject, level, grade: Q.GRADES[level - 1], questions: Q.makeQuestions({ subject, level, n, seed: Number(req.query.seed) || Date.now(), topic: req.query.topic }) });
  })
);

// Chaque bonne réponse rapporte des étoiles, dans la limite du plafond du jour fixé par le parent.
router.post(
  '/school/answer',
  wrap(async (req, res) => {
    const c = req.child;
    if (!c) return res.json({ stars: 0 });
    const usage = await usageSvc.today(c._id);
    const { perAnswer, cap } = scaleOf(c);
    usage.answers = (usage.answers || 0) + 1;
    let earned = 0;
    if (req.body.correct) {
      usage.correct = (usage.correct || 0) + 1;
      earned = Math.max(0, Math.min(perAnswer, cap - (usage.gameStars || 0)));
      usage.gameStars = (usage.gameStars || 0) + earned;
    }
    if (req.body.subject) usage.subjects.set(req.body.subject, (usage.subjects.get(req.body.subject) || 0) + 1);
    await usage.save();
    let total = c.stars;
    if (earned) total = (await stars.award(c._id, earned, 'game', `Bonne réponse (${req.body.subject || 'jeu'})`, { quiet: true }))?.stars ?? total;
    res.json({ stars: earned, total, today: usage.gameStars, cap, capped: req.body.correct && earned < perAnswer });
  })
);

// Fin de partie : score, niveau qui s'adapte, reste pour la récompense visée.
router.post(
  '/school/finish',
  wrap(async (req, res) => {
    const c = req.child;
    const { subject = 'maths', score = 0, total = 0, earned = 0, durationSec } = req.body || {};
    if (!c) return res.json({ ok: true });
    const rate = total ? score / total : 0;
    const cur = subjectLevel(c, subject);
    const base = Q.levelOf(c.grade);
    // La difficulté s'adapte, sans s'éloigner de plus d'un niveau de la classe.
    const level = rate >= 0.9 ? Math.min(base + 1, cur + 1, 7) : rate <= 0.4 ? Math.max(base - 1, cur - 1, 1) : cur;
    c.gameLevels.set(`school-${subject}`, level);
    await c.save();
    await GameResult.create({ child: c._id, game: 'school', subject, level, score, total, stars: earned, durationSec });
    const usage = await usageSvc.today(c._id);
    usage.games += 1;
    const label = Q.SUBJECTS.find((s) => s.key === subject)?.label || subject;
    if (rate >= 0.8) {
      const line = `${label} : ${score}/${total}`;
      if (!usage.learned.includes(line)) usage.learned.push(line);
    }
    await usage.save();
    const fresh = await Child.findById(c._id);
    const goal = await goalOf(fresh);
    res.json({ level, grade: Q.GRADES[level - 1], goal, goalPhrase: goalPhrase(goal), today: usage.gameStars, cap: scaleOf(c).cap });
  })
);

router.get(
  '/games/history',
  wrap(async (req, res) => res.json(await GameResult.find(who(req)).sort({ createdAt: -1 }).limit(30)))
);

/* ---------------- Défis : uniquement dans les conversations, ils rapportent des trophées ---------------- */

const KIND_LABEL = { quiz: 'Quiz', drawing: 'Dessin', riddle: 'Devinette sonore', audio: 'Défi audio', photo: 'Défi photo', video: 'Défi vidéo', creative: 'Défi photo', irl: 'Défi photo', sport: 'Défi vidéo' };
const DEFAULT_TROPHIES = { quiz: 30, drawing: 20, riddle: 15, photo: 20, audio: 20, video: 25 };
const PROOF_OF = { photo: 'photo', audio: 'audio', video: 'video', drawing: 'drawing', creative: 'photo', irl: 'photo', sport: 'video' };
const REWARD_IDEAS = ['Un Kinder', 'Un paquet de bonbons', 'Choisir le dessert', 'Choisir le film du soir', '15 min de jeu en plus'];

const surpriseOf = (ch) => ch.surprise || (ch.reward?.kind === 'real' ? ch.reward.label : undefined);
const trophiesOf = (ch) => ch.trophies ?? DEFAULT_TROPHIES[ch.kind] ?? 20;
const proofOf = (ch) => PROOF_OF[ch.kind] || (ch.proof && ch.proof !== 'none' ? ch.proof : 'none');

async function participantsInfo(ch, viewer) {
  const childIds = ch.participants.map((p) => p.child).filter(Boolean);
  const userIds = ch.participants.map((p) => p.user).filter(Boolean);
  if (ch.from?.child) childIds.push(ch.from.child);
  if (ch.from?.user) userIds.push(ch.from.user);
  const [kids, adults] = await Promise.all([Child.find({ _id: { $in: childIds } }).select('firstName avatar color family'), User.find({ _id: { $in: userIds } }).select('name relation color role family')]);
  const name = (p) => {
    if (p?.child) {
      const k = kids.find((x) => String(x._id) === String(p.child));
      return k && { id: k._id, name: k.firstName, avatar: k.avatar, color: k.color, kind: 'child' };
    }
    if (p?.user) {
      const u = adults.find((x) => String(x._id) === String(p.user));
      // Côté enfant, un parent est présenté comme « Papa » / « Maman », jamais comme celui qui contrôle.
      return u && { id: u._id, name: u.relation && !['Parent', 'Proche'].includes(u.relation) ? u.relation : u.name, color: u.color, kind: 'adult', firstName: u.name };
    }
    return null;
  };
  const isViewer = (p) => viewer && String(p.child || p.user) === String(viewer);
  const players = ch.participants.filter((p) => p.child);
  return {
    id: ch._id, kind: ch.kind, label: KIND_LABEL[ch.kind] || 'Défi', title: ch.title, instruction: ch.instruction, subject: ch.subject, questions: ch.questions, seed: ch.seed,
    audio: ch.audio?.options?.length ? { options: ch.audio.options, hint: ch.audio.hint, soundUrl: ch.audio.soundUrl, riddle: ch.audio.riddle } : undefined,
    trophies: trophiesOf(ch), surprise: surpriseOf(ch), proof: proofOf(ch), conversation: ch.conversation, fromTiloo: ch.fromTiloo,
    from: ch.fromTiloo ? { name: 'Tiloo', kind: 'tiloo' } : name(ch.from) || { name: 'Tiloo', kind: 'tiloo' },
    played: players.filter((p) => p.status === 'done').length,
    players: players.length,
    settled: !!ch.settledAt,
    winners: (ch.winners || []).map((w) => name({ child: w })?.name).filter(Boolean),
    participants: ch.participants.map((p) => ({
      ...name(p), status: p.status, score: p.score, total: p.total, doneAt: p.doneAt, note: p.note, submittedAt: p.submittedAt,
      answer: p.status === 'done' || isViewer(p) || !viewer ? p.answer : undefined,
      // Une preuve n'est visible des autres qu'une fois validée.
      proofUrl: isViewer(p) || p.status === 'done' || !viewer ? p.proofUrl || p.mediaUrl : undefined,
      proofKind: p.proofKind, analysis: p.analysis,
    })),
    createdAt: ch.createdAt,
  };
}

const meIn = (req, ch) => ch.participants.find((p) => (req.child ? String(p.child) === String(req.child._id) : String(p.user) === String(req.user._id)));
const viewerId = (req) => req.child?._id || req.user?._id;

// Message de Tiloo dans la conversation du défi.
async function tilooSays(conversationId, text) {
  if (!conversationId) return;
  const conv = await Conversation.findById(conversationId);
  if (!conv) return;
  await Message.create({ conversation: conv._id, kind: 'text', text, fromTiloo: true });
  conv.lastMessageAt = new Date();
  conv.lastPreview = text.slice(0, 80);
  await conv.save();
  for (const ch of conv.children) realtime.toChild(ch, 'message', { conversation: conv._id });
  for (const u of conv.users) realtime.toUser(u, 'message', { conversation: conv._id });
}

// Réussi : les trophées montent, et la surprise réelle éventuelle arrive dans « À traiter » du parent.
async function grantReward(ch, p) {
  if (!p.child) return;
  const child = await stars.awardTrophies(p.child, trophiesOf(ch), `Défi : ${ch.title}`, ch._id);
  if (!child) return;
  const surprise = surpriseOf(ch);
  if (surprise) {
    await RewardRequest.create({ family: child.family, child: child._id, title: surprise, cost: 0, source: 'challenge', challenge: ch._id });
    realtime.toFamily(child.family, 'inbox', { reason: 'reward' });
    realtime.toChild(child._id, 'challenge-done', { title: ch.title, reward: surprise });
  }
  const usage = await usageSvc.today(child._id);
  const line = `Défi « ${ch.title} » réussi`;
  if (!usage.learned.includes(line)) usage.learned.push(line);
  await usage.save();
}

// Quiz à plusieurs : quand tout le monde a joué (ou après 48 h), le meilleur score prend les trophées.
async function settle(ch, { force = false } = {}) {
  if (ch.settledAt || !['quiz', 'timed', 'game'].includes(ch.kind)) return;
  const players = ch.participants.filter((p) => p.child);
  const done = players.filter((p) => p.status === 'done');
  if (!force && done.length < players.length) return;
  ch.settledAt = new Date();
  const solo = players.length === 1;
  const best = Math.max(0, ...done.map((p) => p.score || 0));
  const winners = solo ? done.filter((p) => (p.score || 0) >= Math.ceil((p.total || ch.questions || 5) * 0.6)) : best > 0 ? done.filter((p) => (p.score || 0) === best) : [];
  ch.winners = winners.map((w) => w.child);
  await ch.save();
  for (const w of winners) await grantReward(ch, w);
  if (!solo && winners.length) {
    const names = (await Child.find({ _id: { $in: ch.winners } }).select('firstName')).map((k) => k.firstName);
    await tilooSays(ch.conversation, `🏆 ${names.join(' et ')} ${names.length > 1 ? 'gagnent' : 'gagne'} « ${ch.title} » avec ${best} bonnes réponses : +${trophiesOf(ch)} trophées !`);
  }
}

async function settleExpired() {
  const old = await Challenge.find({ kind: { $in: ['quiz', 'timed'] }, settledAt: null, conversation: { $ne: null }, createdAt: { $lte: new Date(Date.now() - 48 * 3600000) } }).limit(50);
  for (const ch of old) await settle(ch, { force: true });
}

function classify(req, ch) {
  const me = meIn(req, ch);
  const sentByMe = req.child ? String(ch.from?.child) === String(req.child._id) : String(ch.from?.user) === String(req.user._id);
  if (me && ['received', 'redo'].includes(me.status)) return 'received';
  if (me && me.status === 'submitted') return 'ongoing';
  if (ch.participants.some((p) => ['received', 'submitted', 'redo'].includes(p.status))) return sentByMe || me ? 'ongoing' : null;
  return 'done';
}

// Défis en cours (raccourci de l'accueil : « 2 défis t'attendent »).
router.get(
  '/challenges',
  wrap(async (req, res) => {
    const key = req.child ? 'participants.child' : 'participants.user';
    const id = viewerId(req);
    const mine = await Challenge.find({ daily: { $ne: true }, $or: [{ [key]: id }, { [req.child ? 'from.child' : 'from.user']: id }] }).sort({ updatedAt: -1 }).limit(60);
    const out = { received: [], ongoing: [], done: [] };
    for (const ch of mine) {
      const where = classify(req, ch);
      if (where) out[where].push({ ...(await participantsInfo(ch, req.child ? id : null)), me: meIn(req, ch) || null });
    }
    res.json(out);
  })
);

router.get(
  '/reward-templates',
  wrap(async (req, res) => {
    if (!req.user) throw new HttpError(403, 'Réservé aux adultes');
    const users = (await User.find({ family: req.familyId }).select('_id')).map((u) => u._id);
    const used = await Challenge.find({ 'from.user': { $in: users }, surprise: { $exists: true, $ne: null } }).sort({ createdAt: -1 }).limit(30).select('surprise');
    const family = await Family.findById(req.familyId).select('rewards');
    const labels = [...new Set([...used.map((c) => c.surprise), ...REWARD_IDEAS, ...(family?.rewards || []).map((r) => r.title)].filter(Boolean))].slice(0, 8);
    res.json({ labels });
  })
);

router.get(
  '/challenges/:id',
  wrap(async (req, res) => {
    const ch = await Challenge.findById(req.params.id);
    if (!ch) throw new HttpError(404, 'Défi introuvable');
    const info = await participantsInfo(ch, req.child ? viewerId(req) : null);
    info.me = meIn(req, ch) || null;
    info.mine = req.child ? String(ch.from?.child) === String(req.child._id) : String(ch.from?.user) === String(req.user?._id);
    // Quiz : mêmes questions pour tous les joueurs (graine du défi).
    if (['quiz', 'timed'].includes(ch.kind)) {
      const level = req.child ? Q.levelOf(req.child.grade) : 3;
      info.quiz = Q.makeQuestions({ subject: ch.subject || 'hg', level, n: ch.questions || 5, seed: ch.seed || 1, topic: ch.game && !GAMES.some((g) => g.key === ch.game) ? ch.game : undefined });
    }
    res.json(info);
  })
);

// Lancer un défi depuis une conversation : quiz, dessin, devinette sonore, photo, audio ou vidéo.
router.post(
  '/challenges',
  wrap(async (req, res) => {
    await access.assertFeature(req, 'challenges');
    const b = req.body || {};
    const kind = ['quiz', 'drawing', 'riddle', 'photo', 'audio', 'video'].includes(b.kind) ? b.kind : 'quiz';
    let conv = b.conversation ? await Conversation.findById(b.conversation) : null;
    // « Défier mon enfant » : le parent passe par la conversation familiale de l'enfant.
    if (!conv && req.user && b.child) {
      const kid = await Child.findOne({ _id: b.child, family: req.familyId });
      if (kid) conv = await Conversation.findOne({ kind: 'family', children: kid._id });
    }
    if (!conv) throw new HttpError(400, 'Les défis se lancent depuis une conversation');
    const isMember = req.child ? conv.children.map(String).includes(String(req.child._id)) : conv.users.map(String).includes(String(req.user._id)) || (req.user.role === 'parent' && (await Child.exists({ _id: { $in: conv.children }, family: req.familyId })));
    if (!isMember) throw new HttpError(403, 'Conversation introuvable');
    const participants = conv.children.filter((k) => String(k) !== String(req.child?._id)).map((k) => ({ child: k }));
    // Un enfant joue aussi son propre quiz ; le parent, lui, valide.
    if (req.child && kind === 'quiz') participants.push({ child: req.child._id, status: 'received' });
    if (!participants.length) throw new HttpError(400, 'Personne à défier ici');
    const trophies = Math.min(100, Math.max(5, Number(b.trophies) || DEFAULT_TROPHIES[kind]));
    const subject = Q.SUBJECTS.some((s) => s.key === b.subject) ? b.subject : 'hg';
    const riddle = kind === 'riddle' ? Q.RIDDLES.find((r) => r.key === b.riddle) || Q.RIDDLES[Math.floor(Math.random() * Q.RIDDLES.length)] : null;
    const titles = { quiz: `Quiz ${Q.SUBJECTS.find((s) => s.key === subject)?.label.toLowerCase() || ''}`.trim(), drawing: 'Défi dessin', riddle: 'Devinette sonore', photo: 'Défi photo', audio: 'Défi audio', video: 'Défi vidéo' };
    const instruction = String(b.instruction || '').slice(0, 300);
    if (instruction) {
      const a = analyzeText(instruction);
      if (a.blocked.length) throw new HttpError(400, 'Tiloo garde cette consigne : on ne partage pas d’informations personnelles.');
    }
    const ch = await Challenge.create({
      kind, title: String(b.title || titles[kind]).slice(0, 80), instruction, subject: kind === 'quiz' ? subject : undefined, questions: 5,
      game: kind === 'quiz' ? b.topic : undefined, seed: Math.floor(Math.random() * 1e9), from: who(req), participants, trophies,
      proof: PROOF_OF[kind] && PROOF_OF[kind] !== 'drawing' ? PROOF_OF[kind] : 'none', conversation: conv._id,
      surprise: req.user && b.surprise ? String(b.surprise).slice(0, 60) : undefined,
      audio: riddle ? { riddle: 'Écoute bien ce son. Qui fait ce bruit ?', answer: riddle.answer, options: riddle.options, hint: riddle.hint, soundUrl: `/static/music/riddle-${riddle.key}.m4a` } : undefined,
      reward: { kind: 'stars', stars: 0 },
    });
    const msg = await Message.create({ conversation: conv._id, kind: 'challenge', ref: ch._id, text: `Défi : ${ch.title}`, ...(req.child ? { senderChild: req.child._id } : { senderUser: req.user._id }) });
    ch.message = msg._id;
    await ch.save();
    conv.lastMessageAt = new Date();
    conv.lastPreview = `🏆 Défi : ${ch.title}`;
    await conv.save();
    for (const p of participants) if (p.child) realtime.toChild(p.child, 'challenge', { id: ch._id, title: ch.title });
    for (const k of conv.children) realtime.toChild(k, 'message', { conversation: conv._id });
    for (const u of conv.users) realtime.toUser(u, 'message', { conversation: conv._id });
    res.status(201).json(await participantsInfo(ch, viewerId(req)));
  })
);

// Répondre : score du quiz, réponse à la devinette, dessin, ou preuve photo / audio / vidéo.
router.post(
  '/challenges/:id/respond',
  uploader('challenges', 120).single('file'),
  wrap(async (req, res) => {
    const ch = await Challenge.findById(req.params.id);
    if (!ch) throw new HttpError(404, 'Défi introuvable');
    const me = meIn(req, ch);
    if (!me) throw new HttpError(403, 'Ce défi n’est pas pour toi');
    if (['done', 'submitted'].includes(me.status)) return res.json(await participantsInfo(ch, viewerId(req)));
    if (req.body.score !== undefined) me.score = Number(req.body.score);
    if (req.body.total !== undefined) me.total = Number(req.body.total);
    if (req.body.answer) me.answer = String(req.body.answer).slice(0, 20000);
    if (req.file) {
      me.proofUrl = mediaUrl('challenges', req.file.filename);
      me.proofKind = req.body.proofKind || proofOf(ch);
    }
    const proof = proofOf(ch);
    // Devinette : bonne réponse = trophées tout de suite ; sinon Tiloo donne un indice.
    if (ch.kind === 'riddle' || ch.kind === 'audio' && ch.audio?.options?.length) {
      const ok = normalize(me.answer || '') === normalize(ch.audio?.answer || '');
      if (!ok) {
        await ch.save();
        return res.json({ ...(await participantsInfo(ch, viewerId(req))), correct: false, hint: ch.audio?.hint });
      }
      me.status = 'done';
      me.doneAt = new Date();
      await ch.save();
      if (req.child) await grantReward(ch, me);
      return res.json({ ...(await participantsInfo(ch, viewerId(req))), correct: true });
    }
    // Photo, audio, vidéo, dessin : validés par celui qui a lancé le défi ou par le parent.
    if (req.child && ['photo', 'audio', 'video', 'drawing'].includes(proof)) {
      if (!req.file && !(proof === 'drawing' && me.answer)) throw new HttpError(400, 'Envoie ta preuve pour terminer le défi');
      const a = analyzeText(req.body.answer && proof !== 'drawing' ? req.body.answer : '');
      me.analysis = { ok: a.ok, summary: a.ok ? 'Rien détecté' : `À vérifier : ${[...a.blocked.map((x) => x.label), ...a.flags.map((f) => f.title)].join(', ')}` };
      me.status = 'submitted';
      me.submittedAt = new Date();
      me.note = undefined;
      await ch.save();
      realtime.toFamily(req.child.family, 'inbox', { reason: 'proof' });
      if (ch.from?.child) realtime.toChild(ch.from.child, 'challenge', { id: ch._id, update: true, proof: true, title: ch.title });
      if (ch.from?.user) realtime.toUser(ch.from.user, 'inbox', { reason: 'proof' });
      return res.json(await participantsInfo(ch, viewerId(req)));
    }
    me.status = 'done';
    me.doneAt = new Date();
    await ch.save();
    await settle(ch);
    for (const p of ch.participants) if (p.child) realtime.toChild(p.child, 'challenge', { id: ch._id, update: true });
    for (const k of (await Conversation.findById(ch.conversation))?.children || []) realtime.toChild(k, 'message', { conversation: ch.conversation });
    res.json(await participantsInfo(ch, viewerId(req)));
  })
);

// Valider une preuve : « Défi réussi » ou « À refaire », par celui qui a lancé le défi ou par le parent.
router.post(
  '/challenges/:id/review',
  wrap(async (req, res) => {
    const ch = await Challenge.findById(req.params.id);
    if (!ch) throw new HttpError(404, 'Défi introuvable');
    const p = ch.participants.find((x) => String(x.child) === String(req.body.child));
    if (!p || p.status !== 'submitted') throw new HttpError(404, 'Preuve introuvable');
    const child = await Child.findById(p.child);
    const launcherChild = req.child && String(ch.from?.child) === String(req.child._id);
    const launcherUser = req.user && String(ch.from?.user) === String(req.user._id);
    const parentOf = req.user && String(child.family) === String(req.familyId);
    if (!launcherChild && !launcherUser && !parentOf) throw new HttpError(403, 'Accès refusé');
    p.reviewedAt = new Date();
    if (req.user) p.reviewedBy = req.user._id;
    p.note = req.body.note ? String(req.body.note).slice(0, 200) : undefined;
    if (req.body.success) {
      p.status = 'done';
      p.doneAt = new Date();
      await ch.save();
      await grantReward(ch, p);
      realtime.toChild(child._id, 'challenge', { id: ch._id, update: true, result: 'done', title: ch.title, trophies: trophiesOf(ch) });
      await tilooSays(ch.conversation, `🏆 ${child.firstName} a réussi « ${ch.title} » : +${trophiesOf(ch)} trophées !`);
    } else {
      p.status = 'redo';
      await ch.save();
      realtime.toChild(child._id, 'challenge', { id: ch._id, update: true, result: 'redo', title: ch.title, note: p.note });
    }
    realtime.toFamily(child.family, 'inbox', { reason: 'proof' });
    res.json({ ok: true, status: p.status, trophies: trophiesOf(ch), surprise: surpriseOf(ch) });
  })
);

/* ---------------- Classement des défis : amis de la semaine, remis à zéro chaque lundi ---------------- */

router.get(
  '/trophies',
  wrap(async (req, res) => {
    if (!req.child) throw new HttpError(403, 'Réservé à l’espace enfant');
    const me = req.child;
    const ids = [me._id, ...(await friendIds(me._id))].map((id) => new mongoose.Types.ObjectId(String(id)));
    const since = weekStart();
    const agg = await TrophyTx.aggregate([{ $match: { child: { $in: ids }, createdAt: { $gte: since } } }, { $group: { _id: '$child', sum: { $sum: '$amount' } } }]);
    const kids = await Child.find({ _id: { $in: ids } }).select('firstName pseudo avatar color badges trophies');
    const rows = kids
      .map((k) => ({ id: k._id, name: String(k._id) === String(me._id) ? 'Toi' : k.firstName, avatar: k.avatar, color: k.color, trophies: agg.find((a) => String(a._id) === String(k._id))?.sum || 0, me: String(k._id) === String(me._id) }))
      .sort((a, b) => b.trophies - a.trophies || Number(b.me) - Number(a.me));
    rows.forEach((r, i) => (r.rank = i + 1));
    const daysLeft = 7 - ((localParts().weekday + 6) % 7);
    res.json({ rows, daysLeft, total: me.trophies || 0, badges: me.badges || [], week: dayKey(since) });
  })
);

module.exports = router;
module.exports.participantsInfo = participantsInfo;
module.exports.settleExpired = settleExpired;
module.exports.tilooSays = tilooSays;
module.exports.grantReward = grantReward;
module.exports.dailyGame = dailyGame;
module.exports.KIND_LABEL = KIND_LABEL;
