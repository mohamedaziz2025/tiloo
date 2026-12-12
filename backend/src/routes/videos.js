const router = require('express').Router();
const { Video, Child, Friendship, Conversation, Message, User } = require('../models');
const { authenticate, requireChild, requireAdult, loadOwnChild } = require('../middleware/auth');
const { HttpError, wrap, dayKey, seededRandom } = require('../utils');
const usageSvc = require('../services/usage');
const stars = require('../services/stars');
const alerts = require('../services/alerts');
const { analyzeVideo } = require('../services/moderation');
const { uploader, mediaUrl, removeMedia } = require('../services/upload');
const realtime = require('../services/realtime');
const { assertFeature, reelQuota } = require('../services/access');

router.use(authenticate);

async function friendIds(childId) {
  const fs = await Friendship.find({ status: 'accepted', $or: [{ a: childId }, { b: childId }] }).select('a b');
  return fs.map((f) => (String(f.a) === String(childId) ? f.b : f.a));
}

const asCard = (v, me) => ({
  id: v._id,
  source: v.source,
  title: v.title,
  theme: v.theme,
  url: v.url,
  thumbColor: v.thumbColor,
  emoji: v.emoji,
  duration: v.duration,
  captions: v.captions,
  fact: v.fact,
  creator: v.creator,
  action: v.action?.kind && v.action.kind !== 'none' ? v.action : null,
  decor: v.decor,
  author: v.child && v.child.firstName ? { id: v.child._id, firstName: v.child.firstName, avatar: v.child.avatar, color: v.child.color } : null,
  myReaction: me ? v.reactions?.find((r) => String(r.child) === String(me))?.emoji : undefined,
  status: v.status,
  createdAt: v.createdAt,
});

/* ---------------- Côté enfant ---------------- */

// Fil limité : quota quotidien commun aux deux onglets, compteur en étoiles.
router.get(
  '/feed',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const tab = req.query.tab === 'friends' ? 'friends' : 'tiloo';
    const usage = await usageSvc.today(c._id);
    const quota = await reelQuota(c);
    const watched = usage.videos.map(String);
    // Quota commun aux reels « Pour toi » et aux vidéos des amis.
    const remaining = Math.max(0, quota - watched.length - (usage.reels?.length || 0));
    const state = usageSvc.timeState(c, usage);
    let videos = [];
    if (tab === 'tiloo') {
      const age = c.age || 8;
      videos = await Video.find({
        source: 'tiloo', status: 'published', ageMin: { $lte: age }, ageMax: { $gte: age },
        theme: { $nin: c.settings?.blockedThemes || [] },
      });
      // Passions d'abord, puis ordre stable du jour (pas de hasard « addictif »).
      const rnd = seededRandom(`${dayKey()}-${c._id}`);
      const passions = new Set(c.passions || []);
      videos = videos
        .map((v) => ({ v, k: (passions.has(v.theme) ? 0 : 1) + rnd() }))
        .sort((a, b) => a.k - b.k)
        .map((x) => x.v);
      // À 5 minutes de la fin, le fil ne propose plus de nouveau thème.
      if (['five', 'two'].includes(state.phase) && usage.themes?.size) {
        const seen = new Set(usage.themes.keys());
        const same = videos.filter((v) => seen.has(v.theme));
        if (same.length) videos = same;
      }
    } else {
      // Onglet « Mes amis » activable ou non par le parent.
      if (c.settings?.friendVideos === false) {
        return res.json({ tab, quota, watched: watched.length + (usage.reels?.length || 0), remaining, ended: remaining === 0, phase: state.phase, videos: [], disabled: true, noMoreVideos: true });
      }
      const friends = await friendIds(c._id);
      const siblings = await Child.find({ family: c.family, _id: { $ne: c._id } }).select('_id');
      const sibIds = siblings.map((s) => String(s._id));
      const candidates = await Video.find({ source: 'child', status: 'published', child: { $in: [...friends, ...siblings.map((s) => s._id)] } })
        .sort({ publishedAt: -1 })
        .limit(60)
        .populate('child', 'firstName avatar color');
      videos = candidates.filter((v) => {
        const author = String(v.child._id);
        // Frère ou sœur : déjà validée par le même parent.
        if (sibIds.includes(author)) return true;
        if (v.audience.kind === 'family') return false;
        // Ami : validée par le parent de l'auteur, puis par le parent de l'enfant qui regarde (ou validation automatique).
        const mine = (v.viewers || []).find((x) => String(x.child) === String(c._id));
        return mine?.status === 'approved';
      });
    }
    const unseen = videos.filter((v) => !watched.includes(String(v._id)));
    res.json({
      tab,
      quota,
      watched: watched.length + (usage.reels?.length || 0),
      remaining,
      ended: remaining === 0,
      phase: state.phase,
      videos: unseen.slice(0, Math.max(remaining, 0)).map((v) => asCard(v, c._id)),
      noMoreVideos: unseen.length === 0,
    });
  })
);

