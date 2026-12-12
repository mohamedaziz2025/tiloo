const router = require('express').Router();
const { Friendship, Child, User, Conversation } = require('../models');
const { authenticate, requireChild, requireAdult } = require('../middleware/auth');
const { HttpError, wrap } = require('../utils');
const alerts = require('../services/alerts');
const realtime = require('../services/realtime');

router.use(authenticate);

const mini = (c) => ({ id: c._id, firstName: c.firstName, avatar: c.avatar, color: c.color });

/* ---------------- Côté enfant ---------------- */

// Mes amis + demandes « En attente » (sans mention des parents).
router.get(
  '/',
  requireChild,
  wrap(async (req, res) => {
    const me = req.child._id;
    const list = await Friendship.find({ $or: [{ a: me }, { b: me }], status: { $in: ['accepted', 'pending'] } })
      .populate('a', 'firstName avatar color')
      .populate('b', 'firstName avatar color');
    const other = (f) => (String(f.a._id) === String(me) ? f.b : f.a);
    const family = await User.find({ family: req.child.family }).select('name relation role color');
    const siblings = await Child.find({ family: req.child.family, _id: { $ne: me } }).select('firstName avatar color');
    res.json({
      friends: list.filter((f) => f.status === 'accepted').map((f) => ({ ...mini(other(f)), friendshipId: f._id, since: f.acceptedAt })),
      pending: list.filter((f) => f.status === 'pending').map((f) => ({ ...mini(other(f)), friendshipId: f._id })),
      family: family.map((u) => ({ id: u._id, name: u.relation && u.relation !== 'Parent' ? u.relation : u.name, color: u.color, kind: 'adult' })),
      siblings: siblings.map(mini),
      myCode: req.child.friendCode,
    });
  })
);

// Ajouter un ami avec son code (échangé en vrai) : jamais de recherche par nom.
router.post(
  '/request',
  requireChild,
  wrap(async (req, res) => {
    const code = String(req.body.code || '').trim().toUpperCase().replace(/^TILOO:/, '');
    const me = req.child;
    const target = await Child.findOne({ friendCode: code });
    if (!target) throw new HttpError(404, 'Ce code ne marche pas. Vérifie avec ton ami !');
    if (String(target._id) === String(me._id)) throw new HttpError(400, 'C’est ton propre code !');
    if (String(target.family) === String(me.family)) throw new HttpError(400, 'Vous êtes déjà dans la même famille !');
    const existing = await Friendship.findOne({ $or: [{ a: me._id, b: target._id }, { a: target._id, b: me._id }] });
    if (existing && ['accepted', 'pending'].includes(existing.status)) {
      return res.json({ status: existing.status, friend: mini(target) });
    }
    if (existing && existing.status === 'blocked') throw new HttpError(403, 'Ce code ne marche pas. Vérifie avec ton ami !');
    const f = existing || new Friendship({ a: me._id, b: target._id, aFamily: me.family, bFamily: target.family });
    f.status = 'pending';
    f.aApproval = 'pending';
    f.bApproval = 'pending';
    if (existing) {
      f.a = me._id; f.b = target._id; f.aFamily = me.family; f.bFamily = target.family;
    }
    await f.save();
    // La demande arrive chez les deux parents.
    realtime.toFamily(me.family, 'inbox', { reason: 'friend' });
    realtime.toFamily(target.family, 'inbox', { reason: 'friend' });
    res.status(201).json({ status: 'pending', friend: mini(target) });
  })
);

// Quand les deux parents ont accepté, Tiloo présente les deux enfants.
router.post(
  '/intros/:id/seen',
  requireChild,
  wrap(async (req, res) => {
    await Friendship.updateOne({ _id: req.params.id }, { $addToSet: { introSeenBy: req.child._id } });
    res.json({ ok: true });
  })
);

/* ---------------- Côté parent ---------------- */

async function commonFriends(aId, bId) {
  const friendsOf = async (id) =>
    (await Friendship.find({ status: 'accepted', $or: [{ a: id }, { b: id }] })).map((f) => String(String(f.a) === String(id) ? f.b : f.a));
  const [fa, fb] = await Promise.all([friendsOf(aId), friendsOf(bId)]);
  const common = fa.filter((x) => fb.includes(x));
  return Child.find({ _id: { $in: common } }).select('firstName');
}

router.get(
  '/requests',
  requireAdult,
  wrap(async (req, res) => {
    const fam = req.familyId;
    const list = await Friendship.find({
      status: 'pending',
      $or: [{ aFamily: fam, aApproval: 'pending' }, { bFamily: fam, bApproval: 'pending' }],
    })
      .populate('a', 'firstName avatar color family birthYear')
      .populate('b', 'firstName avatar color family birthYear');
    const out = [];
    for (const f of list) {
      const mineIsA = String(f.aFamily) === String(fam);
      const mine = mineIsA ? f.a : f.b;
      const other = mineIsA ? f.b : f.a;
      const otherParent = await User.findOne({ family: other.family, role: 'parent' }).select('name');
      out.push({
        id: f._id,
        child: mini(mine),
        other: { ...mini(other), age: other.birthYear ? new Date().getFullYear() - other.birthYear : null },
        otherParent: otherParent?.name || 'Parent',
        common: (await commonFriends(mine._id, other._id)).map((c) => c.firstName),
        otherAccepted: (mineIsA ? f.bApproval : f.aApproval) === 'accepted',
        createdAt: f.createdAt,
      });
    }
    res.json(out);
  })
);

router.post(
  '/requests/:id',
  requireAdult,
  wrap(async (req, res) => {
    if (req.user.role !== 'parent') throw new HttpError(403, 'Réservé aux parents');
    const f = await Friendship.findById(req.params.id);
    if (!f || f.status !== 'pending') throw new HttpError(404, 'Demande introuvable');
    const fam = req.familyId;
    const accept = !!req.body.accept;
    if (String(f.aFamily) === String(fam)) f.aApproval = accept ? 'accepted' : 'refused';
    else if (String(f.bFamily) === String(fam)) f.bApproval = accept ? 'accepted' : 'refused';
    else throw new HttpError(403, 'Accès refusé');
    // L'amitié n'existe que si les deux parents acceptent.
    if (f.aApproval === 'refused' || f.bApproval === 'refused') f.status = 'refused';
    else if (f.aApproval === 'accepted' && f.bApproval === 'accepted') {
      f.status = 'accepted';
      f.acceptedAt = new Date();
      const exists = await Conversation.findOne({ kind: 'direct', children: { $all: [f.a, f.b], $size: 2 } });
      if (!exists) await Conversation.create({ kind: 'direct', children: [f.a, f.b] });
      const [a, b] = await Promise.all([Child.findById(f.a), Child.findById(f.b)]);
      await alerts.info(a, 'friend', `Nouvel ami pour ${a.firstName} : ${b.firstName}`);
      await alerts.info(b, 'friend', `Nouvel ami pour ${b.firstName} : ${a.firstName}`);
      realtime.toChild(a._id, 'friend', { firstName: b.firstName });
      realtime.toChild(b._id, 'friend', { firstName: a.firstName });
    }
    await f.save();
    realtime.toFamily(fam, 'inbox', { reason: 'friend' });
    res.json({ status: f.status });
  })
);

module.exports = router;
