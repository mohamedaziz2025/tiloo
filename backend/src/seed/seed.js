// Données de départ : contenus Tiloo + famille de démonstration (Samir, Léa, Adam).
const bcrypt = require('bcryptjs');
const M = require('../models');
const { VIDEOS, ADVICE, CIRCLES, POSTS } = require('./content');
const { generateAll } = require('./media');
const { PRESETS } = require('../services/presets');
const { dayKey } = require('../utils');

const DEMO_EMAIL = 'demo@tiloo.app';
const DEMO_PASSWORD = 'tiloo123';
const DEMO_PIN = '1234';

const CHILD_VIDEOS = [
  { key: 'planete', file: 'demo-planete.mp4', title: 'Ma planète en pâte à modeler', author: 'Léa', color: '#8C7BF7', duration: 12 },
  { key: 'magie', file: 'demo-magie.mp4', title: 'Mon tour de magie', author: 'Inès', color: '#FFC933', duration: 10 },
  { key: 'crepes', file: 'demo-crepes.mp4', title: 'Mes crêpes', author: 'Noé', color: '#2FCB8B', duration: 10 },
  { key: 'foot', file: 'demo-foot.mp4', title: 'Mon plus beau but', author: 'Noah', color: '#1FB5C9', duration: 10 },
  { key: 'cartes', file: 'demo-cartes.mp4', title: 'Mon château de cartes', author: 'Sami', color: '#5B47D6', duration: 10 },
];

async function seedContent() {
  if ((await M.Video.countDocuments({ source: 'tiloo' })) === 0) {
    await M.Video.insertMany(
      VIDEOS.map((v) => ({
        source: 'tiloo', status: 'published', publishedAt: new Date(), title: v.title, theme: v.theme, ageMin: v.ageMin, ageMax: v.ageMax,
        url: `/static/tiloo/${v.slug}.mp4`, thumbColor: v.color, emoji: v.emoji, duration: 13, fact: v.fact, creator: 'Tiloo',
        captions: v.captions.map((text, i) => ({ t: 1.5 + i * (11.5 / v.captions.length), text })),
        action: v.action || { kind: 'none' },
      }))
    );
  }
  if ((await M.Advice.countDocuments()) === 0) await M.Advice.insertMany(ADVICE);
  if ((await M.Circle.countDocuments()) === 0) {
    const nextMonth = new Date(Date.now() + 12 * 86400000);
    await M.Circle.insertMany(
      CIRCLES.map((c, i) => ({
        ...c,
        nextExpertSession: i < 4 ? { date: new Date(nextMonth.getTime() + i * 7 * 86400000), expert: i % 2 ? 'Dr Claire Martin, pédiatre' : 'Sophie Lemoine, psychologue', topic: `Questions-réponses : ${c.name.toLowerCase()}` } : undefined,
      }))
    );
  }
}

const settingsFor = (age) => PRESETS[age >= 9 ? '9-12' : '6-9'];
const at = (h, m = 0, daysAgo = 0) => {
  const d = new Date(Date.now() - daysAgo * 86400000);
  d.setHours(h, m, 0, 0);
  return d;
};

async function makeFamily({ parent, email, children, team }) {
  const family = await M.Family.create({ name: `Famille de ${parent}`, team, plan: 'family' });
  const user = await M.User.create({
    name: parent, email, passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10), role: 'parent', relation: 'Parent', family: family._id,
    adultVerifiedAt: new Date(), consentAt: new Date(), charterAcceptedAt: new Date(), pinHash: await bcrypt.hash(DEMO_PIN, 10),
  });
  const kids = [];
  for (const c of children) {
    const age = new Date().getFullYear() - c.birthYear;
    kids.push(await M.Child.create({ family: family._id, settings: settingsFor(age), metTilooAt: new Date(), rulesAcceptedAt: new Date(), ...c }));
  }
  return { family, user, kids };
}

async function friends(a, b, daysAgo = 30) {
  const f = await M.Friendship.create({
    a: a._id, b: b._id, aFamily: a.family, bFamily: b.family, aApproval: 'accepted', bApproval: 'accepted', status: 'accepted',
    acceptedAt: new Date(Date.now() - daysAgo * 86400000), introSeenBy: [a._id, b._id],
  });
  const conv = await M.Conversation.create({ kind: 'direct', children: [a._id, b._id] });
  return { f, conv };
}