// Une vidéo vue compte dans le quota ; une vidéo Tiloo vue = une chose apprise.
router.post(
  '/:id/view',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const v = await Video.findById(req.params.id);
    if (!v || v.status !== 'published') throw new HttpError(404, 'Vidéo introuvable');
    const usage = await usageSvc.today(c._id);
    const quota = await reelQuota(c);
    const already = usage.videos.map(String).includes(String(v._id));
    if (!already) {
      if (usage.videos.length + (usage.reels?.length || 0) >= quota) return res.json({ remaining: 0, ended: true });
      usage.videos.push(v._id);
      usage.themes.set(v.theme, (usage.themes.get(v.theme) || 0) + 1);
      if (v.source === 'tiloo' && v.fact && !usage.learned.includes(v.fact)) usage.learned.push(v.fact);
      if (v.source === 'child' && v.child) usage.playedWith = [...new Set([...(usage.playedWith || []), String(v.child)])].slice(0, 30);
      await usage.save();
      if (v.source === 'tiloo') await stars.award(c._id, 1, 'learn', `Vidéo : ${v.title}`);
    }
    const remaining = Math.max(0, quota - usage.videos.length - (usage.reels?.length || 0));
    res.json({ remaining, ended: remaining === 0 });
  })
);

router.post(
  '/:id/quiz',
  requireChild,
  wrap(async (req, res) => {
    const v = await Video.findById(req.params.id);
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    const correct = !!req.body.correct;
    await stars.award(req.child._id, correct ? 3 : 1, correct ? 'learn' : 'effort', `Quiz : ${v.title}`);
    res.json({ ok: true, stars: correct ? 3 : 1 });
  })
);

// Réactions par emojis prédéfinis, sans compteur public.
router.post(
  '/:id/react',
  requireChild,
  wrap(async (req, res) => {
    const v = await Video.findById(req.params.id);
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    v.reactions = v.reactions.filter((r) => String(r.child) !== String(req.child._id));
    if (req.body.emoji) v.reactions.push({ child: req.child._id, emoji: req.body.emoji });
    await v.save();
    res.json({ ok: true, emoji: req.body.emoji || null });
  })
);

router.post(
  '/:id/favorite',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const has = c.favorites.map(String).includes(req.params.id);
    c.favorites = has ? c.favorites.filter((f) => String(f) !== req.params.id) : [...c.favorites, req.params.id];
    await c.save();
    res.json({ favorite: !has });
  })
);

router.get(
  '/favorites',
  requireChild,
  wrap(async (req, res) => {
    const vids = await Video.find({ _id: { $in: req.child.favorites }, status: 'published' }).populate('child', 'firstName avatar color');
    res.json(vids.map((v) => asCard(v, req.child._id)));
  })
);

// Envoyer une vidéo à un ami validé (message dans la conversation).
router.post(
  '/:id/send',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const v = await Video.findById(req.params.id);
    if (!v || v.status !== 'published') throw new HttpError(404, 'Vidéo introuvable');
    const friends = (await friendIds(c._id)).map(String);
    const to = (req.body.to || []).filter((id) => friends.includes(String(id)));
    for (const friend of to) {
      let conv = await Conversation.findOne({ kind: 'direct', children: { $all: [c._id, friend], $size: 2 } });
      if (!conv) conv = await Conversation.create({ kind: 'direct', children: [c._id, friend] });
      const msg = await Message.create({ conversation: conv._id, senderChild: c._id, kind: 'video', ref: v._id, text: v.title });
      conv.lastMessageAt = new Date();
      conv.lastPreview = '🎬 Vidéo';
      await conv.save();
      realtime.toChild(friend, 'message', { conversation: conv._id, message: msg });
      v.sentTo.push({ from: c._id, to: friend, at: new Date() });
    }
    await v.save();
    res.json({ sent: to.length });
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const v = await Video.findById(req.params.id).populate('child', 'firstName avatar color family');
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    if (req.user && v.source === 'child' && String(v.child.family) !== String(req.familyId)) throw new HttpError(403, 'Accès refusé');
    res.json(asCard(v, req.child?._id));
  })
);

