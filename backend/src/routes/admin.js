// Dashboard web de l'équipe Tiloo : accès à toute la plateforme, formules et abonnements.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const M = require('../models');
const { authenticate, requireAdmin, sign } = require('../middleware/auth');
const { HttpError, wrap, dayKey, pick } = require('../utils');
const access = require('../services/access');
const { eraseFamily, eraseChildren } = require('../services/erase');
const realtime = require('../services/realtime');

const PAGE = 25;
const rx = (q) => new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

async function paginate(model, filter, { page = 1, sort = { createdAt: -1 }, populate, select, limit = PAGE } = {}) {
  const p = Math.max(1, Number(page) || 1);
  let query = model.find(filter).sort(sort).skip((p - 1) * limit).limit(limit);
  if (select) query = query.select(select);
  for (const pop of [].concat(populate || [])) query = query.populate(pop);
  const [items, total] = await Promise.all([query, model.countDocuments(filter)]);
  return { items, total, page: p, pages: Math.max(1, Math.ceil(total / limit)) };
}

const adminOut = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt });

/* ---------------- Connexion ---------------- */

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    const user = await M.User.findOne({ email: String(email || '').toLowerCase().trim(), role: 'admin' });
    if (!user || !user.passwordHash || !(await bcrypt.compare(String(password || ''), user.passwordHash))) throw new HttpError(401, 'E-mail ou mot de passe incorrect');
    if (user.disabledAt) throw new HttpError(403, 'Ce compte administrateur est désactivé');
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ token: sign({ sub: String(user._id), kind: 'adult', role: 'admin' }, '12h'), user: adminOut(user) });
  })
);

router.use(authenticate, requireAdmin);

router.get('/me', (req, res) => res.json(adminOut(req.user)));

/* ---------------- Tableau de bord ---------------- */

const monthly = (s) => (s.interval === 'year' ? (s.price || 0) / 12 : s.interval === 'once' ? 0 : s.price || 0);

