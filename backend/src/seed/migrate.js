// Migrations idempotentes (une seule exécution par clé, mémorisée dans la collection meta).
const M = require('../models');
const { computeViewers } = require('../routes/videos');
const { DEMO_EMAIL } = require('./seed');

const DEFAULT_STARS = { quiz: 20, timed: 15, game: 20, drawing: 15, sport: 10, creative: 15, irl: 15, audio: 10 };

async function once(key, fn) {
  if (await M.Meta.exists({ key })) return;
  await fn();
  await M.Meta.create({ key, value: new Date() });
  console.log(`[migrate] ${key} appliquée`);
}

// Cahier des charges v2 : preuves et récompenses des défis, boutique de Tiloo,
// double validation des vidéos d'amis, localisation.
async function v2() {
  // Défis existants : récompense en étoiles, pas de preuve.
  const challenges = await M.Challenge.find({ $or: [{ 'reward.kind': { $exists: false } }, { proof: { $exists: false } }] });
  for (const ch of challenges) {
    ch.proof = ch.proof || 'none';
    ch.reward = { kind: 'stars', stars: ch.daily ? 15 : DEFAULT_STARS[ch.kind] || ch.stars || 10 };
    await ch.save();
  }

  const samir = await M.User.findOne({ email: DEMO_EMAIL });
  let lea = null;
  let adam = null;
  if (samir) {
    samir.relation = 'Papa';
    await samir.save();
    const family = await M.Family.findById(samir.family);
    // La boutique de Tiloo : catalogue composé en coulisse par le parent.
    family.rewards = [
      { title: 'Un Kinder', cost: 50, icon: 'gift' },
      { title: 'Choisir le dessert', cost: 80, icon: 'utensils' },
      { title: 'Une sortie vélo', cost: 200, icon: 'bike' },
      { title: 'Soirée film en famille', cost: 300, icon: 'film' },
    ];
    await family.save();
    lea = await M.Child.findOne({ family: family._id, firstName: 'Léa' });
    adam = await M.Child.findOne({ family: family._id, firstName: 'Adam' });
    const byName = async (n) => M.Child.findOne({ firstName: n, family: { $ne: family._id } });
    const [ines, noe, sami] = await Promise.all([byName('Inès'), byName('Noé'), byName('Sami')]);

    if (lea) {
      // Validation automatique pour la meilleure amie ; les autres restent soumis à validation.
      if (ines) lea.autoApproveFriends = [ines._id];
      if (ines) lea.friendLabels.set(String(ines._id), 'Meilleure amie');
      if (noe) lea.friendLabels.set(String(noe._id), 'Ami de classe');
      if (sami) lea.friendLabels.set(String(sami._id), 'Club de foot');
      // Localisation : Léa a son propre téléphone, le parent l'a activée.
      lea.settings.location = { enabled: true, ownDevice: true };
      lea.markModified('settings');
      lea.zones = [
        { name: 'Maison', icon: 'home', lat: 48.8462, lng: 2.3371, radius: 120, alerts: true },
        { name: 'École', icon: 'school', lat: 48.8489, lng: 2.3425, radius: 120, alerts: true },
      ];
      lea.currentZone = 'École';
      await lea.save();
      await M.Location.create({ child: lea._id, lat: 48.84895, lng: 2.34246, accuracy: 20, at: new Date(Date.now() - 2 * 60000) });
    }

    // Vidéo de Sami (à valider chez Léa et Adam).
    if (sami && !(await M.Video.exists({ child: sami._id }))) {
      await M.Video.create({
        source: 'child', child: sami._id, family: sami.family, title: 'Mon château de cartes', theme: 'bricolage', url: '/api/media/videos/demo-cartes.mp4',
        duration: 10, thumbColor: '#5B47D6', status: 'published', publishedAt: new Date(Date.now() - 3600000), audience: { kind: 'friends' }, decor: { stickers: [{ emoji: '🃏', x: 0.75, y: 0.2 }] },
      });
    }

    // Défis lancés par Papa, avec preuve et récompense réelle.
    if (lea && !(await M.Challenge.exists({ 'from.user': samir._id, title: 'La plus haute tour en Lego' }))) {
      await M.Challenge.create({
        kind: 'creative', title: 'La plus haute tour en Lego', instruction: 'Construis la tour la plus haute possible avec tes Lego, puis prends-la en photo.',
        from: { user: samir._id }, proof: 'photo', reward: { kind: 'real', label: 'Un Kinder', stars: 0 }, dueLabel: 'avant ce soir',
        participants: [{ child: lea._id, status: 'submitted', proofUrl: '/api/media/challenges/demo-lego.jpg', proofKind: 'photo', analysis: { ok: true, summary: 'Rien détecté' }, submittedAt: new Date(Date.now() - 3 * 60000) }],
      });
      await M.Challenge.create({
        kind: 'creative', title: 'Construis une cabane en coussins', instruction: 'Construis une cabane avec les coussins du salon et prends-la en photo.',
        from: { user: samir._id }, proof: 'photo', reward: { kind: 'real', label: 'Choisir le dessert', stars: 0 }, dueLabel: 'ce week-end',
        participants: [{ child: lea._id }],
      });
    }
    if (adam && !(await M.Challenge.exists({ 'from.user': samir._id, title: 'Lis une histoire à Mamie' }))) {
      await M.Challenge.create({
        kind: 'audio', title: 'Lis une histoire à Mamie', instruction: 'Lis une page de ton livre préféré à voix haute et enregistre-toi pour Mamie.',
        from: { user: samir._id }, proof: 'audio', reward: { kind: 'real', label: 'Choisir le film du soir', stars: 0 }, dueLabel: 'avant dimanche',
        participants: [{ child: adam._id }],
      });
    }
  }

  // Vidéos d'amis déjà publiées : deuxième validation par le parent de chaque destinataire.
  const published = await M.Video.find({ source: 'child', status: 'published', $or: [{ viewers: { $exists: false } }, { viewers: { $size: 0 } }] });
  for (const v of published) {
    v.viewers = await computeViewers(v);
    await v.save();
  }
}

