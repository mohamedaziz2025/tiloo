const { Plan, Subscription, Family, Child, Mission, Source } = require('../models');
const { HttpError } = require('../utils');
const realtime = require('./realtime');

// Fonctions que l'admin peut réserver à certaines formules. Chacune est vérifiée côté API ;
// le contrôle parental et la sécurité ne figurent pas ici : ils restent gratuits.
const FEATURES = [
  { key: 'maxChildren', kind: 'limit', group: 'Famille', label: 'Profils enfants', unit: 'enfant(s)' },
  { key: 'lessonMissions', kind: 'bool', group: 'Missions', label: 'Missions Leçon', description: 'Leçon en photo, PDF ou lien, avec le quiz créé par Tiloo.' },
  { key: 'customMissions', kind: 'bool', group: 'Missions', label: 'Missions sur mesure', description: 'Titre libre et étapes écrites par le parent.' },
  { key: 'activeMissions', kind: 'limit', group: 'Missions', label: 'Missions en cours par enfant', unit: 'mission(s)' },
  { key: 'reelSources', kind: 'limit', group: 'Reels', label: 'Sources de reels par enfant', unit: 'source(s)' },
  { key: 'dailyReels', kind: 'limit', group: 'Reels', label: 'Reels par jour au maximum', unit: 'reel(s)', description: 'Plafonne le quota réglé par le parent.' },
  { key: 'allSubjects', kind: 'bool', group: 'Jeux', label: 'Toutes les matières des jeux scolaires', description: 'Sans elle : maths, français et le jeu du jour.' },
  { key: 'challenges', kind: 'bool', group: 'Messages', label: 'Défis dans les conversations' },
  { key: 'friendGroups', kind: 'bool', group: 'Messages', label: 'Groupes d’amis' },
  { key: 'videoCreation', kind: 'bool', group: 'Création', label: 'Vidéos créées par l’enfant' },
  { key: 'community', kind: 'bool', group: 'Parents', label: 'Cercles de parents et conseils d’experts' },
  { key: 'location', kind: 'bool', group: 'Parents', label: 'Localisation et zones' },
];
const FEATURE = Object.fromEntries(FEATURES.map((f) => [f.key, f]));
const BOOL_KEYS = FEATURES.filter((f) => f.kind === 'bool').map((f) => f.key);
const LIMIT_KEYS = FEATURES.filter((f) => f.kind === 'limit').map((f) => f.key);
// Matières ouvertes à tous dans les jeux scolaires.
const FREE_SUBJECTS = ['maths', 'francais'];

// Si aucune formule gratuite n'existe en base.
const FALLBACK_FREE = { key: 'free', name: 'Gratuite', price: 0, currency: 'EUR', interval: 'month', isFree: true, features: ['customMissions'], limits: { maxChildren: 1, activeMissions: 3, reelSources: 3, dailyReels: 5 } };

const INTERVAL_LABEL = { month: 'mois', year: 'an', once: 'à vie' };

function priceLabel(plan) {
  if (!plan || plan.isFree || !plan.price) return 'Gratuit';
  const amount = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: plan.currency || 'EUR' }).format(plan.price);
  return plan.interval === 'once' ? `${amount} une fois` : `${amount} / ${INTERVAL_LABEL[plan.interval] || 'mois'}`;
}

// Limite d'une formule : null ou absente = illimitée.
function limitOf(plan, key) {
  const v = plan?.limits?.[key];
  return v === null || v === undefined || v === '' ? null : Number(v);
}

function normalizePlan(p) {
  const features = {};
  for (const k of BOOL_KEYS) features[k] = (p.features || []).includes(k);
  const limits = {};
  for (const k of LIMIT_KEYS) limits[k] = limitOf(p, k);
  return { features, limits };
}

const isCurrent = (now = new Date()) => ({ status: 'active', $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gt: now } }] });

async function freePlan() {
  return (await Plan.findOne({ isFree: true }).sort({ order: 1 })) || FALLBACK_FREE;
}