router.get(
  '/stats',
  wrap(async (_req, res) => {
    const now = new Date();
    const since30 = new Date(now.getTime() - 29 * 86400000);
    since30.setHours(0, 0, 0, 0);
    const [families, parents, relatives, children, admins, activeSubs, pending, plans, activeToday, activeWeek, logins7d, urgent, openAlerts, pendingVideos, reportedMessages, reportedPosts, newFamilies, newChildren, recentFamilies, recentRequests] = await Promise.all([
      M.Family.countDocuments(),
      M.User.countDocuments({ role: 'parent' }),
      M.User.countDocuments({ role: 'relative' }),
      M.Child.countDocuments(),
      M.User.countDocuments({ role: 'admin' }),
      M.Subscription.find(access.isCurrent(now)),
      M.Subscription.countDocuments({ status: 'pending' }),
      M.Plan.find().sort({ order: 1 }),
      M.Usage.distinct('child', { date: dayKey(now), seconds: { $gt: 0 } }),
      M.Usage.distinct('child', { date: { $gte: dayKey(new Date(now.getTime() - 6 * 86400000)) }, seconds: { $gt: 0 } }),
      M.User.countDocuments({ lastLoginAt: { $gte: new Date(now.getTime() - 7 * 86400000) } }),
      M.Alert.countDocuments({ status: 'open', level: 'urgent' }),
      M.Alert.countDocuments({ status: 'open' }),
      M.Video.countDocuments({ source: 'child', status: 'pending' }),
      M.Message.countDocuments({ 'reported.at': { $ne: null } }),
      M.Post.countDocuments({ 'reports.0': { $exists: true }, hidden: { $ne: true } }),
      M.Family.aggregate([{ $match: { createdAt: { $gte: since30 } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }]),
      M.Child.aggregate([{ $match: { createdAt: { $gte: since30 } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }]),
      M.Family.find().sort({ createdAt: -1 }).limit(6).select('name plan createdAt suspendedAt'),
      M.Subscription.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(6).populate('family', 'name'),
    ]);
    const signups = [...Array(30)].map((_, i) => {
      const date = new Date(since30.getTime() + i * 86400000).toISOString().slice(0, 10);
      return { date, families: newFamilies.find((x) => x._id === date)?.n || 0, children: newChildren.find((x) => x._id === date)?.n || 0 };
    });
    // Familles sans abonnement actif payant : comptées dans la formule gratuite.
    const paying = new Set(activeSubs.filter((s) => !plans.some((p) => p.isFree && String(p._id) === String(s.plan))).map((s) => String(s.family)));
    const byPlan = plans.map((p) => {
      const subs = activeSubs.filter((s) => String(s.plan) === String(p._id));
      return { id: p._id, key: p.key, name: p.name, isFree: p.isFree, count: p.isFree ? Math.max(0, families - paying.size) : subs.length, mrr: Math.round(subs.reduce((a, s) => a + monthly(s), 0) * 100) / 100 };
    });
    const paid = activeSubs.filter((s) => (s.price || 0) > 0);
    const mrr = Math.round(paid.reduce((a, s) => a + monthly(s), 0) * 100) / 100;
    res.json({
      counts: { families, parents, relatives, children, admins },
      subscriptions: { active: paid.length, pending, byPlan },
      revenue: { mrr, arr: Math.round(mrr * 12 * 100) / 100, currency: paid[0]?.currency || plans.find((p) => !p.isFree)?.currency || 'EUR' },
      activity: { activeToday: activeToday.length, activeWeek: activeWeek.length, logins7d },
      moderation: { urgentAlerts: urgent, openAlerts, pendingVideos, reportedMessages, reportedPosts },
      signups,
      recentFamilies,
      recentRequests,
    });
  })
);

/* ---------------- Formules ---------------- */

router.get('/features', (_req, res) => res.json(access.FEATURES));

function planFields(body) {
  const out = pick(body || {}, ['key', 'name', 'description', 'badge', 'price', 'currency', 'interval', 'active', 'highlighted', 'order']);
  if (out.key !== undefined) {
    out.key = String(out.key).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  if (out.price !== undefined) {
    out.price = Math.round(Number(out.price) * 100) / 100;
    if (!Number.isFinite(out.price) || out.price < 0) throw new HttpError(400, 'Prix invalide');
  }
  if (out.interval !== undefined && !['month', 'year', 'once'].includes(out.interval)) throw new HttpError(400, 'Période invalide');
  if (body.features !== undefined) out.features = [...new Set((body.features || []).filter((k) => access.BOOL_KEYS.includes(k)))];
  if (body.limits !== undefined) {
    out.limits = {};
    for (const k of access.LIMIT_KEYS) {
      const v = body.limits?.[k];
      out.limits[k] = v === null || v === undefined || v === '' ? null : Math.max(0, Math.floor(Number(v)) || 0);
    }
  }
  return out;
}

async function planStats() {
  const counts = await M.Subscription.aggregate([{ $match: access.isCurrent() }, { $group: { _id: '$plan', n: { $sum: 1 } } }]);
  const pend = await M.Subscription.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: '$plan', n: { $sum: 1 } } }]);
  return (id) => ({ subscribers: counts.find((c) => String(c._id) === String(id))?.n || 0, pending: pend.find((c) => String(c._id) === String(id))?.n || 0 });
}

router.get(
  '/plans',
  wrap(async (_req, res) => {
    const plans = await M.Plan.find().sort({ order: 1, price: 1 });
    const stat = await planStats();
    res.json(plans.map((p) => ({ ...p.toJSON(), priceLabel: access.priceLabel(p), ...stat(p._id) })));
  })
);

router.post(
  '/plans',
  wrap(async (req, res) => {
    const f = planFields(req.body);
    if (!f.name) throw new HttpError(400, 'Le nom est requis');
    f.key = f.key || planFields({ key: f.name }).key;
    if (await M.Plan.exists({ key: f.key })) throw new HttpError(409, 'Une formule utilise déjà cette clé');
    f.order = f.order ?? (await M.Plan.countDocuments());
    const plan = await M.Plan.create({ features: [], limits: {}, ...f, isFree: false });
    res.status(201).json(plan);
  })
);