// Galerie « Mes vidéos » : publiées, en route, brouillons.
router.get(
  '/mine/all',
  requireChild,
  wrap(async (req, res) => {
    const vids = await Video.find({ child: req.child._id, status: { $nin: ['removed'] } }).sort({ createdAt: -1 });
    res.json(
      vids.map((v) => ({
        ...asCard(v),
        reviewNote: v.status === 'refused' ? v.reviewNote : undefined,
        // L'auteur voit quels amis ont réagi, sans compteur chiffré.
        reactedBy: v.reactions.map((r) => String(r.child)),
      }))
    );
  })
);

router.get(
  '/:id/reactions',
  requireChild,
  wrap(async (req, res) => {
    const v = await Video.findOne({ _id: req.params.id, child: req.child._id }).populate('reactions.child', 'firstName avatar color');
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    res.json(v.reactions.map((r) => ({ friend: r.child, emoji: r.emoji })));
  })
);

// Envoi d'une vidéo filmée par l'enfant : analyse automatique, puis file « À valider » du parent.
router.post(
  '/',
  requireChild,
  uploader('videos', 150).fields([{ name: 'file', maxCount: 1 }, { name: 'voice', maxCount: 1 }]),
  wrap(async (req, res) => {
    const c = req.child;
    req.file = req.files?.file?.[0];
    const voice = req.files?.voice?.[0];
    if (c.settings?.creation?.enabled === false) throw new HttpError(403, 'La création de vidéos n’est pas ouverte pour le moment');
    try {
      await assertFeature(req, 'videoCreation');
    } catch (e) {
      for (const f of Object.values(req.files || {}).flat()) require('fs').unlink(f.path, () => {});
      throw e;
    }
    const meta = typeof req.body.meta === 'string' ? JSON.parse(req.body.meta) : req.body;
    const draft = !!meta.draft;
    if (!req.file && !meta.id) throw new HttpError(400, 'Vidéo manquante');
    const todayCount = await Video.countDocuments({ child: c._id, status: { $in: ['pending', 'published', 'refused'] }, createdAt: { $gte: new Date(`${dayKey()}T00:00:00`) } });
    if (!draft && todayCount >= (c.settings?.creation?.postsPerDay || 2)) {
      throw new HttpError(429, 'Tu as déjà envoyé toutes tes vidéos pour aujourd’hui. Garde celle-ci en brouillon !');
    }
    let v = meta.id ? await Video.findOne({ _id: meta.id, child: c._id }) : null;
    if (!v) v = new Video({ source: 'child', child: c._id, family: c.family });
    if (req.file) {
      if (v.url) removeMedia(v.url);
      v.url = mediaUrl('videos', req.file.filename);
    }
    v.title = meta.title || v.title || 'Ma vidéo';
    v.theme = meta.theme || v.theme;
    v.idea = meta.idea || v.idea;
    v.duration = Math.min(Number(meta.duration || v.duration || 0), c.settings?.creation?.maxDuration || 60);
    v.thumbColor = meta.thumbColor || c.color;
    if (meta.decor) v.decor = meta.decor;
    if (voice) v.decor = { ...(v.decor?.toObject?.() || v.decor || {}), voiceUrl: mediaUrl('videos', voice.filename) };
    if (meta.audience) v.audience = meta.audience;
    if (draft) {
      v.status = 'draft';
      await v.save();
      return res.status(201).json(asCard(v));
    }
    const analysis = analyzeVideo({ title: v.title, text: v.decor?.text, idea: v.idea });
    v.analysis = analysis;
    v.status = analysis.blocked ? 'blocked' : 'pending';
    await v.save();
    if (analysis.blocked) {
      await alerts.raise({ child: c, level: 'urgent', type: 'video_blocked', title: 'Vidéo bloquée par l’analyse', reason: analysis.summary, video: v._id });
    }
    realtime.toFamily(c.family, 'inbox', { reason: 'video' });
    res.status(201).json(asCard(v));
  })
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const v = await Video.findById(req.params.id);
    if (!v || v.source !== 'child') throw new HttpError(404, 'Vidéo introuvable');
    const ok = req.child ? String(v.child) === String(req.child._id) : String(v.family) === String(req.familyId);
    if (!ok) throw new HttpError(403, 'Accès refusé');
    v.status = 'removed';
    removeMedia(v.url);
    await v.save();
    res.json({ ok: true });
  })
);

