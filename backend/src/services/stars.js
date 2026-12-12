const { Child, StarTx } = require('../models');
const { dayKey } = require('../utils');
const realtime = require('./realtime');

// Les étoiles se gagnent en apprenant, en jouant et en réussissant des missions — jamais au temps passé.
// quiet : l'écran affiche déjà le gain (question, mission), pas besoin d'un second bandeau.
async function award(childId, amount, kind, reason, opts = {}) {
  if (!amount) return null;
  const child = await Child.findById(childId);
  if (!child) return null;
  child.stars = Math.max(0, (child.stars || 0) + amount);
  if (amount > 0) child.starsTotal = (child.starsTotal || 0) + amount;
  if (amount > 0 && ['learn', 'game', 'challenge', 'mission', 'daily', 'effort'].includes(kind)) touchStreak(child);
  await child.save();
  await StarTx.create({ child: child._id, family: child.family, amount, kind, reason });
  realtime.toChild(child._id, 'stars', { amount, total: child.stars, reason, quiet: !!opts.quiet });
  return child;
}

// Série de jours d'apprentissage : sans punition si elle s'arrête.
function touchStreak(child) {
  const today = dayKey();
  if (child.streak?.lastDay === today) return;
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  const count = child.streak?.lastDay === yesterday ? (child.streak.count || 0) + 1 : 1;
  child.streak = { count, best: Math.max(count, child.streak?.best || 0), lastDay: today };
  const badges = new Set(child.badges || []);
  if (count >= 3) badges.add('serie-3');
  if (count >= 7) badges.add('serie-7');
  if ((child.starsTotal || 0) >= 100) badges.add('etoiles-100');
  if ((child.starsTotal || 0) >= 500) badges.add('etoiles-500');
  child.badges = [...badges];
}

module.exports = { award };

// Trophées des défis : séparés des étoiles, ils ne servent qu'au classement entre amis.
async function awardTrophies(childId, amount, reason, challenge) {
  const { TrophyTx } = require('../models');
  if (!amount) return null;
  const child = await Child.findById(childId);
  if (!child) return null;
  child.trophies = (child.trophies || 0) + amount;
  const badges = new Set(child.badges || []);
  if (child.trophies >= 100) badges.add('trophees-100');
  if (child.trophies >= 500) badges.add('trophees-500');
  child.badges = [...badges];
  await child.save();
  await TrophyTx.create({ child: child._id, amount, reason, challenge });
  realtime.toChild(child._id, 'trophies', { amount, total: child.trophies, reason });
  return child;
}

module.exports.awardTrophies = awardTrophies;