async function currentSubscription(familyId) {
  if (!familyId) return null;
  return Subscription.findOne({ family: familyId, ...isCurrent() }).sort({ startedAt: -1 }).populate('plan');
}

// Droits effectifs d'une famille : formule de l'abonnement actif, sinon la formule gratuite.
async function accessOf(familyId) {
  const sub = await currentSubscription(familyId);
  const plan = sub?.plan || (await freePlan());
  return { plan, sub, ...normalizePlan(plan) };
}

const publicPlan = (p) => p && ({
  id: p._id, key: p.key, name: p.name, description: p.description, badge: p.badge, price: p.price, currency: p.currency, interval: p.interval,
  priceLabel: priceLabel(p), isFree: !!p.isFree, highlighted: !!p.highlighted, ...normalizePlan(p),
});

// Résumé envoyé aux apps (profil du parent, écran Abonnement).
async function accessSummary(familyId) {
  if (!familyId) return null;
  const a = await accessOf(familyId);
  const pending = await Subscription.findOne({ family: familyId, status: 'pending' }).sort({ createdAt: -1 });
  return {
    plan: publicPlan(a.plan),
    usage: await usageOf(familyId),
    status: a.sub ? 'active' : 'free',
    startedAt: a.sub?.startedAt || null,
    endsAt: a.sub?.endsAt || null,
    features: a.features,
    limits: a.limits,
    pending: pending ? { id: pending._id, planKey: pending.planKey, planName: pending.planName, requestedAt: pending.createdAt } : null,
  };
}

// Formules qui incluent une fonction (pour le message « fait partie de la formule … »).
// Pour une limite : formules qui vont au-delà de `above`.
async function plansWith(key, above = 0) {
  const plans = await Plan.find({ active: true, isFree: { $ne: true } }).sort({ order: 1 });
  const f = FEATURE[key];
  return plans
    .filter((p) => (f.kind === 'bool' ? (p.features || []).includes(key) : limitOf(p, key) === null || limitOf(p, key) > above))
    .map((p) => p.name);
}

function premiumError(req, key, text) {
  const childMsg = 'Cette fonction n’est pas encore ouverte pour toi. Demande à tes parents !';
  return new HttpError(402, req.child ? childMsg : text, { code: 'premium', feature: key });
}

async function assertFeature(req, key) {
  const a = await accessOf(req.familyId);
  if (a.features[key]) return a;
  const names = await plansWith(key);
  const label = FEATURE[key]?.label || 'Cette fonction';
  const where = names.length ? `fait partie de la formule ${names.join(' ou ')}` : 'n’est pas incluse dans votre formule';
  throw premiumError(req, key, `« ${label} » ${where}. Pour en profiter, choisissez une formule dans Réglages › Compte et données.`);
}

// Middleware : refuse l'accès si la formule de la famille n'inclut pas la fonction.
const requireFeature = (key) => (req, _res, next) => assertFeature(req, key).then(() => next(), next);

// Vérifie une limite chiffrée avant d'ajouter un élément (count = éléments déjà présents).
async function assertLimit(req, key, count) {
  const a = await accessOf(req.familyId);
  const max = a.limits[key];
  if (max === null || count < max) return a;
  const f = FEATURE[key];
  const names = (await plansWith(key, max)).filter((n) => n !== a.plan.name);
  const more = names.length ? ` Passez à la formule ${names.join(' ou ')} pour aller plus loin.` : '';
  throw premiumError(req, key, `Votre formule ${a.plan.name} permet ${max} ${f.unit} au maximum (${f.label.toLowerCase()}).${more}`);
}

// Quota de reels du jour : celui du parent, plafonné par la formule.
async function reelQuota(child) {
  const own = child.settings?.videoQuota || 15;
  const { limits } = await accessOf(child.family);
  return limits.dailyReels === null ? own : Math.min(own, limits.dailyReels);
}

