const router = require('express').Router();
const { Advice, Child, Usage } = require('../models');
const { authenticate, requireAdult } = require('../middleware/auth');
const { requireFeature } = require('../services/access');
const { HttpError, wrap, dayKey } = require('../utils');

router.use(authenticate, requireAdult, requireFeature('community'));

router.get(
  '/',
  wrap(async (req, res) => {
    const q = {};
    if (req.query.category) q.category = req.query.category;
    if (req.query.kind) q.kind = req.query.kind;
    if (req.query.age) Object.assign(q, { ageMin: { $lte: Number(req.query.age) }, ageMax: { $gte: Number(req.query.age) } });
    const list = await Advice.find(q).sort({ createdAt: -1 });
    const saved = req.user.savedAdvice.map(String);
    res.json(list.map((a) => ({ ...a.toJSON(), saved: saved.includes(String(a._id)) })));
  })
);

// Conseil de la semaine lié à l'activité réelle de l'enfant.
router.get(
  '/weekly',
  wrap(async (req, res) => {
    const kids = await Child.find({ family: req.familyId });
    const days = [...Array(7)].map((_, i) => dayKey(new Date(Date.now() - i * 86400000)));
    const out = [];
    for (const k of kids) {
      const usages = await Usage.find({ child: k._id, date: { $in: days } });
      const themes = {};
      for (const u of usages) for (const [t, n] of u.themes || []) themes[t] = (themes[t] || 0) + n;
      const top = Object.entries(themes).sort((a, b) => b[1] - a[1])[0]?.[0] || k.passions?.[0] || 'nature';
      const advice = (await Advice.findOne({ tags: top })) || (await Advice.findOne({ kind: 'activity' }));
      const labels = { animaux: 'les animaux', espace: 'l’espace', sciences: 'les sciences', nature: 'la nature', histoire: 'l’histoire', cuisine: 'la cuisine', maths: 'les maths', geographie: 'la géographie', sport: 'le sport', bricolage: 'le bricolage', langues: 'les langues' };
      out.push({ child: { id: k._id, firstName: k.firstName, color: k.color }, theme: top, headline: `${k.firstName} adore ${labels[top] || top} cette semaine, voici des idées à faire ensemble.`, advice });
    }
    res.json(out);
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const a = await Advice.findById(req.params.id);
    if (!a) throw new HttpError(404, 'Conseil introuvable');
    res.json({ ...a.toJSON(), saved: req.user.savedAdvice.map(String).includes(String(a._id)) });
  })
);

router.post(
  '/:id/save',
  wrap(async (req, res) => {
    const id = req.params.id;
    const has = req.user.savedAdvice.map(String).includes(id);
    req.user.savedAdvice = has ? req.user.savedAdvice.filter((x) => String(x) !== id) : [...req.user.savedAdvice, id];
    await req.user.save();
    res.json({ saved: !has });
  })
);

module.exports = router;