// Cahier des charges v3 : chaque défi annonce sa récompense ; le défi du jour rapporte 25 étoiles.
async function v3() {
  await M.Challenge.updateMany({ daily: true }, { $set: { stars: 25, reward: { kind: 'stars', stars: 25 }, proof: 'none' } });
  await M.Challenge.updateMany({ title: 'La plus haute tour en Lego' }, { $set: { instruction: 'Construis la tour la plus haute possible avec tes Lego, puis prends-la en photo.' } });
}

// Cahier des charges v4 : 8-14 ans, reels choisis par le parent, boutique au centre, missions en trois types,
// jeux scolaires, défis dans les conversations avec trophées, filtre anti-lumière bleue.
const PSEUDO_WORDS = ['comete', 'nova', 'pixel', 'volt', 'lune', 'etoile', 'orbite', 'eclair'];
const slug = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const at = (h, m = 0, days = 0) => {
  const d = new Date(Date.now() + days * 86400000);
  d.setHours(h, m, 0, 0);
  return d;
};
const nextWeekday = (wd, h, m = 0) => {
  const d = at(h, m);
  while (d.getDay() !== wd || d < new Date()) d.setTime(d.getTime() + 86400000);
  return d;
};

async function v4() {
  const { dayKey } = require('../utils');
  const tiloo = require('../services/tiloo');
  const Q = require('../services/questions');

  // Tous les profils : réglages 8-14 ans (clavier, filtre, captures, barème) et pseudo sans nom de famille.
  const kids = await M.Child.find();
  for (const [i, k] of kids.entries()) {
    const st = k.settings?.toObject?.() || {};
    st.preset = st.preset === '6-9' ? '8-10' : st.preset === '9-12' ? '11-14' : st.preset;
    st.blueLight = st.blueLight || 'evening';
    st.blockScreenshots = st.blockScreenshots !== false;
    st.games = { starsPerAnswer: st.games?.starsPerAnswer ?? 3, dailyCap: st.games?.dailyCap ?? 60 };
    st.messaging = { ...(st.messaging || {}), keyboard: true };
    k.settings = st;
    if (!k.pseudo) k.pseudo = `${slug(k.firstName)}.${PSEUDO_WORDS[i % PSEUDO_WORDS.length]}`;
    if (!k.tourDoneAt && k.metTilooAt) k.tourDoneAt = k.metTilooAt;
    await k.save();
  }

  const samir = await M.User.findOne({ email: DEMO_EMAIL });
  if (!samir) return;
  const family = await M.Family.findById(samir.family);
  const lea = await M.Child.findOne({ family: family._id, firstName: 'Léa' });
  const adam = await M.Child.findOne({ family: family._id, firstName: 'Adam' });
  if (!lea || !adam) return;
  const byCode = async (code) => M.Child.findOne({ friendCode: code });
  const [ines, noe, sami, noah, maya] = await Promise.all(['INE7T3', 'NOE4H6', 'SAM9P4', 'NOA2X8', 'MAY3R7'].map(byCode));
  const y = new Date().getFullYear();

  // Âges des maquettes : Léa 10 ans en CM2, Adam 13 ans en 4e ; leurs amis du même âge.
  Object.assign(lea, { birthDate: new Date(y - 10, 2, 12), birthYear: y - 10, grade: 'CM2', pseudo: 'léa.comète', stars: 240, trophies: 120, color: '#FF7A45' });
  Object.assign(adam, { birthDate: new Date(y - 13, 8, 3), birthYear: y - 13, grade: '4e', pseudo: 'adam.volt', stars: 180, trophies: 85 });
  for (const [k, grade, age, pseudo, trophies] of [[ines, 'CM2', 10, 'ines.nova', 150], [noe, 'CM2', 10, 'noe.pixel', 95], [sami, 'CM2', 10, 'sami.eclair', 60], [noah, '4e', 13, 'noah.orbite', 40], [maya, 'CM2', 10, 'maya.lune', 0]]) {
    if (!k) continue;
    Object.assign(k, { grade, birthYear: y - age, pseudo, trophies });
    await k.save();
  }

  // Boutique de Tiloo composée par Samir ; la séance de ciné est l'objectif de Léa.
  family.rewards = [
    { title: 'Un paquet de bonbons', cost: 50, icon: 'gift', color: '#FF7A45', type: 'objet', availability: 'unlimited', order: 1 },
    { title: 'Choisir le dessert', cost: 80, icon: 'utensils', color: '#2FCB8B', type: 'privilege', availability: 'unlimited', order: 2 },
    { title: 'Une sortie vélo', cost: 200, icon: 'bike', color: '#1FB5C9', type: 'sortie', availability: 'unlimited', when: 'Le week-end', order: 3 },
    { title: 'Une séance de ciné', cost: 300, icon: 'video', color: '#8C7BF7', type: 'sortie', availability: 'once', when: 'Le week-end', order: 0 },
    { title: 'Choisir la musique en voiture', cost: 40, icon: 'music', color: '#FFC933', type: 'privilege', availability: 'unlimited', order: 4 },
    { title: '30 min de jeu en plus le week-end', cost: 400, icon: 'spark', color: '#FFC933', type: 'temps', availability: 'weekly', when: 'Le week-end', order: 5 },
  ];
  await family.save();
  const cine = family.rewards.find((r) => r.title === 'Une séance de ciné');
  const bonbons = family.rewards.find((r) => r.title === 'Un paquet de bonbons');
  lea.goal = cine._id;
  await lea.save();
  await adam.save();
  if (!(await M.RewardRequest.exists({ child: lea._id, title: bonbons.title }))) {
    await M.RewardRequest.create({ family: family._id, child: lea._id, reward: bonbons._id, title: bonbons.title, cost: 50, createdAt: at(15, 20) });
  }

  // Missions de Léa : Maison avec étapes, Leçon avec quiz de Tiloo, Sur mesure récurrente.
  const chambre = await M.Mission.findOne({ child: lea._id, title: 'Ranger ta chambre' });
  if (chambre) {
    Object.assign(chambre, { kind: 'maison', steps: [{ text: 'Ranger les jouets dans le bac' }, { text: 'Faire ton lit' }, { text: 'Mettre le linge sale au panier' }], stepsDone: [0], proofRequired: 'photo', dueAt: at(18), stars: 30, status: 'todo' });
    await chambre.save();
  }
  await M.Mission.updateOne({ child: lea._id, title: 'Mettre la table' }, { $set: { kind: 'maison', stars: 10, proofRequired: 'none', steps: [{ text: 'Les assiettes' }, { text: 'Les couverts et les verres' }, { text: 'L’eau et le pain' }], dueAt: at(19, 30) } });
  await M.Mission.updateOne({ child: lea._id, title: 'Lire 15 minutes' }, { $set: { kind: 'maison', confirmedAt: at(20, 0, -1), proofRequired: 'none' } });
  if (!(await M.Mission.exists({ child: lea._id, title: 'Réviser les fractions' }))) {
    await M.Mission.create({
      family: family._id, child: lea._id, kind: 'lecon', template: 'lecon', title: 'Réviser les fractions', subject: 'maths',
      lesson: { title: 'Les fractions, chapitre 4', grade: 'CM2' }, steps: [{ text: 'Lire la leçon' }, { text: 'Refaire l’exercice 3, page 42' }, { text: 'Réussir le quiz de Tiloo' }],
      stepsDone: [0], quiz: Q.lessonQuiz({ subject: 'maths', title: 'fractions', grade: 'CM2', n: 5, seed: 42 }).map((q) => ({ q: q.q, options: q.options, answer: q.answer, explain: q.explain })),
      proofRequired: 'quiz', dueAt: nextWeekday(4, 18), stars: 40, createdBy: samir._id,
    });
  }
  if (!(await M.Mission.exists({ child: lea._id, title: 'Préparer ton sac de piscine' }))) {
    await M.Mission.create({
      family: family._id, child: lea._id, kind: 'custom', template: 'custom', title: 'Préparer ton sac de piscine',
      steps: [{ text: 'Maillot et bonnet' }, { text: 'Serviette et claquettes' }, { text: 'Gel douche et goûter' }],
      proofRequired: 'photo', recurrence: 'days', days: [3], dueAt: nextWeekday(3, 13), stars: 25, createdBy: samir._id,
    });
  }
  if (!(await M.Mission.exists({ child: adam._id, title: 'Ranger ta chambre' }))) {
    await M.Mission.create({ family: family._id, child: adam._id, kind: 'maison', template: 'chambre', title: 'Ranger ta chambre', steps: [{ text: 'Ranger le bureau' }, { text: 'Faire ton lit' }], proofRequired: 'photo', stars: 30, status: 'submitted', proof: 'done', submittedAt: new Date(Date.now() - 25 * 60000), createdBy: samir._id });
  }

  // Aujourd'hui : 45 étoiles gagnées aux jeux (82 % de bonnes réponses).
  await M.Usage.updateOne({ child: lea._id, date: dayKey() }, { $set: { gameStars: 45, answers: 22, correct: 18 }, $max: { seconds: 42 * 60 } }, { upsert: true });
  await M.StarTx.create({ child: lea._id, family: family._id, amount: 45, kind: 'game', reason: 'Jeux scolaires du jour' });
  await M.StarTx.create({ child: lea._id, family: family._id, amount: 20, kind: 'mission', reason: 'Mission : Lire 15 minutes' });

  // Trophées de la semaine : Inès 150, Léa 120, Noé 95, Sami 60.
  for (const [k, n] of [[ines, 150], [lea, 120], [noe, 95], [sami, 60], [adam, 85], [noah, 40]]) {
    if (k && !(await M.TrophyTx.exists({ child: k._id }))) await M.TrophyTx.create({ child: k._id, amount: n, reason: 'Défis de la semaine' });
  }

  // Conversations : groupe « Les foot du samedi » avec le défi « Quiz des capitales » lancé par Léa.
  const post = async (conv, sender, payload, minutesAgo) => {
    const createdAt = new Date(Date.now() - minutesAgo * 60000);
    const m = await M.Message.create({ conversation: conv._id, ...(sender ? (sender.firstName ? { senderChild: sender._id } : { senderUser: sender._id }) : { fromTiloo: true }), ...payload, createdAt, updatedAt: createdAt });
    conv.lastMessageAt = createdAt;
    conv.lastPreview = payload.kind === 'challenge' ? `🏆 ${payload.text.replace(/^Défi : /, '')}` : payload.kind === 'sticker' ? '🙂 Sticker' : payload.text;
    await conv.save();
    return m;
  };
  const challengeIn = async (conv, from, data, minutesAgo) => {
    const ch = await M.Challenge.create({ ...data, from, conversation: conv._id, seed: data.seed || Math.floor(Math.random() * 1e9), reward: { kind: 'stars', stars: 0 } });
    const msg = await post(conv, from.child ? await M.Child.findById(from.child) : from.user ? await M.User.findById(from.user) : null, { kind: 'challenge', text: `Défi : ${ch.title}`, ref: ch._id }, minutesAgo);
    ch.message = msg._id;
    await ch.save();
    return ch;
  };
  if (ines && sami && noe && !(await M.Conversation.exists({ title: 'Les foot du samedi', children: lea._id }))) {
    const foot = await M.Conversation.create({ kind: 'group', groupType: 'amis', title: 'Les foot du samedi', icon: 'trophy', color: '#2FCB8B', children: [lea._id, ines._id, sami._id, noe._id], createdBy: lea._id });
    await post(foot, null, { kind: 'text', text: 'Léa a créé le groupe « Les foot du samedi ».' }, 200);
    await post(foot, sami, { kind: 'text', text: 'Qui vient au foot samedi ?' }, 45);
    await post(foot, lea, { kind: 'text', text: 'Moi ! Et je vous défie avant' }, 40);
    await challengeIn(foot, { child: lea._id }, {
      kind: 'quiz', title: 'Quiz des capitales', subject: 'hg', game: 'capitales', questions: 5, trophies: 30, seed: 777,
      participants: [{ child: ines._id, status: 'done', score: 3, total: 5, doneAt: new Date(Date.now() - 20 * 60000) }, { child: sami._id }, { child: noe._id, status: 'done', score: 2, total: 5, doneAt: new Date(Date.now() - 10 * 60000) }, { child: lea._id, status: 'done', score: 4, total: 5, doneAt: new Date(Date.now() - 38 * 60000) }],
    }, 39);
    await post(foot, ines, { kind: 'text', text: 'Trop dur les capitales 😅' }, 8);
    await post(foot, sami, { kind: 'text', text: 'Sami : on se défie ?' }, 3);
  }
  // Défis existants rattachés à leur conversation.
  const direct = async (a, b) => M.Conversation.findOne({ kind: 'direct', children: { $all: [a._id, b._id], $size: 2 } });
  const fam = await M.Conversation.findOne({ kind: 'family', children: lea._id });
  const adamFam = await M.Conversation.findOne({ kind: 'family', children: adam._id });
  const attach = async (title, conv, extra = {}) => {
    const ch = await M.Challenge.findOne({ title, conversation: null });
    if (!ch || !conv) return;
    Object.assign(ch, { conversation: conv._id, trophies: extra.trophies || 20, ...extra });
    const sender = ch.from?.child ? await M.Child.findById(ch.from.child) : ch.from?.user ? await M.User.findById(ch.from.user) : null;
    const msg = await post(conv, sender, { kind: 'challenge', text: `Défi : ${ch.title}`, ref: ch._id }, extra.minutesAgo || 60);
    ch.message = msg._id;
    await ch.save();
  };
  if (ines) await attach('Compte les étoiles', await direct(lea, ines), { kind: 'quiz', subject: 'maths', game: 'multiplication', questions: 5, trophies: 20, minutesAgo: 90 });
  if (noe) await attach('Dessine un chat volant', await direct(lea, noe), { trophies: 20, minutesAgo: 120 });
  await attach('Devine le son de la mer', fam, { trophies: 10, minutesAgo: 130 });
  await attach('La plus haute tour en Lego', fam, { trophies: 20, surprise: 'Un Kinder', minutesAgo: 25 });
  await attach('Construis une cabane en coussins', fam, { trophies: 20, surprise: 'Choisir le dessert', minutesAgo: 20 });
  await attach('Lis une histoire à Mamie', adamFam, { trophies: 20, surprise: 'Choisir le film du soir', minutesAgo: 30 });
  // « Quiz des planètes » d'Inès : la carte du défi dans leur conversation.
  const leaInes = ines && (await direct(lea, ines));
  if (leaInes && !(await M.Challenge.exists({ title: 'Quiz des planètes', conversation: leaInes._id }))) {
    await M.Message.deleteMany({ conversation: leaInes._id, kind: 'challenge', ref: null });
    await challengeIn(leaInes, { child: ines._id }, { kind: 'quiz', title: 'Quiz des planètes', subject: 'sciences', game: 'planetes', questions: 5, trophies: 20, participants: [{ child: lea._id }, { child: ines._id, status: 'done', score: 4, total: 5, doneAt: new Date() }] }, 15);
  }
  const leaSami = sami && (await direct(lea, sami));
  if (leaSami && !(await M.Message.exists({ conversation: leaSami._id }))) await post(leaSami, sami, { kind: 'text', text: 'Trop fort ton dessin' }, 50);

  // Conversation avec Tiloo : le message du parent est relayé par Tiloo, puis la devinette du jour.
  for (const k of [lea, adam]) {
    const conv = await tiloo.conversationOf(k._id);
    const note = await M.Note.findOne({ child: k._id }).sort({ createdAt: -1 });
    if (note?.text && !(await M.Message.exists({ conversation: conv._id, text: note.text }))) await tiloo.say(conv, note.text);
    await tiloo.dailyRiddle(k);
  }
}