// Active une formule pour une famille : les autres abonnements actifs sont clos.
async function activate(sub, { endsAt, method, note, by } = {}) {
  const plan = sub.plan?._id ? sub.plan : await Plan.findById(sub.plan);
  if (!plan) throw new HttpError(400, 'Formule introuvable');
  const now = new Date();
  await Subscription.updateMany({ family: sub.family, status: 'active', _id: { $ne: sub._id } }, { $set: { status: 'canceled', canceledAt: now } });
  sub.status = 'active';
  sub.planKey = plan.key;
  sub.planName = plan.name;
  if (sub.price === undefined || sub.price === null) sub.price = plan.price;
  sub.currency = sub.currency || plan.currency;
  sub.interval = sub.interval || plan.interval;
  sub.startedAt = now;
  sub.endsAt = endsAt === undefined ? defaultEnd(plan, now) : endsAt;
  if (method !== undefined) sub.method = method;
  if (note !== undefined) sub.note = note;
  sub.handledBy = by;
  sub.handledAt = now;
  await sub.save();
  await Family.updateOne({ _id: sub.family }, { $set: { plan: plan.key } });
  return sub;
}

function defaultEnd(plan, from = new Date()) {
  if (plan.isFree || plan.interval === 'once') return null;
  const d = new Date(from);
  if (plan.interval === 'year') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

// Recalcule la clé de formule affichée sur la famille (après une fin ou une annulation).
async function syncFamilyPlan(familyId) {
  const a = await accessOf(familyId);
  await Family.updateOne({ _id: familyId }, { $set: { plan: a.plan.key } });
}

// Abonnements arrivés à échéance : passés en « expiré ».
async function expireSubscriptions() {
  const due = await Subscription.find({ status: 'active', endsAt: { $ne: null, $lte: new Date() } }).select('family');
  if (!due.length) return 0;
  await Subscription.updateMany({ _id: { $in: due.map((s) => s._id) } }, { $set: { status: 'expired' } });
  for (const fam of new Set(due.map((s) => String(s.family)))) {
    await syncFamilyPlan(fam);
    await notifyFamily(fam, 'expired');
  }
  console.log(`[abonnements] ${due.length} abonnement(s) arrivé(s) à échéance`);
  return due.length;
}

// Usage actuel d'une famille au regard des limites (affiché dans le dashboard).
async function usageOf(familyId) {
  const children = await Child.find({ family: familyId }).select('_id');
  const ids = children.map((c) => c._id);
  const [missions, sources] = await Promise.all([
    Mission.aggregate([{ $match: { child: { $in: ids }, status: { $in: ['todo', 'submitted'] } } }, { $group: { _id: '$child', n: { $sum: 1 } } }]),
    Source.aggregate([{ $match: { child: { $in: ids } } }, { $group: { _id: '$child', n: { $sum: 1 } } }]),
  ]);
  const max = (list) => list.reduce((a, x) => Math.max(a, x.n), 0);
  const of = (list, id) => list.find((x) => String(x._id) === String(id))?.n || 0;
  const byChild = Object.fromEntries(ids.map((id) => [String(id), { activeMissions: of(missions, id), reelSources: of(sources, id) }]));
  return { maxChildren: ids.length, activeMissions: max(missions), reelSources: max(sources), byChild };
}

// Prévient la famille d'un changement de formule : les parents (événement « subscription »)
// et chaque enfant (« settings », qui recharge son profil et ce qui lui est ouvert).
async function notifyFamily(familyId, status) {
  realtime.toFamily(familyId, 'subscription', { status });
  const kids = await Child.find({ family: familyId }).select('_id');
  for (const k of kids) realtime.toChild(k._id, 'settings', {});
}

module.exports = {
  FEATURES, FEATURE, BOOL_KEYS, LIMIT_KEYS, FREE_SUBJECTS, FALLBACK_FREE,
  priceLabel, publicPlan, normalizePlan, accessOf, accessSummary, currentSubscription, freePlan,
  requireFeature, assertFeature, assertLimit, reelQuota, activate, defaultEnd, syncFamilyPlan, expireSubscriptions, usageOf, isCurrent, notifyFamily,
};