router.patch(
  '/plans/:id',
  wrap(async (req, res) => {
    const plan = await M.Plan.findById(req.params.id);
    if (!plan) throw new HttpError(404, 'Formule introuvable');
    const f = planFields(req.body);
    if (f.key && f.key !== plan.key && (await M.Plan.exists({ key: f.key }))) throw new HttpError(409, 'Une formule utilise déjà cette clé');
    if (plan.isFree) {
      // La formule gratuite reste gratuite et toujours proposée.
      delete f.price;
      delete f.interval;
      delete f.active;
    }
    Object.assign(plan, f);
    if (f.limits) plan.markModified('limits');
    await plan.save();
    // Les abonnés gardent le prix payé ; seuls le nom et la clé suivent.
    await M.Subscription.updateMany({ plan: plan._id, status: { $in: ['active', 'pending'] } }, { $set: { planName: plan.name, planKey: plan.key } });
    if (f.key) await M.Family.updateMany({ _id: { $in: await M.Subscription.distinct('family', { plan: plan._id, ...access.isCurrent() }) } }, { $set: { plan: plan.key } });
    res.json(plan);
  })
);

router.delete(
  '/plans/:id',
  wrap(async (req, res) => {
    const plan = await M.Plan.findById(req.params.id);
    if (!plan) throw new HttpError(404, 'Formule introuvable');
    if (plan.isFree) throw new HttpError(400, 'La formule gratuite ne peut pas être supprimée');
    if (await M.Subscription.exists({ plan: plan._id, status: { $in: ['active', 'pending'] } })) {
      throw new HttpError(400, 'Des familles ont cette formule : désactivez-la plutôt (elle ne sera plus proposée)');
    }
    await plan.deleteOne();
    res.json({ ok: true });
  })
);

/* ---------------- Abonnements ---------------- */

const parseEnd = (v) => {
  if (v === null || v === '' || v === 'none') return null;
  if (v === undefined) return undefined;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Date de fin invalide');
  return d;
};

async function subOut(list) {
  const fams = [...new Set(list.map((s) => String(s.family?._id || s.family)))];
  const parents = await M.User.find({ family: { $in: fams }, role: 'parent' }).select('name email family');
  return list.map((s) => {
    const o = s.toJSON();
    o.parents = parents.filter((p) => String(p.family) === String(s.family?._id || s.family)).map((p) => ({ id: p._id, name: p.name, email: p.email }));
    o.current = s.status === 'active' && (!s.endsAt || s.endsAt > new Date());
    return o;
  });
}

router.get(
  '/subscriptions',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.status === 'current') Object.assign(filter, access.isCurrent());
    else if (req.query.status === 'history') filter.status = { $in: ['expired', 'canceled', 'refused'] };
    else if (req.query.status) filter.status = req.query.status;
    if (req.query.plan) filter.plan = req.query.plan;
    if (req.query.family) filter.family = req.query.family;
    if (req.query.q) {
      const r = rx(req.query.q);
      const users = await M.User.find({ $or: [{ name: r }, { email: r }] }).select('family');
      const fams = await M.Family.find({ name: r }).select('_id');
      filter.family = { $in: [...users.map((u) => u.family), ...fams.map((f) => f._id)].filter(Boolean) };
    }
    const sort = req.query.status === 'pending' ? { createdAt: 1 } : { updatedAt: -1 };
    const r = await paginate(M.Subscription, filter, { page: req.query.page, sort, populate: [{ path: 'family', select: 'name plan suspendedAt' }, { path: 'handledBy', select: 'name' }] });
    res.json({ ...r, items: await subOut(r.items) });
  })
);

// Attribuer directement une formule à une famille (paiement reçu, geste commercial…).
router.post(
  '/subscriptions',
  wrap(async (req, res) => {
    const { family, plan: planId, method = 'offert', note } = req.body || {};
    const fam = await M.Family.findById(family);
    if (!fam) throw new HttpError(404, 'Famille introuvable');
    const plan = await M.Plan.findById(planId);
    if (!plan) throw new HttpError(404, 'Formule introuvable');
    if (plan.isFree) {
      await M.Subscription.updateMany({ family: fam._id, status: 'active' }, { $set: { status: 'canceled', canceledAt: new Date() } });
      await access.syncFamilyPlan(fam._id);
      await access.notifyFamily(fam._id, 'canceled');
      return res.json({ ok: true });
    }
    const price = req.body.price === undefined || req.body.price === '' ? plan.price : Math.max(0, Number(req.body.price) || 0);
    const sub = new M.Subscription({ family: fam._id, plan: plan._id, price, currency: plan.currency, interval: plan.interval });
    await access.activate(sub, { endsAt: parseEnd(req.body.endsAt), method, note, by: req.user._id });
    await M.Subscription.updateMany({ family: fam._id, status: 'pending' }, { $set: { status: 'canceled', canceledAt: new Date(), handledBy: req.user._id } });
    await access.notifyFamily(fam._id, 'active');
    res.status(201).json(sub);
  })
);

