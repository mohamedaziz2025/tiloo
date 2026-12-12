const { Alert, Child } = require('../models');
const realtime = require('./realtime');

// Crée une alerte pour la famille d'un enfant et la pousse en temps réel aux parents.
async function raise({ child, level, type, title, reason, conversation, message, otherChild, video }) {
  const c = child.family ? child : await Child.findById(child);
  if (!c) return null;
  const alert = await Alert.create({
    family: c.family, child: c._id, level, type, title, reason, conversation, message, otherChild, video,
  });
  realtime.toFamily(c.family, 'alert', { id: alert._id, level, title, child: c.firstName, type });
  realtime.toFamily(c.family, 'inbox', { reason: 'alert' });
  return alert;
}

const info = (child, type, title, extra = {}) => raise({ child, level: 'info', type, title, reason: title, ...extra });

module.exports = { raise, info };
