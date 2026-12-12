const { Challenge } = require('../models');
const { removeMedia } = require('./upload');

// Preuves de défi : supprimées 30 jours après validation. (Les positions sont effacées par MongoDB après 24 h.)
async function purgeProofs() {
  const limit = new Date(Date.now() - 30 * 86400000);
  const list = await Challenge.find({ participants: { $elemMatch: { proofUrl: { $exists: true, $ne: null }, reviewedAt: { $lt: limit } } } });
  let n = 0;
  for (const ch of list) {
    for (const p of ch.participants) {
      if (p.proofUrl && p.reviewedAt && p.reviewedAt < limit) {
        removeMedia(p.proofUrl);
        p.proofUrl = undefined;
        n++;
      }
    }
    await ch.save();
  }
  if (n) console.log(`[cleanup] ${n} preuve(s) supprimée(s)`);
}

function start() {
  const run = () => purgeProofs().catch((e) => console.error('[cleanup]', e.message));
  run();
  setInterval(run, 6 * 3600 * 1000).unref();
  // Quiz entre amis : après 48 h, le meilleur score prend les trophées même si tout le monde n'a pas joué.
  const settle = () => require('../routes/play').settleExpired().catch((e) => console.error('[cleanup] défis', e.message));
  setTimeout(settle, 20000).unref();
  setInterval(settle, 3600 * 1000).unref();
  // Abonnements arrivés à échéance : retour à la formule gratuite.
  const expire = () => require('./access').expireSubscriptions().catch((e) => console.error('[cleanup] abonnements', e.message));
  setTimeout(expire, 10000).unref();
  setInterval(expire, 15 * 60 * 1000).unref();
}

module.exports = { start, purgeProofs };
