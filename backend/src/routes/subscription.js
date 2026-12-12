const router = require('express').Router();
const { Plan, Subscription } = require('../models');
const { authenticate, requireAdult, requireParent } = require('../middleware/auth');
const { HttpError, wrap } = require('../utils');
const access = require('../services/access');

router.use(authenticate, requireAdult);

// Écran « Abonnement » : formules proposées (prix et fonctions choisis par l'admin) et formule en cours.
router.get(
  '/',
  wrap(async (req, res) => {
    const plans = await Plan.find({ active: true }).sort({ order: 1, price: 1 });
    res.json({
      plans: plans.map(access.publicPlan),
      features: access.FEATURES.map(({ key, kind, group, label, description, unit }) => ({ key, kind, group, label, description, unit })),
      access: await access.accessSummary(req.familyId),
    });
  })
);

// Le parent choisit une formule : la demande part à l'équipe Tiloo, qui l'active à réception du paiement.
router.post(
  '/request',
  requireParent,
  wrap(async (req, res) => {
    const ref = String(req.body?.plan || '');
    const plan = await Plan.findOne({ active: true, ...(/^[a-f0-9]{24}$/i.test(ref) ? { _id: ref } : { key: ref }) });
    if (!plan) throw new HttpError(404, 'Formule introuvable');
    const current = await access.currentSubscription(req.familyId);
    if (current && String(current.plan?._id) === String(plan._id)) throw new HttpError(400, 'C’est déjà votre formule');
    // Revenir à la formule gratuite : immédiat, sans passer par l'équipe.
    if (plan.isFree) {
      if (current) {
        current.status = 'canceled';
        current.canceledAt = new Date();
        await current.save();
      }
      await Subscription.updateMany({ family: req.familyId, status: 'pending' }, { $set: { status: 'canceled', canceledAt: new Date() } });
      await access.syncFamilyPlan(req.familyId);
      await access.notifyFamily(req.familyId, 'canceled');
      return res.json({ access: await access.accessSummary(req.familyId) });
    }
    await Subscription.updateMany({ family: req.familyId, status: 'pending' }, { $set: { status: 'canceled', canceledAt: new Date() } });
    await Subscription.create({
      family: req.familyId, plan: plan._id, planKey: plan.key, planName: plan.name, price: plan.price, currency: plan.currency, interval: plan.interval,
      status: 'pending', requestedBy: req.user._id, method: 'demande',
    });
    res.status(201).json({ access: await access.accessSummary(req.familyId) });
  })
);

router.delete(
  '/request',
  requireParent,
  wrap(async (req, res) => {
    await Subscription.updateMany({ family: req.familyId, status: 'pending' }, { $set: { status: 'canceled', canceledAt: new Date() } });
    res.json({ access: await access.accessSummary(req.familyId) });
  })
);

module.exports = router;