router.post(
  '/subscriptions/:id/activate',
  wrap(async (req, res) => {
    const sub = await M.Subscription.findById(req.params.id);
    if (!sub) throw new HttpError(404, 'Abonnement introuvable');
    if (!['pending', 'expired', 'canceled', 'refused'].includes(sub.status)) throw new HttpError(400, 'Cet abonnement est déjà actif');
    if (req.body.price !== undefined && req.body.price !== '') sub.price = Math.max(0, Number(req.body.price) || 0);
    await access.activate(sub, { endsAt: parseEnd(req.body.endsAt), method: req.body.method, note: req.body.note, by: req.user._id });
    await access.notifyFamily(sub.family, 'active');
    res.json(sub);
  })
);

router.post(
  '/subscriptions/:id/refuse',
  wrap(async (req, res) => {
    const sub = await M.Subscription.findOne({ _id: req.params.id, status: 'pending' });
    if (!sub) throw new HttpError(404, 'Demande introuvable');
    Object.assign(sub, { status: 'refused', note: req.body.note ?? sub.note, handledBy: req.user._id, handledAt: new Date() });
    await sub.save();
    realtime.toFamily(sub.family, 'subscription', { status: 'refused' });
    res.json(sub);
  })
);

router.post(
  '/subscriptions/:id/cancel',
  wrap(async (req, res) => {
    const sub = await M.Subscription.findOne({ _id: req.params.id, status: 'active' });
    if (!sub) throw new HttpError(404, 'Abonnement actif introuvable');
    Object.assign(sub, { status: 'canceled', canceledAt: new Date(), handledBy: req.user._id, handledAt: new Date(), note: req.body.note ?? sub.note });
    await sub.save();
    await access.syncFamilyPlan(sub.family);
    await access.notifyFamily(sub.family, 'canceled');
    res.json(sub);
  })
);

// Prolonger, changer la date de fin, le prix ou la note.
router.patch(
  '/subscriptions/:id',
  wrap(async (req, res) => {
    const sub = await M.Subscription.findById(req.params.id);
    if (!sub) throw new HttpError(404, 'Abonnement introuvable');
    const endsAt = parseEnd(req.body.endsAt);
    if (endsAt !== undefined) sub.endsAt = endsAt;
    if (req.body.extendMonths) {
      const base = sub.endsAt && sub.endsAt > new Date() ? new Date(sub.endsAt) : new Date();
      base.setMonth(base.getMonth() + Number(req.body.extendMonths));
      sub.endsAt = base;
      if (sub.status === 'expired') sub.status = 'active';
    }
    for (const k of ['method', 'note']) if (req.body[k] !== undefined) sub[k] = req.body[k];
    if (req.body.price !== undefined && req.body.price !== '') sub.price = Math.max(0, Number(req.body.price) || 0);
    sub.handledBy = req.user._id;
    sub.handledAt = new Date();
    await sub.save();
    await access.syncFamilyPlan(sub.family);
    await access.notifyFamily(sub.family, sub.status);
    res.json(sub);
  })
);

/* ---------------- Familles ---------------- */