// Signalement par un ami (ou son parent) : la vidéo est masquée le temps d'un contrôle.
router.post(
  '/:id/report',
  wrap(async (req, res) => {
    const v = await Video.findById(req.params.id);
    if (!v || v.source !== 'child') throw new HttpError(404, 'Vidéo introuvable');
    v.reports.push({ by: req.child?._id || req.user?._id, reason: req.body.reason, at: new Date() });
    v.status = 'hidden';
    await v.save();
    await alerts.raise({ child: v.child, level: 'watch', type: 'video_reported', title: 'Vidéo signalée', reason: 'Une vidéo a été signalée par un ami. Elle est masquée le temps d’un contrôle par l’équipe Tiloo.', video: v._id });
    if (req.child) await alerts.raise({ child: req.child, level: 'urgent', type: 'child_report', title: `${req.child.firstName} a signalé une vidéo`, reason: 'Votre enfant a appuyé sur « Quelque chose me gêne » sur une vidéo.', video: v._id });
    res.json({ ok: true, message: 'Merci de m’avoir dit. Je m’en occupe.' });
  })
);

/* ---------------- Côté parent ---------------- */

// À la publication : chaque ami destinataire reçoit la vidéo après validation de son parent,
// ou tout de suite s'il a mis l'auteur en validation automatique.
async function computeViewers(video) {
  if (video.audience?.kind === 'family') return [];
  let targets = (await friendIds(video.child)).map(String);
  if (video.audience?.kind === 'some') targets = targets.filter((id) => video.audience.children.map(String).includes(id));
  const kids = await Child.find({ _id: { $in: targets } }).select('family autoApproveFriends settings firstName');
  const viewers = [];
  for (const k of kids) {
    const auto = (k.autoApproveFriends || []).map(String).includes(String(video.child));
    viewers.push({ child: k._id, status: auto ? 'approved' : 'pending', auto, at: auto ? new Date() : undefined });
    if (auto) realtime.toChild(k._id, 'friend-video', { id: video._id });
    else realtime.toFamily(k.family, 'inbox', { reason: 'friendVideo' });
  }
  return viewers;
}

router.get(
  '/review/pending',
  requireAdult,
  wrap(async (req, res) => {
    const vids = await Video.find({ family: req.familyId, status: { $in: ['pending', 'blocked'] } }).sort({ createdAt: 1 }).populate('child', 'firstName avatar color');
    res.json(vids.map((v) => ({ ...asCard(v), analysis: v.analysis, audience: v.audience })));
  })
);

router.get(
  '/review/:id',
  requireAdult,
  wrap(async (req, res) => {
    const v = await Video.findOne({ _id: req.params.id, family: req.familyId }).populate('child', 'firstName avatar color').populate('audience.children', 'firstName');
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    const friends = await friendIds(v.child._id);
    const familyUsers = await User.find({ family: req.familyId }).select('name relation');
    res.json({ ...asCard(v), analysis: v.analysis, audience: v.audience, friendsCount: friends.length, family: familyUsers, reviewNote: v.reviewNote });
  })
);