// v5 : les reels viennent de vraies chaînes YouTube (plus de sources fictives). Les reels de démonstration sont retirés ;
// les comptes réels ne sont pas touchés. Si YouTube ne répond pas, la migration est rejouée au prochain démarrage.
const DEMO_CHANNELS = { 'Léa': ['@DrNozman', '@CestPasSorcierOfficiel', '@GEOfrance', '@CuisineAZ'], Adam: ['@DrNozman', '@NASA', '@SciShowKids'] };
async function v5() {
  const reelsSvc = require('../services/reels');
  // Les reels de démonstration déjà « vus » ne comptent plus dans le quota du jour une fois supprimés.
  const demoIds = (await M.Reel.find({ platform: 'demo' }).select('_id')).map((r) => r._id);
  if (demoIds.length) await M.Usage.updateMany({ reels: { $in: demoIds } }, { $pull: { reels: { $in: demoIds } } });
  await M.Child.updateMany({ favoriteReels: { $in: demoIds } }, { $pull: { favoriteReels: { $in: demoIds } } });
  await M.Reel.deleteMany({ platform: 'demo' });
  await M.Source.deleteMany({ $or: [{ demoKey: { $exists: true, $ne: null } }, { platform: 'demo' }] });
  // Les « liens de reels » de démonstration n'ont plus de contenu : on retire la source vide.
  for (const s of await M.Source.find({ platform: 'links' })) if (!(await M.Reel.exists({ source: s._id }))) await s.deleteOne();
  const samir = await M.User.findOne({ email: DEMO_EMAIL });
  if (!samir) return;
  let imported = 0;
  for (const [name, handles] of Object.entries(DEMO_CHANNELS)) {
    const child = await M.Child.findOne({ family: samir.family, firstName: name });
    if (!child) continue;
    for (const handle of handles) {
      if (await M.Source.exists({ child: child._id, handle })) continue;
      const r = await reelsSvc.addSource(child, { input: `https://www.youtube.com/${handle}` }).catch(() => ({}));
      imported += r.added || 0;
    }
    // Comme si le parent avait déjà trié une partie de la sélection : quelques reels dans le fil, le reste à trier.
    const pending = await M.Reel.find({ child: child._id, status: 'pending' }).sort({ short: -1, createdAt: 1 });
    const bySource = new Map();
    for (const r of pending) bySource.set(String(r.source), [...(bySource.get(String(r.source)) || []), r]);
    for (const list of bySource.values()) for (const r of list.slice(0, 2)) await M.Reel.updateOne({ _id: r._id }, { $set: { status: 'kept', decidedAt: new Date(Date.now() - 86400000), decidedBy: samir._id } });
  }
  if (!imported) throw new Error('v5 : aucun reel YouTube importé (réseau indisponible ?), nouvel essai au prochain démarrage');
}

