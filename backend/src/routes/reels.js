const router = require('express').Router();
const { Reel, Source, Usage, Child } = require('../models');
const { authenticate, requireAdult, requireChild, loadOwnChild } = require('../middleware/auth');
const { HttpError, wrap, dayKey } = require('../utils');
const usageSvc = require('../services/usage');
const reelsSvc = require('../services/reels');
const { THEME_SUGGESTIONS } = require('../seed/content');
const realtime = require('../services/realtime');
const { assertLimit, reelQuota } = require('../services/access');

router.use(authenticate);

const asReel = (r, me) => ({
  id: r._id,
  platform: r.platform,
  via: r.via || r.platform,
  embedId: r.platform === 'demo' ? undefined : r.embedId,
  mediaUrl: r.mediaUrl,
  thumbUrl: r.thumbUrl,
  title: r.title,
  caption: r.caption,
  author: r.author,
  duration: r.duration,
  theme: r.theme,
  color: r.color,
  accent: r.accent,
  shape: r.shape,
  short: r.short,
  minAge: r.minAge,
  tags: r.tags,
  analysis: r.analysis,
  status: r.status,
  myReaction: me ? r.reactions?.find((x) => String(x.child) === String(me))?.emoji : undefined,
});

// Reels déjà vus ces 30 derniers jours (pour proposer d'abord les nouveaux).
async function seenRecently(childId) {
  const since = dayKey(new Date(Date.now() - 30 * 86400000));
  const usages = await Usage.find({ child: childId, date: { $gte: since } }).select('reels');
  return new Set(usages.flatMap((u) => (u.reels || []).map(String)));
}

/* ---------------- Côté parent ---------------- */

router.get('/suggestions', requireAdult, (_req, res) => res.json(THEME_SUGGESTIONS));

// Accueil « Reels de Léa » : dans son fil, à trier, vus cette semaine, sources avec le nombre de reels gardés.
router.get(
  '/:childId/overview',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    const [sources, counts, week] = await Promise.all([
      Source.find({ child: child._id }).sort({ createdAt: 1 }),
      Reel.aggregate([{ $match: { child: child._id } }, { $group: { _id: { source: '$source', status: '$status' }, n: { $sum: 1 } } }]),
      Usage.find({ child: child._id, date: { $gte: dayKey(new Date(Date.now() - 6 * 86400000)) } }).select('reels'),
    ]);
    const count = (status, source) => counts.filter((c) => c._id.status === status && (!source || String(c._id.source) === String(source))).reduce((a, c) => a + c.n, 0);
    const seen = await seenRecently(child._id);
    const kept = await Reel.find({ child: child._id, status: 'kept' }).select('_id');
    const inFeed = kept.filter((r) => !seen.has(String(r._id))).length;
    res.json({
      child: { id: child._id, firstName: child.firstName, color: child.color },
      inFeed,
      kept: kept.length,
      toSort: count('pending'),
      excluded: count('excluded'),
      seenWeek: week.reduce((a, u) => a + (u.reels?.length || 0), 0),
      lowStock: inFeed < 8,
      sources: sources.map((s) => ({
        id: s._id, platform: s.platform, kind: s.kind, title: s.title, handle: s.handle, theme: s.theme, url: s.url, status: s.status, note: s.note,
        demo: !!s.demoKey, kept: count('kept', s._id), pending: count('pending', s._id), total: counts.filter((c) => String(c._id.source) === String(s._id)).reduce((a, c) => a + c.n, 0),
      })),
    });
  })
);

router.post(
  '/:childId/sources',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    await assertLimit(req, 'reelSources', await Source.countDocuments({ child: child._id }));
    const r = await reelsSvc.addSources(child, req.body || {});
    if (r.error && !r.source && !r.added) throw new HttpError(400, r.error);
    const toSort = await Reel.countDocuments({ child: child._id, status: 'pending' });
    if (r.added) realtime.toFamily(req.familyId, 'inbox', { reason: 'reels' });
    res.status(201).json({
      source: r.source ? { id: r.source._id, title: r.source.title, platform: r.source.platform, status: r.source.status, note: r.source.note } : null,
      added: r.added || 0, excluded: r.excluded || 0, toSort, warning: r.error,
    });
  })
);

router.delete(
  '/sources/:id',
  requireAdult,
  wrap(async (req, res) => {
    const s = await Source.findOne({ _id: req.params.id, family: req.familyId });
    if (!s) throw new HttpError(404, 'Source introuvable');
    // Les reels encore à trier partent avec la source ; ceux déjà gardés restent jusqu'à leur retrait.
    await Reel.deleteMany({ source: s._id, status: { $in: ['pending', 'excluded'] } });
    await s.deleteOne();
    res.json({ ok: true });
  })
);

router.post(
  '/:childId/refresh',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    res.json({ added: await reelsSvc.refreshSources(child) });
  })
);

// File de tri : un paquet de 10 à 20 reels, analysés, dans l'ordre appris des choix du parent.
router.get(
  '/:childId/queue',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    const pending = await Reel.find({ child: child._id, status: 'pending' }).sort({ createdAt: 1 }).limit(60);
    const ordered = (await reelsSvc.learnedOrder(child, pending)).slice(0, 20);
    res.json({ child: { id: child._id, firstName: child.firstName, age: child.age }, reels: ordered.map((r) => asReel(r)), total: pending.length });
  })
);