router.get(
  '/families',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.q) {
      const r = rx(req.query.q);
      const users = await M.User.find({ $or: [{ name: r }, { email: r }] }).select('family');
      const kids = await M.Child.find({ $or: [{ firstName: r }, { pseudo: r }, { friendCode: r }] }).select('family');
      filter.$or = [{ name: r }, { _id: { $in: [...users, ...kids].map((x) => x.family).filter(Boolean) } }];
    }
    if (req.query.plan) filter.plan = req.query.plan;
    if (req.query.suspended === '1') filter.suspendedAt = { $ne: null };
    const r = await paginate(M.Family, filter, { page: req.query.page, select: 'name plan suspendedAt createdAt' });
    const ids = r.items.map((f) => f._id);
    const [members, kids, subs] = await Promise.all([
      M.User.find({ family: { $in: ids } }).select('name email role family lastLoginAt'),
      M.Child.find({ family: { $in: ids } }).select('firstName family lastSeenAt'),
      M.Subscription.find({ family: { $in: ids }, $or: [access.isCurrent(), { status: 'pending' }] }).select('family status planName endsAt'),
    ]);
    const of = (list, f) => list.filter((x) => String(x.family) === String(f._id));
    res.json({
      ...r,
      items: r.items.map((f) => {
        const ms = of(members, f);
        const ks = of(kids, f);
        const ss = of(subs, f);
        const last = [...ms.map((m) => m.lastLoginAt), ...ks.map((k) => k.lastSeenAt)].filter(Boolean).sort((a, b) => b - a)[0];
        return {
          ...f.toJSON(),
          parents: ms.filter((m) => m.role === 'parent').map((m) => ({ id: m._id, name: m.name, email: m.email })),
          membersCount: ms.length,
          children: ks.map((k) => ({ id: k._id, firstName: k.firstName })),
          subscription: ss.find((s) => s.status === 'active') || null,
          pending: ss.find((s) => s.status === 'pending') || null,
          lastActiveAt: last || null,
        };
      }),
    });
  })
);

router.get(
  '/families/:id',
  wrap(async (req, res) => {
    const family = await M.Family.findById(req.params.id);
    if (!family) throw new HttpError(404, 'Famille introuvable');
    const [members, children, subscriptions, summary, usage, missions, videos, reels] = await Promise.all([
      M.User.find({ family: family._id }).sort({ createdAt: 1 }),
      M.Child.find({ family: family._id }).sort({ createdAt: 1 }),
      M.Subscription.find({ family: family._id }).sort({ createdAt: -1 }).populate('handledBy', 'name'),
      access.accessSummary(family._id),
      access.usageOf(family._id),
      M.Mission.countDocuments({ family: family._id }),
      M.Video.countDocuments({ family: family._id }),
      M.Reel.countDocuments({ family: family._id, status: 'kept' }),
    ]);
    res.json({
      family,
      members: members.map((u) => u.toPublic()),
      children,
      subscriptions,
      access: summary,
      usage,
      counts: { missions, videos, reels },
    });
  })
);

router.patch(
  '/families/:id',
  wrap(async (req, res) => {
    const family = await M.Family.findById(req.params.id);
    if (!family) throw new HttpError(404, 'Famille introuvable');
    if (req.body.name !== undefined) family.name = String(req.body.name).trim().slice(0, 80) || family.name;
    if (req.body.suspended !== undefined) family.suspendedAt = req.body.suspended ? new Date() : null;
    await family.save();
    res.json(family);
  })
);

router.delete(
  '/families/:id',
  wrap(async (req, res) => {
    if (!(await M.Family.exists({ _id: req.params.id }))) throw new HttpError(404, 'Famille introuvable');
    await eraseFamily(req.params.id);
    res.json({ ok: true });
  })
);

/* ---------------- Comptes adultes ---------------- */

router.get(
  '/users',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    else filter.role = { $ne: 'admin' };
    if (req.query.q) filter.$or = [{ name: rx(req.query.q) }, { email: rx(req.query.q) }];
    if (req.query.disabled === '1') filter.disabledAt = { $ne: null };
    const r = await paginate(M.User, filter, { page: req.query.page, populate: { path: 'family', select: 'name plan suspendedAt' } });
    res.json({ ...r, items: r.items.map((u) => ({ ...u.toPublic(), family: u.family })) });
  })
);

router.get(
  '/users/:id',
  wrap(async (req, res) => {
    const user = await M.User.findById(req.params.id).populate('family', 'name plan suspendedAt');
    if (!user) throw new HttpError(404, 'Compte introuvable');
    const children = user.family ? await M.Child.find({ family: user.family._id }).select('firstName grade birthDate birthYear avatar color') : [];
    res.json({ user: { ...user.toPublic(), family: user.family }, children });
  })
);

