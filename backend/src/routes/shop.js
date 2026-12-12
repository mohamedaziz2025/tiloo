const router = require('express').Router();
const { Family, RewardRequest, StarTx } = require('../models');
const { authenticate, requireChild } = require('../middleware/auth');
const { HttpError, wrap, weekStart } = require('../utils');
const { SHOP } = require('../services/catalog');
const { goalOf } = require('../services/goal');
const realtime = require('../services/realtime');

router.use(authenticate, requireChild);

// Disponibilité choisie par le parent : une fois, chaque semaine, ou sans limite.
function availabilityOf(r, requests) {
  const mine = requests.filter((q) => String(q.reward) === String(r._id) && q.status !== 'refused');
  if (r.availability === 'once' && mine.length) return { available: false, note: 'Déjà prise' };
  if (r.availability === 'weekly' && mine.some((q) => q.createdAt >= weekStart())) return { available: false, note: 'Revient lundi' };
  return { available: true };
}

const present = (r, c, requests) => ({
  id: r._id, title: r.title, cost: r.cost, icon: r.icon, color: r.color, type: r.type, availability: r.availability, when: r.when, photoUrl: r.photoUrl,
  isNew: r.createdAt && Date.now() - new Date(r.createdAt).getTime() < 7 * 86400000,
  pending: requests.some((q) => String(q.reward) === String(r._id) && q.status === 'pending'),
  goal: !!c.goal && String(c.goal) === String(r._id),
  left: Math.max(0, r.cost - c.stars),
  ...availabilityOf(r, requests),
});

// Boutique de Tiloo : récompenses réelles (composées par le parent), objets pour l'avatar et pour Tiloo.
router.get(
  '/',
  wrap(async (req, res) => {
    const c = req.child;
    const family = await Family.findById(c.family);
    const requests = await RewardRequest.find({ child: c._id, source: 'shop' }).sort({ createdAt: -1 }).limit(60);
    const rewards = [...(family?.rewards || [])].sort((a, b) => (a.order || 0) - (b.order || 0) || a.cost - b.cost).map((r) => present(r, c, requests));
    // L'objectif épinglé s'affiche en premier.
    rewards.sort((a, b) => Number(b.goal) - Number(a.goal));
    res.json({
      stars: c.stars,
      goal: await goalOf(c, family),
      affordable: rewards.filter((r) => r.available && r.cost <= c.stars).length,
      rewards,
      items: SHOP.map((i) => ({ ...i, owned: c.inventory.includes(i.id) })),
      equipped: c.equipped,
      house: c.house,
      requests: requests.slice(0, 10),
    });
  })
);

router.get(
  '/rewards/:id',
  wrap(async (req, res) => {
    const c = req.child;
    const family = await Family.findById(c.family);
    const r = family?.rewards.id(req.params.id);
    if (!r) throw new HttpError(404, 'Récompense introuvable');
    const requests = await RewardRequest.find({ child: c._id, source: 'shop' });
    res.json({ ...present(r, c, requests), stars: c.stars });
  })
);

// Épingler une récompense comme objectif : elle s'affiche sur l'accueil avec sa jauge.
router.post(
  '/goal',
  wrap(async (req, res) => {
    const c = req.child;
    c.goal = req.body.reward || undefined;
    await c.save();
    res.json({ goal: await goalOf(c) });
  })
);

router.post(
  '/buy',
  wrap(async (req, res) => {
    const c = req.child;
    const item = SHOP.find((i) => i.id === req.body.id);
    if (!item) throw new HttpError(404, 'Objet introuvable');
    if (c.inventory.includes(item.id)) return res.json({ ok: true, stars: c.stars });
    if (c.stars < item.price) throw new HttpError(400, `Il te manque ${item.price - c.stars} étoiles. Continue comme ça !`);
    c.stars -= item.price;
    c.inventory.push(item.id);
    if (item.slot) c.equipped = { ...(c.equipped?.toObject?.() || c.equipped || {}), [item.slot]: item.id };
    if (item.cat === 'decor') c.house.push({ item: item.id, x: 0.2 + Math.random() * 0.6, y: 0.45 + Math.random() * 0.35 });
    await c.save();
    await StarTx.create({ child: c._id, family: c.family, amount: -item.price, kind: 'shop', reason: item.name });
    res.json({ ok: true, stars: c.stars, equipped: c.equipped, inventory: c.inventory, house: c.house });
  })
);

router.post(
  '/equip',
  wrap(async (req, res) => {
    const c = req.child;
    const { slot, id } = req.body || {};
    if (!['tilooHat', 'tilooScarf', 'tilooGlasses', 'tilooBuddy', 'outfit'].includes(slot)) throw new HttpError(400, 'Emplacement inconnu');
    if (id && !c.inventory.includes(id)) throw new HttpError(400, 'Tu n’as pas encore cet objet');
    c.equipped = { ...(c.equipped?.toObject?.() || c.equipped || {}), [slot]: id || null };
    await c.save();
    res.json({ equipped: c.equipped });
  })
);

router.put(
  '/house',
  wrap(async (req, res) => {
    const c = req.child;
    const placements = (req.body.house || []).filter((p) => c.inventory.includes(p.item)).map((p) => ({ item: p.item, x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }));
    c.house = placements;
    await c.save();
    res.json({ house: c.house });
  })
);

// « Je la prends » : les étoiles sont dépensées, Tiloo dit qu'elle arrive bientôt, le parent est prévenu.
router.post(
  '/rewards/:id/request',
  wrap(async (req, res) => {
    const c = req.child;
    const family = await Family.findById(c.family);
    const r = family.rewards.id(req.params.id);
    if (!r) throw new HttpError(404, 'Récompense introuvable');
    const requests = await RewardRequest.find({ child: c._id, source: 'shop', reward: r._id });
    const av = availabilityOf(r, requests);
    if (!av.available) throw new HttpError(400, av.note === 'Revient lundi' ? 'Celle-ci revient lundi dans la boutique !' : 'Tu l’as déjà prise !');
    if (c.stars < r.cost) throw new HttpError(400, `Encore ${r.cost - c.stars} étoiles. Tu y es presque !`);
    c.stars -= r.cost;
    if (c.goal && String(c.goal) === String(r._id)) c.goal = undefined;
    await c.save();
    await StarTx.create({ child: c._id, family: c.family, amount: -r.cost, kind: 'reward', reason: r.title });
    const request = await RewardRequest.create({ family: c.family, child: c._id, reward: r._id, title: r.title, cost: r.cost });
    realtime.toFamily(c.family, 'inbox', { reason: 'reward' });
    realtime.toFamily(c.family, 'reward-taken', { child: c.firstName, title: r.title });
    res.status(201).json({ ok: true, stars: c.stars, request, title: r.title, message: 'Elle arrive bientôt ! Tiloo s’en occupe.' });
  })
);

module.exports = router;