// Publier, publier pour la famille seulement, ou refuser avec un petit mot.
router.post(
  '/:id/review',
  requireAdult,
  wrap(async (req, res) => {
    if (req.user.role !== 'parent') throw new HttpError(403, 'Réservé aux parents');
    const v = await Video.findOne({ _id: req.params.id, family: req.familyId });
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    const { decision, note, audience } = req.body || {};
    if (decision === 'publish' || decision === 'family') {
      v.status = 'published';
      v.publishedAt = new Date();
      if (audience) v.audience = audience;
      if (decision === 'family') v.audience = { kind: 'family', children: [] };
      v.reviewNote = note;
      v.viewers = await computeViewers(v);
      await alerts.info(v.child, 'video_published', `Vidéo publiée : « ${v.title} »`, { video: v._id });
      realtime.toChild(v.child, 'video-reviewed', { id: v._id, status: 'published', title: v.title });
    } else if (decision === 'refuse') {
      v.status = 'refused';
      v.reviewNote = note || 'Pas cette fois ! Tiloo a une idée pour la refaire.';
      realtime.toChild(v.child, 'video-reviewed', { id: v._id, status: 'refused', title: v.title, note: v.reviewNote });
    } else throw new HttpError(400, 'Décision inconnue');
    v.reviewedBy = req.user._id;
    v.reviewedAt = new Date();
    await v.save();
    realtime.toFamily(req.familyId, 'inbox', { reason: 'video' });
    res.json({ ok: true, status: v.status });
  })
);

router.post(
  '/:id/remove',
  requireAdult,
  wrap(async (req, res) => {
    const v = await Video.findOne({ _id: req.params.id, family: req.familyId });
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    v.status = 'removed';
    await v.save();
    res.json({ ok: true });
  })
);

/* ---------------- Vidéos des amis : interrupteur, validation automatique, file ---------------- */

router.get(
  '/friends/:childId',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    const fs = await Friendship.find({ status: 'accepted', $or: [{ a: child._id }, { b: child._id }] }).populate('a', 'firstName avatar color').populate('b', 'firstName avatar color');
    const auto = (child.autoApproveFriends || []).map(String);
    const friends = fs.map((f) => {
      const o = String(f.a._id) === String(child._id) ? f.b : f.a;
      return { id: o._id, firstName: o.firstName, avatar: o.avatar, color: o.color, since: f.acceptedAt, auto: auto.includes(String(o._id)), label: child.friendLabels?.get(String(o._id)) || null };
    });
    const pending = await Video.find({ source: 'child', status: 'published', viewers: { $elemMatch: { child: child._id, status: 'pending' } } })
      .sort({ publishedAt: -1 })
      .populate('child', 'firstName avatar color');
    res.json({ enabled: child.settings?.friendVideos !== false, friends, pending: pending.map((v) => asCard(v)) });
  })
);

router.put(
  '/friends/:childId',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    child.settings.friendVideos = !!req.body.enabled;
    child.markModified('settings');
    await child.save();
    realtime.toChild(child._id, 'settings', {});
    res.json({ enabled: child.settings.friendVideos });
  })
);

router.post(
  '/friends/:childId/auto',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    const friend = String(req.body.friend);
    const set = new Set((child.autoApproveFriends || []).map(String));
    if (req.body.auto) set.add(friend);
    else set.delete(friend);
    child.autoApproveFriends = [...set];
    if (req.body.label !== undefined) child.friendLabels.set(friend, String(req.body.label).slice(0, 40));
    await child.save();
    if (req.body.auto) {
      // Les vidéos de cet ami en attente arrivent directement.
      await Video.updateMany(
        { child: friend, viewers: { $elemMatch: { child: child._id, status: 'pending' } } },
        { $set: { 'viewers.$.status': 'approved', 'viewers.$.auto': true, 'viewers.$.at': new Date() } }
      );
    }
    res.json({ ok: true, auto: !!req.body.auto });
  })
);

// Deuxième validation par le parent de l'enfant qui regarde.
router.post(
  '/:id/viewer',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.body.child);
    const v = await Video.findById(req.params.id);
    const entry = v?.viewers?.find((x) => String(x.child) === String(child._id));
    if (!entry) throw new HttpError(404, 'Vidéo introuvable');
    entry.status = req.body.accept ? 'approved' : 'refused';
    entry.at = new Date();
    await v.save();
    if (req.body.accept) realtime.toChild(child._id, 'friend-video', { id: v._id });
    realtime.toFamily(req.familyId, 'inbox', { reason: 'friendVideo' });
    res.json({ ok: true, status: entry.status });
  })
);

module.exports = router;
module.exports.friendIds = friendIds;
module.exports.computeViewers = computeViewers;