router.patch(
  '/users/:id',
  wrap(async (req, res) => {
    const user = await M.User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'Compte introuvable');
    if (req.body.email !== undefined) {
      const email = String(req.body.email).toLowerCase().trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'E-mail invalide');
      if (email !== user.email && (await M.User.exists({ email }))) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail');
      user.email = email;
    }
    if (req.body.name !== undefined) user.name = String(req.body.name).trim() || user.name;
    if (req.body.relation !== undefined) user.relation = String(req.body.relation).trim() || user.relation;
    if (req.body.role !== undefined) {
      if (user.role === 'admin' || req.body.role === 'admin') throw new HttpError(400, 'Gérez les administrateurs depuis l’onglet Administrateurs');
      if (!['parent', 'relative'].includes(req.body.role)) throw new HttpError(400, 'Rôle inconnu');
      user.role = req.body.role;
    }
    if (req.body.disabled !== undefined) {
      if (String(user._id) === String(req.user._id)) throw new HttpError(400, 'Vous ne pouvez pas suspendre votre propre compte');
      user.disabledAt = req.body.disabled ? new Date() : null;
    }
    await user.save();
    res.json(user.toPublic());
  })
);

router.post(
  '/users/:id/password',
  wrap(async (req, res) => {
    const user = await M.User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'Compte introuvable');
    const password = String(req.body?.password || '');
    if (password.length < 8) throw new HttpError(400, 'Le mot de passe doit faire au moins 8 caractères');
    user.passwordHash = await bcrypt.hash(password, 10);
    await user.save();
    res.json({ ok: true });
  })
);

// Code parent oublié : il est retiré, le parent en choisira un nouveau.
router.delete(
  '/users/:id/pin',
  wrap(async (req, res) => {
    await M.User.updateOne({ _id: req.params.id }, { $unset: { pinHash: '' } });
    res.json({ ok: true });
  })
);

router.delete(
  '/users/:id',
  wrap(async (req, res) => {
    const user = await M.User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'Compte introuvable');
    if (String(user._id) === String(req.user._id)) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte');
    if (user.role === 'admin' && (await M.User.countDocuments({ role: 'admin' })) <= 1) throw new HttpError(400, 'Il faut garder au moins un administrateur');
    // Dernier parent de la famille : la famille entière part avec lui (comme depuis l'app).
    if (user.role === 'parent' && user.family && !(await M.User.exists({ family: user.family, role: 'parent', _id: { $ne: user._id } }))) {
      await eraseFamily(user.family);
      return res.json({ ok: true, familyErased: true });
    }
    await user.deleteOne();
    res.json({ ok: true });
  })
);

/* ---------------- Enfants ---------------- */

router.get(
  '/children',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.q) filter.$or = [{ firstName: rx(req.query.q) }, { pseudo: rx(req.query.q) }, { friendCode: rx(req.query.q) }];
    if (req.query.family) filter.family = req.query.family;
    const r = await paginate(M.Child, filter, { page: req.query.page, populate: { path: 'family', select: 'name plan' }, select: 'firstName pseudo grade birthDate birthYear avatar color stars starsTotal trophies friendCode lastSeenAt family createdAt' });
    res.json(r);
  })
);

