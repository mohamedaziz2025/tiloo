const router = require('express').Router();
const { Family, User, Child, RewardRequest, StarTx } = require('../models');
const { authenticate, requireAdult, requireParent } = require('../middleware/auth');
const { HttpError, wrap, randomCode, weekStart, dayKey } = require('../utils');
const realtime = require('../services/realtime');

router.use(authenticate, requireAdult);

router.get(
  '/',
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    const members = await User.find({ family: req.familyId }).select('name role relation color email createdAt');
    const children = await Child.find({ family: req.familyId });
    res.json({ family, members, children });
  })
);

router.patch(
  '/',
  requireParent,
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    if (req.body.name) family.name = req.body.name;
    // La formule ne se change plus ici : demande via /api/subscription, activation par l'admin.
    await family.save();
    res.json(family);
  })
);

// Inviter l'autre parent (mêmes droits) ou un proche (discute et joue, sans réglages).
router.post(
  '/invites',
  requireParent,
  wrap(async (req, res) => {
    const { role = 'relative', relation } = req.body || {};
    if (!['parent', 'relative'].includes(role)) throw new HttpError(400, 'Rôle inconnu');
    const family = await Family.findById(req.familyId);
    const code = randomCode(8);
    family.invites.push({ code, role, relation: relation || (role === 'parent' ? 'Parent' : 'Proche') });
    await family.save();
    res.status(201).json({ code, role, relation, link: `tiloo://join/${code}` });
  })
);

router.delete(
  '/members/:id',
  requireParent,
  wrap(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) throw new HttpError(400, 'Utilisez « Compte et données » pour supprimer votre compte');
    const member = await User.findOne({ _id: req.params.id, family: req.familyId });
    if (!member) throw new HttpError(404, 'Membre introuvable');
    member.family = null;
    await member.save();
    res.json({ ok: true });
  })
);

router.patch(
  '/team',
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    family.team = { ...family.team.toObject(), ...req.body };
    await family.save();
    res.json(family.team);
  })
);

// Quête manuelle (« lisez trois histoires ensemble ») : le parent coche.
router.post(
  '/quests/:key/tick',
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    const week = dayKey(weekStart());
    const q = family.questTicks.find((t) => t.week === week && t.key === req.params.key);
    if (q) q.count += 1;
    else family.questTicks.push({ week, key: req.params.key, count: 1 });
    await family.save();
    res.json({ ok: true });
  })
);

/* Récompenses réelles (« 200 étoiles = sortie vélo ») */

router.get(
  '/rewards',
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    const requests = await RewardRequest.find({ family: req.familyId }).sort({ createdAt: -1 }).limit(50).populate('child', 'firstName color avatar').populate('challenge', 'title');
    const kids = await Child.find({ family: req.familyId }).select('firstName goal color stars settings.games');
    const rewards = [...family.rewards].sort((a, b) => (a.order || 0) - (b.order || 0) || a.cost - b.cost);
    res.json({ rewards, requests, goals: kids.map((k) => ({ child: k._id, firstName: k.firstName, goal: k.goal, stars: k.stars, games: k.settings?.games })) });
  })
);

const { uploader, mediaUrl } = require('../services/upload');
const REWARD_FIELDS = ['title', 'cost', 'icon', 'color', 'type', 'availability', 'when', 'order'];
const rewardData = (b) => {
  const o = {};
  for (const k of REWARD_FIELDS) if (b[k] !== undefined && b[k] !== '') o[k] = k === 'cost' || k === 'order' ? Number(b[k]) : String(b[k]).slice(0, 80);
  return o;
};

// Temps estimé pour l'obtenir : d'après les étoiles gagnées ces 14 derniers jours.
async function estimate(familyId, childId, cost) {
  const mongoose = require('mongoose');
  const match = { family: new mongoose.Types.ObjectId(familyId), amount: { $gt: 0 }, kind: { $in: ['mission', 'game', 'learn', 'daily', 'challenge'] }, createdAt: { $gte: new Date(Date.now() - 14 * 86400000) } };
  if (childId) match.child = new mongoose.Types.ObjectId(childId);
  const agg = await StarTx.aggregate([{ $match: match }, { $group: { _id: '$child', sum: { $sum: '$amount' } } }]);
  const perDay = agg.length ? Math.max(5, agg.reduce((a, x) => a + x.sum, 0) / agg.length / 14) : 25;
  const days = Math.max(1, Math.round(cost / perDay));
  const text = days <= 1 ? 'Environ 1 jour' : days < 7 ? `Environ ${days} jours` : days < 10 ? 'Environ 1 semaine' : days < 14 ? 'Environ 1 semaine et demie' : `Environ ${Math.round(days / 7)} semaines`;
  return { days, perDay: Math.round(perDay), text };
}

router.get(
  '/rewards/estimate',
  wrap(async (req, res) => res.json(await estimate(req.familyId, req.query.child, Number(req.query.cost) || 100)))
);

router.post(
  '/rewards',
  requireParent,
  uploader('photos', 10).single('photo'),
  wrap(async (req, res) => {
    const b = typeof req.body.meta === 'string' ? JSON.parse(req.body.meta) : req.body || {};
    const data = rewardData(b);
    if (!data.title || !data.cost) throw new HttpError(400, 'Nom et prix en étoiles requis');
    const family = await Family.findById(req.familyId);
    family.rewards.push({ ...data, order: data.order ?? family.rewards.length, photoUrl: req.file ? mediaUrl('photos', req.file.filename) : undefined, createdAt: new Date() });
    await family.save();
    for (const c of await Child.find({ family: req.familyId }).select('_id')) realtime.toChild(c._id, 'shop', {});
    res.status(201).json(family.rewards);
  })
);

router.patch(
  '/rewards/:id',
  requireParent,
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    const r = family.rewards.id(req.params.id);
    if (!r) throw new HttpError(404, 'Récompense introuvable');
    Object.assign(r, rewardData(req.body || {}));
    await family.save();
    res.json(family.rewards);
  })
);

// Ordre d'affichage dans la boutique de l'enfant.
router.put(
  '/rewards/order',
  requireParent,
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    (req.body.ids || []).forEach((id, i) => {
      const r = family.rewards.id(id);
      if (r) r.order = i;
    });
    await family.save();
    res.json(family.rewards);
  })
);

router.delete(
  '/rewards/:id',
  requireParent,
  wrap(async (req, res) => {
    const family = await Family.findById(req.familyId);
    family.rewards = family.rewards.filter((r) => String(r._id) !== req.params.id);
    await family.save();
    res.json(family.rewards);
  })
);

router.post(
  '/reward-requests/:id',
  requireParent,
  wrap(async (req, res) => {
    const r = await RewardRequest.findOne({ _id: req.params.id, family: req.familyId });
    if (!r || r.status !== 'pending') throw new HttpError(404, 'Demande introuvable');
    const accept = !!req.body.accept;
    r.status = accept ? 'accepted' : 'refused';
    await r.save();
    if (!accept && r.cost > 0) {
      // Annulée : les étoiles sont rendues.
      const child = await Child.findById(r.child);
      child.stars += r.cost;
      await child.save();
      await StarTx.create({ child: child._id, family: child.family, amount: r.cost, kind: 'reward', reason: `Rendu : ${r.title}` });
    }
    realtime.toChild(r.child, 'reward', { status: r.status, title: r.title });
    res.json(r);
  })
);

module.exports = router;
