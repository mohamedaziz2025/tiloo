const { Family } = require('../models');

// La prochaine récompense visée : celle épinglée par l'enfant, sinon la moins chère pas encore atteinte.
async function goalOf(child, family) {
  const fam = family || (await Family.findById(child.family).select('rewards'));
  const rewards = fam?.rewards || [];
  let r = child.goal && rewards.find((x) => String(x._id) === String(child.goal));
  if (!r) r = [...rewards].sort((a, b) => a.cost - b.cost).find((x) => x.cost > (child.stars || 0)) || null;
  if (!r) return null;
  const left = Math.max(0, r.cost - (child.stars || 0));
  return { id: r._id, title: r.title, cost: r.cost, icon: r.icon, color: r.color, left, pinned: !!child.goal && String(child.goal) === String(r._id), ratio: Math.min(1, (child.stars || 0) / r.cost) };
}

// « Une séance de ciné » → « ta séance de ciné ».
function possessive(title = '') {
  const t = title.trim();
  if (/^une /i.test(t)) return `ta ${t.slice(4)}`;
  if (/^un /i.test(t)) return `ton ${t.slice(3)}`;
  if (/^des /i.test(t)) return `tes ${t.slice(4)}`;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

// « plus que 20 pour ta séance de ciné »
function goalPhrase(goal) {
  if (!goal) return '';
  return goal.left > 0 ? `plus que ${goal.left} pour ${possessive(goal.title)}` : `${possessive(goal.title)} t’attend dans la boutique`;
}

module.exports = { goalOf, goalPhrase, possessive };