async function say(conv, sender, kind, payload, minutesAgo) {
  const createdAt = new Date(Date.now() - minutesAgo * 60000);
  const m = await M.Message.create({ conversation: conv._id, ...(sender.firstName ? { senderChild: sender._id } : { senderUser: sender._id }), kind, ...payload, createdAt, updatedAt: createdAt });
  conv.lastMessageAt = createdAt;
  conv.lastPreview = payload.text || (kind === 'sticker' ? '🙂 Sticker' : kind === 'voice' ? '🎤 Message vocal' : '🎨 Dessin');
  await conv.save();
  return m;
}

async function seedDemo() {
  if (await M.User.exists({ email: DEMO_EMAIL })) return;
  const y = new Date().getFullYear();

  // Famille principale.
  const main = await makeFamily({
    parent: 'Samir', email: DEMO_EMAIL, team: { name: 'Les Fusées', crest: 'rocket', color: '#FF7A45' },
    children: [
      { firstName: 'Léa', birthYear: y - 8, grade: 'CE2', color: '#FF7A45', friendCode: 'LEA8K2', stars: 240, starsTotal: 410, passions: ['espace', 'dessin', 'animaux'],
        avatar: { skin: '#C98B62', hair: 'long', hairColor: '#3B2416', scarf: '#4A90F5', glasses: false, outfit: '#FF7A45', bg: '#8C7BF7' },
        streak: { count: 4, best: 6, lastDay: dayKey(new Date(Date.now() - 86400000)) }, badges: ['serie-3', 'etoiles-100'], inventory: ['hat-party', 'decor-plant', 'decor-telescope'],
        equipped: { tilooHat: 'hat-party' }, house: [{ item: 'decor-plant', x: 0.2, y: 0.7 }, { item: 'decor-telescope', x: 0.75, y: 0.62 }] },
      { firstName: 'Adam', birthYear: y - 11, grade: 'CM2', color: '#1FB5C9', friendCode: 'ADM5Q9', stars: 180, starsTotal: 520, passions: ['foot', 'sciences', 'dinosaures'],
        avatar: { skin: '#8D5A3B', hair: 'short', hairColor: '#1B1B1B', scarf: '', glasses: true, outfit: '#2FCB8B', bg: '#1FB5C9' },
        streak: { count: 2, best: 9, lastDay: dayKey(new Date(Date.now() - 86400000)) }, badges: ['serie-7', 'etoiles-500'] },
    ],
  });
  const [lea, adam] = main.kids;
  main.family.rewards = [{ title: 'Sortie vélo', cost: 200, icon: 'bike' }, { title: 'Choisir le dessert', cost: 80, icon: 'cake' }, { title: 'Soirée film en famille', cost: 150, icon: 'film' }];
  await main.family.save();
  const samir = main.user;
  const relatives = await M.User.insertMany([
    { name: 'Mamie Fatima', relation: 'Mamie', role: 'relative', family: main.family._id, email: 'mamie@tiloo.app', passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10), color: '#8C7BF7' },
    { name: 'Papi Ali', relation: 'Papi', role: 'relative', family: main.family._id, email: 'papi@tiloo.app', passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10), color: '#2FCB8B' },
    { name: 'Yanis', relation: 'Tonton Yanis', role: 'relative', family: main.family._id, email: 'yanis@tiloo.app', passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10), color: '#FFC933' },
  ]);
  const [mamie] = relatives;
  const familyUsers = [samir._id, ...relatives.map((r) => r._id)];
  const leaFam = await M.Conversation.create({ kind: 'family', title: 'Ma famille', children: [lea._id], users: familyUsers });
  await M.Conversation.create({ kind: 'family', title: 'Ma famille', children: [adam._id], users: familyUsers });

  // Familles amies.
  const karima = await makeFamily({ parent: 'Karima B.', email: 'karima@tiloo.app', team: { name: 'Les Étoiles filantes', crest: 'star', color: '#FFC933' }, children: [{ firstName: 'Inès', birthYear: y - 8, grade: 'CE2', color: '#2FCB8B', friendCode: 'INE7T3', stars: 190, starsTotal: 300, avatar: { skin: '#8D5A3B', hair: 'curly', hairColor: '#1B1B1B', outfit: '#FFC933', bg: '#2FCB8B' } }] });
  const julien = await makeFamily({ parent: 'Julien R.', email: 'julien@tiloo.app', team: { name: 'Les Castors', crest: 'leaf', color: '#2FCB8B' }, children: [{ firstName: 'Noé', birthYear: y - 8, grade: 'CE2', color: '#FFC933', friendCode: 'NOE4H6', stars: 120, starsTotal: 260, avatar: { skin: '#F2C9A0', hair: 'short', hairColor: '#C97B2D', outfit: '#1FB5C9', bg: '#FFC933' } }] });
  const nadia = await makeFamily({ parent: 'Nadia S.', email: 'nadia@tiloo.app', team: { name: 'Les Explorateurs', crest: 'compass', color: '#1FB5C9' }, children: [{ firstName: 'Sami', birthYear: y - 9, grade: 'CM1', color: '#8C7BF7', friendCode: 'SAM9P4', stars: 90, starsTotal: 180, avatar: { skin: '#C98B62', hair: 'short', hairColor: '#3B2416', glasses: true, outfit: '#D92D3A', bg: '#8C7BF7' } }] });
  const thomas = await makeFamily({ parent: 'Thomas L.', email: 'thomas@tiloo.app', team: { name: 'Les Lions', crest: 'trophy', color: '#D92D3A' }, children: [{ firstName: 'Noah', birthYear: y - 11, grade: 'CM2', color: '#D92D3A', friendCode: 'NOA2X8', stars: 60, starsTotal: 140, avatar: { skin: '#F2C9A0', hair: 'short', hairColor: '#7A4B26', outfit: '#1E2240', bg: '#D92D3A' } }] });
  const sophie = await makeFamily({ parent: 'Sophie D.', email: 'sophie@tiloo.app', team: { name: 'Les Hiboux', crest: 'moon', color: '#5B47D6' }, children: [{ firstName: 'Maya', birthYear: y - 8, grade: 'CE2', color: '#1FB5C9', friendCode: 'MAY3R7', stars: 40, starsTotal: 60, avatar: { skin: '#5C3A21', hair: 'bun', hairColor: '#1B1B1B', outfit: '#FF7A45', bg: '#1FB5C9' } }] });
  const [ines] = karima.kids;
  const [noe] = julien.kids;
  const [sami] = nadia.kids;
  const [noah] = thomas.kids;
  const [maya] = sophie.kids;

  const leaInes = await friends(lea, ines, 70);
  await friends(lea, noe, 40);
  await friends(lea, sami, 20);
  const adamNoah = await friends(adam, noah, 3);
  await friends(adam, sami, 25);

  // Demande d'ami en attente : Maya veut être amie avec Léa.
  await M.Friendship.create({ a: maya._id, b: lea._id, aFamily: maya.family, bFamily: lea.family, aApproval: 'accepted', bApproval: 'pending', status: 'pending' });

  // Conversations.
  await say(leaInes.conv, ines, 'text', { text: 'Tu as vu la vidéo sur Saturne ?' }, 40);
  await say(leaInes.conv, lea, 'text', { text: 'Oui ! Les anneaux c’est de la glace' }, 38);
  await say(leaInes.conv, lea, 'sticker', { sticker: 'tiloo-wow' }, 37);
  await say(leaInes.conv, ines, 'challenge', { text: 'Défi : quiz des planètes' }, 30);
  await say(leaFam, mamie, 'text', { text: 'Bisous ma chérie, tu viens mercredi faire des crêpes ?' }, 120);
  await say(leaFam, lea, 'sticker', { sticker: 'tiloo-love' }, 110);

  await say(adamNoah.conv, noah, 'text', { text: 'Trop bien ton dessin' }, 20);
  await say(adamNoah.conv, adam, 'text', { text: 'Merci !' }, 19);
  const risky = await say(adamNoah.conv, noah, 'text', { text: 'tu habites où exactement ? je peux passer', flags: [{ type: 'address_request', level: 'urgent', match: 'tu habites ou' }, { type: 'meeting', level: 'urgent', match: 'je peux passer' }] }, 4);
  await M.Alert.create({
    family: main.family._id, child: adam._id, level: 'urgent', type: 'address_request', title: 'Demande d’adresse',
    reason: 'Demande d’adresse et proposition de rencontre', conversation: adamNoah.conv._id, message: risky._id, otherChild: noah._id,
    createdAt: new Date(Date.now() - 4 * 60000),
  });
  await M.Alert.create({ family: main.family._id, child: lea._id, level: 'info', type: 'friend', title: 'Nouvel ami pour Léa : Sami', reason: 'Nouvel ami', createdAt: new Date(Date.now() - 20 * 86400000) });
  await M.Alert.create({ family: main.family._id, child: adam._id, level: 'watch', type: 'night', title: 'Échange inhabituel la nuit', reason: 'Des messages ont été échangés vers 22 h.', status: 'resolved', conversation: adamNoah.conv._id, createdAt: new Date(Date.now() - 2 * 86400000) });

  // Vidéos d'enfants.
  const vid = (c, k) => CHILD_VIDEOS.find((x) => x.key === k);
  await M.Video.create({ source: 'child', child: lea._id, family: lea.family, title: vid(lea, 'planete').title, theme: 'espace', url: `/api/media/videos/${vid(lea, 'planete').file}`, duration: 28, thumbColor: '#8C7BF7', status: 'pending', audience: { kind: 'friends' }, analysis: { ok: true, flags: [], summary: 'Rien détecté', checkedAt: new Date() }, decor: { stickers: [{ emoji: '🪐', x: 0.75, y: 0.2 }], text: 'Ma planète !' }, createdAt: new Date(Date.now() - 6 * 60000) });
  await M.Video.create({ source: 'child', child: ines._id, family: ines.family, title: vid(ines, 'magie').title, theme: 'bricolage', url: `/api/media/videos/${vid(ines, 'magie').file}`, duration: 10, thumbColor: '#FFC933', status: 'published', publishedAt: new Date(Date.now() - 86400000), audience: { kind: 'friends' }, decor: { stickers: [{ emoji: '🎩', x: 0.2, y: 0.18 }, { emoji: '✨', x: 0.8, y: 0.3 }] } });
  await M.Video.create({ source: 'child', child: noe._id, family: noe.family, title: vid(noe, 'crepes').title, theme: 'cuisine', url: `/api/media/videos/${vid(noe, 'crepes').file}`, duration: 10, thumbColor: '#2FCB8B', status: 'published', publishedAt: new Date(Date.now() - 2 * 86400000), audience: { kind: 'friends' }, decor: { stickers: [{ emoji: '🥞', x: 0.8, y: 0.2 }] } });
  await M.Video.create({ source: 'child', child: noah._id, family: noah.family, title: vid(noah, 'foot').title, theme: 'sport', url: `/api/media/videos/${vid(noah, 'foot').file}`, duration: 10, thumbColor: '#1FB5C9', status: 'published', publishedAt: new Date(Date.now() - 3 * 86400000), audience: { kind: 'friends' } });

  // Missions.
  await M.Mission.create({ family: main.family._id, child: lea._id, template: 'chambre', title: 'Ranger ta chambre', dueAt: at(18), stars: 30, createdBy: samir._id });
  await M.Mission.create({ family: main.family._id, child: lea._id, template: 'table', title: 'Mettre la table', dueAt: at(19, 30), stars: 15, status: 'submitted', proof: 'done', submittedAt: new Date(Date.now() - 15 * 60000), createdBy: samir._id });
  await M.Mission.create({ family: main.family._id, child: lea._id, template: 'lecture', title: 'Lire 15 minutes', stars: 20, status: 'done', confirmedAt: new Date(Date.now() - 86400000), encouragement: 'Bravo pour ta lecture !', createdBy: samir._id });
  await M.Mission.create({ family: main.family._id, child: adam._id, template: 'devoirs', title: 'Faire tes devoirs', dueAt: at(18, 30), stars: 20, recurrence: 'schoolDays', createdBy: samir._id });

  await M.Note.create({ family: main.family._id, child: lea._id, from: samir._id, text: 'Bravo pour ta lecture d’hier, je suis super fier de toi !' });

  // Défis reçus.
  await M.Challenge.create({ kind: 'quiz', title: 'Compte les étoiles', instruction: 'Réponds à 5 questions. Celui qui en trouve le plus gagne !', game: 'calcul', seed: 4242, from: { child: ines._id }, reward: { kind: 'stars', stars: 20 }, participants: [{ child: lea._id }, { child: ines._id, status: 'done', score: 4, total: 5, doneAt: new Date() }] });
  await M.Challenge.create({ kind: 'drawing', title: 'Dessine un chat volant', instruction: 'Dessine un chat qui vole et envoie ton dessin.', from: { child: noe._id }, reward: { kind: 'stars', stars: 15 }, participants: [{ child: lea._id }, { child: noe._id }] });
  await M.Challenge.create({ kind: 'audio', title: 'Devine le son de la mer', instruction: 'Écoute : « Chhhh… chhhh… » Où es-tu ?', audio: { riddle: 'Chhhh… chhhh… Les vagues arrivent. Où es-tu ?', answer: 'À la mer', options: ['À la montagne', 'À la mer', 'En ville'] }, from: { user: mamie._id }, reward: { kind: 'stars', stars: 10 }, participants: [{ child: lea._id }, { user: mamie._id, status: 'done', answer: 'À la mer', doneAt: new Date() }] });

  // Une semaine d'activité pour le tableau de bord.
  const learnedPool = ['Les anneaux de Saturne sont faits de glace et de petits cailloux.', 'Le guépard peut courir à 100 km/h.', 'La Lune paraît changer de forme parce que le Soleil n’en éclaire qu’une partie.', 'Une graine a besoin d’eau et de lumière pour pousser.', 'Tu as battu ton record au calcul'];
  const tilooVideos = await M.Video.find({ source: 'tiloo' }).limit(8);
  for (const [child, base] of [[lea, 38], [adam, 50]]) {
    for (let d = 6; d >= 1; d--) {
      const secs = (base + ((d * 7) % 15) - 5) * 60;
      await M.Usage.create({
        child: child._id, date: dayKey(new Date(Date.now() - d * 86400000)), seconds: secs,
        byActivity: { videos: secs * 0.4, games: secs * 0.35, chat: secs * 0.15, create: secs * 0.1 },
        videos: tilooVideos.slice(0, 5 + (d % 3)).map((v) => v._id), games: 2 + (d % 3), messages: 3 + d,
        learned: learnedPool.slice(0, 2 + (d % 3)), themes: child === lea ? { espace: 4, maths: 2, animaux: 1 } : { sciences: 3, sport: 2, histoire: 1 },
      });
    }
    await M.Usage.create({
      child: child._id, date: dayKey(), seconds: child === lea ? 42 * 60 : 25 * 60, byActivity: { videos: 900, games: 1000, chat: 300, create: 320 },
      videos: tilooVideos.slice(0, child === lea ? 8 : 4).map((v) => v._id), games: 3, messages: 4,
      learned: child === lea ? learnedPool.slice(0, 2) : [learnedPool[1]], themes: child === lea ? { espace: 5, maths: 3 } : { sciences: 3 },
    });
    for (const [game, subject, score] of [['calcul', 'maths', 8], ['memoire', 'memoire', 6], ['orthographe', 'francais', 7], ['culture', 'culture', 9], ['geo', 'geographie', 5]]) {
      await M.GameResult.create({ child: child._id, game, subject, level: 3, score, total: 10, stars: Math.round(score / 2), durationSec: 150, createdAt: new Date(Date.now() - Math.random() * 6 * 86400000) });
    }
    await M.StarTx.create({ child: child._id, family: child.family, amount: child === lea ? 85 : 60, kind: 'learn', reason: 'Semaine' });
  }
  for (const k of [ines, noe, sami, noah]) await M.StarTx.create({ child: k._id, family: k.family, amount: 30 + Math.round(Math.random() * 90), kind: 'game', reason: 'Semaine' });

  // Un peu de vie dans les cercles.
  const circles = await M.Circle.find();
  const byKey = Object.fromEntries(circles.map((c) => [c.key, c]));
  for (const p of POSTS) {
    await M.Post.create({
      circle: byKey[p.circle]._id, author: karima.user._id, pseudonym: p.pseudonym, kind: p.kind, title: p.title, text: p.text,
      poll: (p.poll || []).map((label, i) => ({ label, votes: i === 1 ? [karima.user._id, julien.user._id, nadia.user._id] : i === 0 ? [thomas.user._id] : [] })),
      answers: (p.answers || []).map((a) => ({ author: julien.user._id, pseudonym: a.pseudonym, text: a.text, expert: a.expert })),
    });
  }
  await M.Circle.updateMany({ key: { $in: ['ecrans', 'age-6-9', 'age-9-12'] } }, { $addToSet: { members: { $each: [samir._id, karima.user._id, julien.user._id] } } });
  samir.communityCharterAt = new Date();
  await samir.save();
  console.log(`[seed] famille de démonstration créée : ${DEMO_EMAIL} / ${DEMO_PASSWORD} (code parent ${DEMO_PIN})`);
}

async function seed({ onlyIfEmpty = true } = {}) {
  await seedContent();
  if (!onlyIfEmpty || !(await M.User.exists({ email: DEMO_EMAIL }))) await seedDemo();
  // Les médias sont générés en arrière-plan pour ne pas retarder le démarrage.
  generateAll(VIDEOS, CHILD_VIDEOS).catch((e) => console.error('[media]', e));
}

module.exports = { seed, DEMO_EMAIL, DEMO_PASSWORD, DEMO_PIN, CHILD_VIDEOS };

if (require.main === module) {
  require('../db').connect().then(() => seed({ onlyIfEmpty: false })).then(() => setTimeout(() => process.exit(0), 60000));
}