router.get(
  '/children/:id',
  wrap(async (req, res) => {
    const child = await M.Child.findById(req.params.id).populate('family', 'name plan suspendedAt');
    if (!child) throw new HttpError(404, 'Enfant introuvable');
    const days = [...Array(7)].map((_, i) => dayKey(new Date(Date.now() - (6 - i) * 86400000)));
    const [missions, videos, reels, friends, usages, parents, tx] = await Promise.all([
      M.Mission.aggregate([{ $match: { child: child._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      M.Video.aggregate([{ $match: { child: child._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      M.Reel.aggregate([{ $match: { child: child._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      M.Friendship.countDocuments({ $or: [{ a: child._id }, { b: child._id }], status: 'accepted' }),
      M.Usage.find({ child: child._id, date: { $in: days } }).select('date seconds answers correct gameStars'),
      M.User.find({ family: child.family?._id }).select('name email role relation'),
      M.StarTx.find({ child: child._id }).sort({ createdAt: -1 }).limit(15),
    ]);
    const asMap = (list) => Object.fromEntries(list.map((x) => [x._id, x.n]));
    res.json({
      child,
      parents,
      missions: asMap(missions),
      videos: asMap(videos),
      reels: asMap(reels),
      friends,
      usage: days.map((d) => {
        const u = usages.find((x) => x.date === d);
        return { date: d, minutes: Math.round((u?.seconds || 0) / 60), answers: u?.answers || 0, correct: u?.correct || 0 };
      }),
      starHistory: tx,
    });
  })
);

router.patch(
  '/children/:id',
  wrap(async (req, res) => {
    const child = await M.Child.findById(req.params.id);
    if (!child) throw new HttpError(404, 'Enfant introuvable');
    for (const k of ['firstName', 'pseudo', 'grade']) if (req.body[k] !== undefined) child[k] = String(req.body[k]).trim() || child[k];
    if (req.body.stars !== undefined) {
      const stars = Math.max(0, Math.floor(Number(req.body.stars)) || 0);
      const diff = stars - (child.stars || 0);
      if (diff) {
        child.stars = stars;
        if (diff > 0) child.starsTotal = (child.starsTotal || 0) + diff;
        await M.StarTx.create({ child: child._id, family: child.family, user: req.user._id, amount: diff, reason: 'Ajustement par l’équipe Tiloo', kind: 'reward' });
      }
    }
    if (req.body.trophies !== undefined) child.trophies = Math.max(0, Math.floor(Number(req.body.trophies)) || 0);
    await child.save();
    res.json(child);
  })
);

router.delete(
  '/children/:id',
  wrap(async (req, res) => {
    const child = await M.Child.findById(req.params.id).select('_id');
    if (!child) throw new HttpError(404, 'Enfant introuvable');
    await eraseChildren([child._id]);
    res.json({ ok: true });
  })
);

/* ---------------- Modération ---------------- */

router.get(
  '/alerts',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.level) filter.level = req.query.level;
    const r = await paginate(M.Alert, filter, {
      page: req.query.page,
      populate: [{ path: 'child', select: 'firstName avatar color' }, { path: 'family', select: 'name' }, { path: 'message', select: 'text kind mediaUrl status' }, { path: 'otherChild', select: 'firstName' }],
    });
    res.json(r);
  })
);

router.post(
  '/alerts/:id/resolve',
  wrap(async (req, res) => {
    const alert = await M.Alert.findById(req.params.id);
    if (!alert) throw new HttpError(404, 'Alerte introuvable');
    alert.status = req.body?.reopen ? 'open' : 'resolved';
    alert.actions.push({ type: req.body?.reopen ? 'admin-reopen' : 'admin-resolve', by: req.user._id, at: new Date(), note: req.body?.note });
    await alert.save();
    realtime.toFamily(alert.family, 'alert', { id: alert._id });
    res.json(alert);
  })
);

router.get(
  '/videos',
  wrap(async (req, res) => {
    const filter = { source: 'child' };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.reported === '1') filter['reports.0'] = { $exists: true };
    const r = await paginate(M.Video, filter, { page: req.query.page, populate: [{ path: 'child', select: 'firstName avatar color' }, { path: 'family', select: 'name' }], select: '-captions -sentTo' });
    res.json(r);
  })
);

router.patch(
  '/videos/:id',
  wrap(async (req, res) => {
    const v = await M.Video.findById(req.params.id);
    if (!v) throw new HttpError(404, 'Vidéo introuvable');
    if (!['published', 'refused', 'blocked', 'removed', 'hidden', 'pending'].includes(req.body.status)) throw new HttpError(400, 'Statut inconnu');
    v.status = req.body.status;
    if (req.body.note !== undefined) v.reviewNote = req.body.note;
    v.reviewedBy = req.user._id;
    v.reviewedAt = new Date();
    if (v.status === 'published' && !v.publishedAt) v.publishedAt = new Date();
    await v.save();
    res.json(v);
  })
);

router.get(
  '/messages',
  wrap(async (req, res) => {
    const filter = req.query.filter === 'blocked' ? { status: 'blocked' } : req.query.filter === 'flagged' ? { 'flags.0': { $exists: true } } : { 'reported.at': { $ne: null } };
    const r = await paginate(M.Message, filter, { page: req.query.page, populate: [{ path: 'senderChild', select: 'firstName family' }, { path: 'senderUser', select: 'name' }, { path: 'conversation', select: 'kind title groupType' }], select: '-drawing' });
    res.json(r);
  })
);

router.patch(
  '/messages/:id',
  wrap(async (req, res) => {
    const msg = await M.Message.findById(req.params.id);
    if (!msg) throw new HttpError(404, 'Message introuvable');
    if (!['sent', 'blocked'].includes(req.body.status)) throw new HttpError(400, 'Statut inconnu');
    msg.status = req.body.status;
    if (req.body.status === 'sent' && req.body.clearReport) msg.reported = undefined;
    await msg.save();
    res.json(msg);
  })
);

router.get(
  '/posts',
  wrap(async (req, res) => {
    const filter = req.query.filter === 'hidden' ? { hidden: true } : req.query.filter === 'all' ? {} : { 'reports.0': { $exists: true } };
    const r = await paginate(M.Post, filter, { page: req.query.page, populate: [{ path: 'circle', select: 'name' }, { path: 'author', select: 'name email' }] });
    res.json(r);
  })
);

router.patch(
  '/posts/:id',
  wrap(async (req, res) => {
    const post = await M.Post.findById(req.params.id);
    if (!post) throw new HttpError(404, 'Publication introuvable');
    if (req.body.hidden !== undefined) post.hidden = !!req.body.hidden;
    if (req.body.clearReports) post.reports = [];
    await post.save();
    res.json(post);
  })
);

router.delete(
  '/posts/:id',
  wrap(async (req, res) => {
    await M.Post.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  })
);

/* ---------------- Conseils éducatifs ---------------- */

const ADVICE_FIELDS = ['title', 'category', 'kind', 'ageMin', 'ageMax', 'summary', 'body', 'author', 'profession', 'activity', 'minutes', 'tags', 'color', 'icon'];
const adviceFields = (b) => {
  const out = pick(b || {}, ADVICE_FIELDS);
  if (typeof out.body === 'string') out.body = out.body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  if (typeof out.tags === 'string') out.tags = out.tags.split(',').map((x) => x.trim()).filter(Boolean);
  return out;
};

router.get('/advice', wrap(async (_req, res) => res.json(await M.Advice.find().sort({ createdAt: -1 }))));
router.post(
  '/advice',
  wrap(async (req, res) => {
    const f = adviceFields(req.body);
    if (!f.title) throw new HttpError(400, 'Le titre est requis');
    res.status(201).json(await M.Advice.create(f));
  })
);
router.patch(
  '/advice/:id',
  wrap(async (req, res) => {
    const a = await M.Advice.findByIdAndUpdate(req.params.id, { $set: adviceFields(req.body) }, { new: true, runValidators: true });
    if (!a) throw new HttpError(404, 'Conseil introuvable');
    res.json(a);
  })
);
router.delete(
  '/advice/:id',
  wrap(async (req, res) => {
    await M.Advice.deleteOne({ _id: req.params.id });
    await M.User.updateMany({ savedAdvice: req.params.id }, { $pull: { savedAdvice: req.params.id } });
    res.json({ ok: true });
  })
);

/* ---------------- Administrateurs ---------------- */

router.get('/admins', wrap(async (_req, res) => res.json((await M.User.find({ role: 'admin' }).sort({ createdAt: 1 })).map((u) => ({ ...adminOut(u), disabledAt: u.disabledAt })))));

router.post(
  '/admins',
  wrap(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) throw new HttpError(400, 'Nom, e-mail et mot de passe sont requis');
    if (String(password).length < 10) throw new HttpError(400, 'Le mot de passe doit faire au moins 10 caractères');
    const mail = String(email).toLowerCase().trim();
    if (await M.User.exists({ email: mail })) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail');
    const u = await M.User.create({ name, email: mail, passwordHash: await bcrypt.hash(String(password), 10), role: 'admin', relation: 'Équipe Tiloo' });
    res.status(201).json(adminOut(u));
  })
);

module.exports = router;