// v6 : les comptes de démonstration (@tiloo.app) n'ont plus de « Tiloo dort » : pas d'horaires, pas de limite de temps.
async function v6() {
  const fams = (await M.User.find({ email: /@tiloo\.app$/ }).select('family')).map((u) => u.family).filter(Boolean);
  const kids = await M.Child.find({ family: { $in: fams } }).select('_id');
  await M.Child.updateMany({ family: { $in: fams } }, {
    $set: { 'settings.schedule.start': '00:00', 'settings.schedule.end': '24:00', 'settings.dailyMinutes.week': 1440, 'settings.dailyMinutes.weekend': 1440, 'settings.allowedDays': [0, 1, 2, 3, 4, 5, 6], 'settings.messaging.start': '00:00', 'settings.messaging.end': '24:00' },
    $unset: { pause: '' },
  });
  await M.Usage.updateMany({ child: { $in: kids.map((k) => k._id) } }, { $unset: { endedAt: '' } });
}

async function migrate() {
  await once('v2-cahier-des-charges', v2);
  await once('v3-annonce-recompense', v3);
  await once('v4-reels-boutique-trophees', v4);
  await once('v5-reels-chaines-youtube', v5);
  await once('v6-demo-sans-sommeil', v6);
}

module.exports = { migrate };
