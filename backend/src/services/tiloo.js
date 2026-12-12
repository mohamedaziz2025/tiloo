// Conversation avec Tiloo, épinglée en haut : défis, devinettes, encouragements et messages relayés.
const { Conversation, Message, Challenge, Mission } = require('../models');
const { dayKey } = require('../utils');
const { normalize } = require('./moderation');
const { RIDDLES } = require('./questions');
const realtime = require('./realtime');

async function conversationOf(childId) {
  let conv = await Conversation.findOne({ kind: 'tiloo', children: childId });
  if (!conv) {
    conv = await Conversation.create({ kind: 'tiloo', title: 'Tiloo', children: [childId], users: [] });
    await say(conv, 'Salut ! Ici, je t’envoie mes défis, mes devinettes et mes encouragements. Tu peux me répondre quand tu veux.');
  }
  return conv;
}

async function say(conv, text, extra = {}) {
  const msg = await Message.create({ conversation: conv._id, kind: extra.kind || 'text', text, fromTiloo: true, ...extra });
  conv.lastMessageAt = new Date();
  conv.lastPreview = extra.kind === 'challenge' ? `🏆 ${text.replace(/^Défi : /, '')}` : extra.kind === 'voice' ? '🎤 Message vocal' : text.slice(0, 80);
  await conv.save();
  for (const k of conv.children) realtime.toChild(k, 'message', { conversation: conv._id });
  return msg;
}

async function sayTo(childId, text, extra) {
  const conv = await conversationOf(childId);
  return say(conv, text, extra);
}

// Une devinette sonore par jour (15 trophées), annoncée avec un mot d'encouragement.
async function dailyRiddle(child) {
  const conv = await conversationOf(child._id);
  const date = dayKey();
  if (await Challenge.exists({ fromTiloo: true, conversation: conv._id, date })) return conv;
  const yesterday = new Date(`${dayKey(new Date(Date.now() - 86400000))}T00:00:00`);
  const mission = await Mission.findOne({ child: child._id, status: 'done', confirmedAt: { $gte: yesterday } });
  await say(conv, mission ? 'Bravo pour ta mission d’hier ! J’ai un défi pour toi.' : 'Coucou ! J’ai une nouvelle devinette sonore pour toi.');
  const n = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000);
  const r = RIDDLES[n % RIDDLES.length];
  const ch = await Challenge.create({
    kind: 'riddle', title: 'Devinette sonore', fromTiloo: true, conversation: conv._id, date, trophies: 15, participants: [{ child: child._id }],
    audio: { riddle: 'Écoute bien ce son. Qui fait ce bruit ?', answer: r.answer, options: r.options, hint: r.hint, soundUrl: `/static/music/riddle-${r.key}.m4a` },
    reward: { kind: 'stars', stars: 0 }, seed: n,
  });
  const msg = await say(conv, 'Défi : Devinette sonore', { kind: 'challenge', ref: ch._id });
  ch.message = msg._id;
  await ch.save();
  return conv;
}

const ENCOURAGEMENTS = [
  'Je t’écoute ! Et si tu jetais un œil à tes missions du jour ?',
  'Super ! Tu veux un défi ? Dans une conversation avec tes amis, appuie sur le trophée.',
  'Merci pour ton message ! Le jeu du jour t’attend dans Jeux.',
  'Trop bien ! Continue comme ça.',
];

// Réponse de Tiloo quand l'enfant lui écrit : vérifie la devinette du jour, sinon encourage.
async function reply(child, conv, text) {
  const open = await Challenge.findOne({ fromTiloo: true, conversation: conv._id, participants: { $elemMatch: { child: child._id, status: 'received' } } }).sort({ createdAt: -1 });
  if (open?.audio?.answer) {
    const guess = normalize(text);
    const answer = normalize(open.audio.answer).replace(/^(un|une|le|la|l') ?/, '');
    if (guess.includes(answer)) {
      const p = open.participants.find((x) => String(x.child) === String(child._id));
      p.status = 'done';
      p.answer = open.audio.answer;
      p.doneAt = new Date();
      await open.save();
      await require('../routes/play').grantReward(open, p);
      return say(conv, `Oui, c’est ${open.audio.answer.toLowerCase()} ! +${open.trophies} trophées 🏆`);
    }
    return say(conv, `Indice : ${open.audio.hint.charAt(0).toLowerCase()}${open.audio.hint.slice(1)}`);
  }
  return say(conv, ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]);
}

module.exports = { conversationOf, say, sayTo, dailyRiddle, reply };