router.post(
  '/:id/decide',
  requireAdult,
  wrap(async (req, res) => {
    const r = await Reel.findOne({ _id: req.params.id, family: req.familyId });
    if (!r) throw new HttpError(404, 'Reel introuvable');
    r.status = req.body.keep ? 'kept' : 'refused';
    r.decidedAt = new Date();
    r.decidedBy = req.user._id;
    await r.save();
    if (r.status === 'kept') realtime.toChild(r.child, 'reels', { added: 1 });
    res.json({ ok: true, status: r.status });
  })
);

router.post(
  '/:id/undo',
  requireAdult,
  wrap(async (req, res) => {
    const r = await Reel.findOne({ _id: req.params.id, family: req.familyId });
    if (!r) throw new HttpError(404, 'Reel introuvable');
    r.status = 'pending';
    r.decidedAt = undefined;
    await r.save();
    res.json({ ok: true, reel: asReel(r) });
  })
);

router.get(
  '/:childId/kept',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    const seen = await seenRecently(child._id);
    const list = await Reel.find({ child: child._id, status: 'kept' }).sort({ decidedAt: -1 });
    res.json(list.map((r) => ({ ...asReel(r), seen: seen.has(String(r._id)) })));
  })
);

// Retirer un reel du fil à tout moment.
router.post(
  '/:id/remove',
  requireAdult,
  wrap(async (req, res) => {
    const r = await Reel.findOne({ _id: req.params.id, family: req.familyId });
    if (!r) throw new HttpError(404, 'Reel introuvable');
    r.status = 'removed';
    await r.save();
    await Child.updateOne({ _id: r.child }, { $pull: { favoriteReels: r._id } });
    res.json({ ok: true });
  })
);

/* ---------------- Côté enfant : onglet « Pour toi » ---------------- */

async function quotaOf(child) {
  const usage = await usageSvc.today(child._id);
  const quota = await reelQuota(child);
  const watched = (usage.videos?.length || 0) + (usage.reels?.length || 0);
  return { usage, quota, watched, remaining: Math.max(0, quota - watched) };
}

router.get(
  '/feed',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const { usage, quota, watched, remaining } = await quotaOf(c);
    const today = new Set((usage.reels || []).map(String));
    const seen = await seenRecently(c._id);
    const kept = await Reel.find({ child: c._id, status: 'kept' }).sort({ decidedAt: -1 });
    // Les nouveaux d'abord ; jamais deux fois le même dans la journée.
    const fresh = kept.filter((r) => !seen.has(String(r._id)));
    const again = kept.filter((r) => seen.has(String(r._id)) && !today.has(String(r._id)));
    const list = [...fresh, ...again].slice(0, remaining);
    res.json({ quota, watched, remaining, ended: remaining === 0, fresh: fresh.length, reels: list.map((r) => asReel(r, c._id)), noMore: fresh.length + again.length === 0 });
  })
);

router.post(
  '/:id/view',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const r = await Reel.findOne({ _id: req.params.id, child: c._id, status: 'kept' });
    if (!r) throw new HttpError(404, 'Reel introuvable');
    const { usage, quota } = await quotaOf(c);
    if (!usage.reels.map(String).includes(String(r._id))) {
      const watched = (usage.videos?.length || 0) + (usage.reels?.length || 0);
      if (watched >= quota) return res.json({ remaining: 0, ended: true });
      usage.reels.push(r._id);
      if (r.theme) usage.themes.set(r.theme, (usage.themes.get(r.theme) || 0) + 1);
      await usage.save();
    }
    const remaining = Math.max(0, quota - ((usage.videos?.length || 0) + usage.reels.length));
    res.json({ remaining, ended: remaining === 0 });
  })
);

// Réactions par emojis prédéfinis, sans compteur public.
router.post(
  '/:id/react',
  requireChild,
  wrap(async (req, res) => {
    const r = await Reel.findOne({ _id: req.params.id, child: req.child._id });
    if (!r) throw new HttpError(404, 'Reel introuvable');
    r.reactions = r.reactions.filter((x) => String(x.child) !== String(req.child._id));
    if (req.body.emoji) r.reactions.push({ child: req.child._id, emoji: req.body.emoji });
    await r.save();
    res.json({ ok: true, emoji: req.body.emoji || null });
  })
);

// « Garder » : favoris visibles par l'enfant seul.
router.post(
  '/:id/favorite',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const has = (c.favoriteReels || []).map(String).includes(req.params.id);
    c.favoriteReels = has ? c.favoriteReels.filter((f) => String(f) !== req.params.id) : [...(c.favoriteReels || []), req.params.id];
    await c.save();
    res.json({ favorite: !has });
  })
);

router.get(
  '/favorites/mine',
  requireChild,
  wrap(async (req, res) => {
    const list = await Reel.find({ _id: { $in: req.child.favoriteReels || [] }, status: 'kept' });
    res.json(list.map((r) => asReel(r, req.child._id)));
  })
);

module.exports = router;
module.exports.asReel = asReel;
module.exports.seenRecently = seenRecently;
