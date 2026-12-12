// Formules par défaut (modifiables ensuite dans le dashboard admin) et reprise des formules
// choisies avant l'ouverture des abonnements. Idempotent : une seule exécution (collection meta).
const M = require('../models');
const { BOOL_KEYS } = require('../services/access');

const KEY = 'v7-formules-abonnements';

const DEFAULT_PLANS = [
  {
    key: 'free', name: 'Gratuite', isFree: true, price: 0, interval: 'month', order: 0,
    description: 'Un enfant, l’essentiel de Tiloo et tout le contrôle parental.',
    features: ['customMissions'], limits: { maxChildren: 1, activeMissions: 3, reelSources: 3, dailyReels: 5 },
  },
  {
    key: 'family', name: 'Famille', price: 6.99, interval: 'month', order: 1, highlighted: true,
    description: 'Jusqu’à 4 enfants et toutes les fonctions de Tiloo.',
    features: BOOL_KEYS, limits: { maxChildren: 4, activeMissions: null, reelSources: null, dailyReels: null },
  },
  {
    key: 'family_year', name: 'Famille annuelle', price: 69.9, interval: 'year', order: 2, badge: '2 mois offerts',
    description: 'La formule Famille, payée à l’année.',
    features: BOOL_KEYS, limits: { maxChildren: 4, activeMissions: null, reelSources: null, dailyReels: null },
  },
];

async function ensurePlans() {
  if (await M.Meta.exists({ key: KEY })) return;
  if (!(await M.Plan.exists({}))) await M.Plan.insertMany(DEFAULT_PLANS);
  // Familles qui avaient choisi une formule payante dans l'app (sans paiement) : abonnement actif,
  // sans date de fin, à 0 € pour ne pas compter dans le chiffre d'affaires.
  const plans = await M.Plan.find({ key: { $in: ['family', 'family_year'] } });
  let n = 0;
  for (const plan of plans) {
    const families = await M.Family.find({ plan: plan.key }).select('_id');
    for (const f of families) {
      if (await M.Subscription.exists({ family: f._id })) continue;
      await M.Subscription.create({
        family: f._id, plan: plan._id, planKey: plan.key, planName: plan.name, price: 0, currency: plan.currency, interval: plan.interval,
        status: 'active', startedAt: new Date(), endsAt: null, method: 'reprise', note: 'Formule choisie dans l’app avant l’ouverture des abonnements',
      });
      n++;
    }
  }
  await M.Meta.create({ key: KEY, value: new Date() });
  console.log(`[migrate] ${KEY} appliquée (${n} abonnement(s) repris)`);
}

module.exports = { ensurePlans, DEFAULT_PLANS };
