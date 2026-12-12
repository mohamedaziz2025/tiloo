const mongoose = require('mongoose');
const { Schema } = mongoose;
const { ObjectId } = Schema.Types;

const opts = { timestamps: true, toJSON: { virtuals: true, versionKey: false }, toObject: { virtuals: true } };

/* ---------------- Adultes et familles ---------------- */

const UserSchema = new Schema(
  {
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    passwordHash: String,
    provider: { type: String, enum: ['email', 'apple', 'google'], default: 'email' },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['parent', 'relative', 'admin'], default: 'parent' },
    relation: { type: String, default: 'Parent' }, // « Parent », « Mamie », « Tonton Yanis »…
    family: { type: ObjectId, ref: 'Family' },
    pinHash: String,
    biometrics: { type: Boolean, default: false },
    adultVerifiedAt: Date,
    consentAt: Date,
    charterAcceptedAt: Date,
    communityCharterAt: Date,
    pseudonym: String,
    expert: { name: String, profession: String },
    color: { type: String, default: '#1E2240' },
    avatar: { type: Schema.Types.Mixed },
    savedAdvice: [{ type: ObjectId, ref: 'Advice' }],
    darkMode: { type: Boolean, default: false },
    notifications: {
      urgentSound: { type: Boolean, default: true },
      digest: { type: Boolean, default: true },
    },
    // Compte suspendu par l'équipe Tiloo (dashboard admin).
    disabledAt: Date,
    lastLoginAt: Date,
  },
  opts
);
UserSchema.methods.toPublic = function () {
  const o = this.toJSON();
  delete o.passwordHash;
  o.hasPin = !!this.pinHash;
  delete o.pinHash;
  return o;
};

// Récompense de la boutique de Tiloo, composée en coulisse par le parent.
const RewardSchema = new Schema(
  {
    title: String,
    cost: Number,
    icon: { type: String, default: 'gift' },
    color: { type: String, default: '#FF7A45' },
    photoUrl: String,
    type: { type: String, enum: ['objet', 'sortie', 'temps', 'privilege'], default: 'objet' },
    availability: { type: String, enum: ['once', 'weekly', 'unlimited'], default: 'unlimited' },
    when: String, // « Le week-end »
    order: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const FamilySchema = new Schema(
  {
    name: String,
    // Clé de la formule en cours (copie de l'abonnement actif, voir services/access.js).
    plan: { type: String, default: 'free' },
    suspendedAt: Date,
    team: {
      name: { type: String, default: 'Les Explorateurs' },
      crest: { type: String, default: 'rocket' },
      color: { type: String, default: '#FF7A45' },
    },
    rewards: [RewardSchema],
    invites: [
      {
        code: String,
        role: { type: String, enum: ['parent', 'relative'] },
        relation: String,
        createdAt: { type: Date, default: Date.now },
        usedAt: Date,
      },
    ],
    // Quêtes « manuelles » de la semaine (ex. lire des histoires ensemble).
    questTicks: [{ week: String, key: String, count: Number }],
  },
  opts
);

/* ---------------- Enfants ---------------- */

const SettingsSchema = new Schema(
  {
    preset: { type: String, default: '6-9' },
    dailyMinutes: { week: { type: Number, default: 45 }, weekend: { type: Number, default: 60 } },
    schedule: { start: { type: String, default: '08:00' }, end: { type: String, default: '19:00' } },
    allowedDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    videoQuota: { type: Number, default: 15 },
    blockedThemes: { type: [String], default: [] },
    creation: {
      enabled: { type: Boolean, default: true },
      maxDuration: { type: Number, default: 30 },
      postsPerDay: { type: Number, default: 2 },
    },
    messaging: {
      enabled: { type: Boolean, default: true },
      start: { type: String, default: '09:00' },
      end: { type: String, default: '19:00' },
      keyboard: { type: Boolean, default: false },
      voice: { type: Boolean, default: true },
      photos: { type: Boolean, default: true },
      drawings: { type: Boolean, default: true },
    },
    // Onglet « Mes amis » activable ou non par le parent.
    friendVideos: { type: Boolean, default: true },
    // Localisation : seulement si le parent l'active et que l'enfant a un appareil à lui.
    location: {
      enabled: { type: Boolean, default: false },
      ownDevice: { type: Boolean, default: false },
    },
    sounds: { type: Boolean, default: true },
    reduceMotion: { type: Boolean, default: false },
    // Filtre anti-lumière bleue : couche chaude #FFB060 à 8 % le soir, 14 % la nuit.
    blueLight: { type: String, enum: ['never', 'evening', 'always'], default: 'evening' },
    // Captures et enregistrement d'écran bloqués sur les reels et photos des amis.
    blockScreenshots: { type: Boolean, default: true },
    // Barème des jeux scolaires : étoiles par bonne réponse, plafond par jour.
    games: {
      starsPerAnswer: { type: Number, default: 3 },
      dailyCap: { type: Number, default: 60 },
    },
  },
  { _id: false }
);

const ChildSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', required: true, index: true },
    firstName: { type: String, required: true, trim: true },
    birthYear: Number,
    grade: { type: String, default: 'CE1' },
    color: { type: String, default: '#FF7A45' },
    avatar: {
      skin: { type: String, default: '#C98B62' },
      hair: { type: String, default: 'short' },
      hairColor: { type: String, default: '#3B2416' },
      scarf: { type: String, default: '' },
      glasses: { type: Boolean, default: false },
      outfit: { type: String, default: '#4A90F5' },
      bg: { type: String, default: '#8C7BF7' },
      wheelchair: { type: Boolean, default: false },
    },
    passions: [String],
    friendCode: { type: String, unique: true, index: true },
    stars: { type: Number, default: 0 },
    starsTotal: { type: Number, default: 0 },
    streak: { count: { type: Number, default: 0 }, best: { type: Number, default: 0 }, lastDay: String },
    badges: [String],
    inventory: [String],
    equipped: {
      tilooHat: String,
      tilooScarf: String,
      tilooGlasses: String,
      tilooBuddy: String,
      outfit: String,
    },
    house: [{ item: String, x: Number, y: Number }],
    gameLevels: { type: Map, of: Number, default: {} },
    favorites: [{ type: ObjectId, ref: 'Video' }],
    favoriteReels: [{ type: ObjectId, ref: 'Reel' }],
    // Profil 8-14 ans : pseudo (jamais de nom de famille), trophées des défis, récompense visée.
    pseudo: String,
    trophies: { type: Number, default: 0 },
    goal: ObjectId,
    tourDoneAt: Date,
    birthDate: Date,
    // Amis dont les vidéos arrivent sans validation (un cousin, le meilleur ami).
    autoApproveFriends: [{ type: ObjectId, ref: 'Child' }],
    friendLabels: { type: Map, of: String, default: {} },
    zones: [
      {
        name: String,
        icon: { type: String, default: 'home' },
        lat: Number,
        lng: Number,
        radius: { type: Number, default: 150 },
        alerts: { type: Boolean, default: true },
      },
    ],
    currentZone: String,
    metTilooAt: Date,
    rulesAcceptedAt: Date,
    settings: { type: SettingsSchema, default: () => ({}) },
    pause: { active: Boolean, reason: String, until: Date, startedAt: Date },
    lastSeenAt: Date,
  },
  opts
);
ChildSchema.virtual('age').get(function () {
  if (this.birthDate) {
    const b = new Date(this.birthDate);
    const now = new Date();
    let a = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a -= 1;
    return a;
  }
  return this.birthYear ? new Date().getFullYear() - this.birthYear : null;
});
ChildSchema.virtual('level').get(function () {
  return Math.floor((this.starsTotal || 0) / 100) + 1;
});

/* ---------------- Amis ---------------- */

const FriendshipSchema = new Schema(
  {
    a: { type: ObjectId, ref: 'Child', required: true }, // demandeur (a tapé ou scanné le code)
    b: { type: ObjectId, ref: 'Child', required: true },
    aFamily: { type: ObjectId, ref: 'Family' },
    bFamily: { type: ObjectId, ref: 'Family' },
    aApproval: { type: String, enum: ['pending', 'accepted', 'refused'], default: 'pending' },
    bApproval: { type: String, enum: ['pending', 'accepted', 'refused'], default: 'pending' },
    status: { type: String, enum: ['pending', 'accepted', 'refused', 'removed', 'blocked'], default: 'pending', index: true },
    acceptedAt: Date,
    introSeenBy: [{ type: ObjectId, ref: 'Child' }],
    blockedBy: { type: ObjectId, ref: 'Family' },
  },
  opts
);
FriendshipSchema.index({ a: 1, b: 1 });

/* ---------------- Vidéos ---------------- */

const VideoSchema = new Schema(
  {
    source: { type: String, enum: ['tiloo', 'child'], required: true, index: true },
    child: { type: ObjectId, ref: 'Child', index: true },
    family: { type: ObjectId, ref: 'Family' },
    title: { type: String, default: '' },
    theme: { type: String, default: 'sciences' },
    ageMin: { type: Number, default: 6 },
    ageMax: { type: Number, default: 12 },
    url: String,
    thumbColor: { type: String, default: '#1FB5C9' },
    emoji: String,
    duration: { type: Number, default: 0 },
    captions: [{ t: Number, text: String }],
    fact: String, // « Ce que j'ai appris »
    creator: { type: String, default: 'Tiloo' },
    action: {
      kind: { type: String, enum: ['none', 'quiz', 'home', 'challenge'], default: 'none' },
      question: String,
      options: [{ label: String, emoji: String, correct: Boolean }],
      text: String,
    },
    status: {
      type: String,
      enum: ['draft', 'pending', 'published', 'refused', 'blocked', 'removed', 'hidden'],
      default: 'pending',
      index: true,
    },
    audience: {
      kind: { type: String, enum: ['friends', 'family', 'some'], default: 'friends' },
      children: [{ type: ObjectId, ref: 'Child' }],
    },
    decor: {
      stickers: [{ emoji: String, x: Number, y: Number }],
      text: String,
      textColor: String,
      filter: String,
      music: String,
      frame: String,
      voiceUrl: String,
      trimStart: Number,
      trimEnd: Number,
    },
    idea: String,
    analysis: { ok: { type: Boolean, default: true }, flags: [String], summary: String, checkedAt: Date },
    reviewNote: String,
    reviewedBy: { type: ObjectId, ref: 'User' },
    reviewedAt: Date,
    publishedAt: Date,
    reactions: [{ child: { type: ObjectId, ref: 'Child' }, emoji: String, at: { type: Date, default: Date.now } }],
    reports: [{ by: ObjectId, reason: String, at: Date }],
    sentTo: [{ from: ObjectId, to: ObjectId, at: Date }],
    // Deuxième validation : le parent de chaque ami destinataire (sauf validation automatique).
    viewers: [
      {
        child: { type: ObjectId, ref: 'Child' },
        status: { type: String, enum: ['pending', 'approved', 'refused'], default: 'pending' },
        auto: { type: Boolean, default: false },
        at: Date,
      },
    ],
  },
  opts
);

/* ---------------- Missions et messages de Tiloo ---------------- */

const QuizQuestionSchema = new Schema({ q: String, options: [String], answer: Number, explain: String }, { _id: false });

const MissionSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', index: true },
    child: { type: ObjectId, ref: 'Child', index: true },
    // Trois types : Maison (modèle prêt), Leçon (quiz créé par Tiloo), Sur mesure (titre libre, étapes).
    kind: { type: String, enum: ['maison', 'lecon', 'custom'], default: 'maison' },
    template: { type: String, default: 'chambre' },
    title: { type: String, required: true },
    steps: [{ text: String }],
    stepsDone: [Number],
    subject: String,
    lesson: { title: String, grade: String, photos: [String], pdfUrl: String, link: String },
    quiz: [QuizQuestionSchema],
    quizScore: Number,
    quizTotal: Number,
    examplePhotoUrl: String,
    // Preuve demandée : photo, audio, vidéo, quiz de Tiloo, ou un simple « C'est fait ».
    proofRequired: { type: String, enum: ['none', 'photo', 'audio', 'video', 'quiz'], default: 'photo' },
    dueAt: Date,
    dueText: String,
    stars: { type: Number, default: 20 },
    recurrence: { type: String, enum: ['none', 'daily', 'schoolDays', 'days'], default: 'none' },
    days: [Number],
    status: { type: String, enum: ['todo', 'submitted', 'done', 'rejected'], default: 'todo', index: true },
    proof: { type: String, enum: ['photo', 'audio', 'video', 'quiz', 'done', null], default: null },
    photoUrl: String,
    submittedAt: Date,
    confirmedAt: Date,
    encouragement: String,
    announcedAt: Date,
    createdBy: { type: ObjectId, ref: 'User' },
    parentMission: { type: ObjectId, ref: 'Mission' },
  },
  opts
);

const NoteSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family' },
    child: { type: ObjectId, ref: 'Child', index: true },
    from: { type: ObjectId, ref: 'User' },
    text: String,
    voiceUrl: String,
    sendAt: { type: Date, default: Date.now },
    readAt: Date,
    replySticker: String,
  },
  opts
);

/* ---------------- Messagerie ---------------- */

const ConversationSchema = new Schema(
  {
    // tiloo : la conversation de l'enfant avec Tiloo, épinglée en haut.
    kind: { type: String, enum: ['direct', 'group', 'family', 'tiloo'], default: 'direct' },
    title: String,
    groupType: { type: String, enum: ['famille', 'amis', null], default: null },
    icon: String,
    color: String,
    createdBy: { type: ObjectId, ref: 'Child' },
    children: [{ type: ObjectId, ref: 'Child', index: true }],
    users: [{ type: ObjectId, ref: 'User' }],
    lastMessageAt: Date,
    lastPreview: String,
    readBy: [{ who: ObjectId, at: Date }],
  },
  opts
);

const MessageSchema = new Schema(
  {
    conversation: { type: ObjectId, ref: 'Conversation', index: true },
    senderChild: { type: ObjectId, ref: 'Child' },
    senderUser: { type: ObjectId, ref: 'User' },
    kind: { type: String, enum: ['text', 'sticker', 'emoji', 'voice', 'drawing', 'photo', 'challenge', 'video', 'tiloo'], default: 'text' },
    fromTiloo: { type: Boolean, default: false },
    text: String,
    sticker: String,
    mediaUrl: String,
    duration: Number,
    drawing: Schema.Types.Mixed,
    ref: { type: ObjectId }, // défi ou vidéo partagée
    status: { type: String, enum: ['sent', 'blocked', 'pending', 'refused'], default: 'sent' },
    flags: [{ type: { type: String }, level: String, match: String }],
    reported: { by: ObjectId, reason: String, at: Date },
  },
  opts
);

const AlertSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', index: true },
    child: { type: ObjectId, ref: 'Child' },
    level: { type: String, enum: ['urgent', 'watch', 'info'], required: true },
    type: String,
    title: String,
    reason: String,
    conversation: { type: ObjectId, ref: 'Conversation' },
    message: { type: ObjectId, ref: 'Message' },
    otherChild: { type: ObjectId, ref: 'Child' },
    video: { type: ObjectId, ref: 'Video' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
    actions: [{ type: { type: String }, by: ObjectId, at: Date, note: String }],
    readAt: Date,
  },
  opts
);

/* ---------------- Jeux, défis, étoiles ---------------- */

const GameResultSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child', index: true },
    user: { type: ObjectId, ref: 'User' },
    game: String,
    subject: String,
    level: Number,
    mode: { type: String, enum: ['solo', 'duel', 'coop'], default: 'solo' },
    score: Number,
    total: Number,
    stars: Number,
    durationSec: Number,
    challenge: { type: ObjectId, ref: 'Challenge' },
  },
  opts
);

const ParticipantSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child' },
    user: { type: ObjectId, ref: 'User' },
    // received → submitted (« En attente de validation ») → done (« Réussi ! ») ou redo (« À refaire »).
    status: { type: String, enum: ['received', 'submitted', 'done', 'redo', 'declined'], default: 'received' },
    proofUrl: String,
    proofKind: String,
    analysis: { ok: Boolean, summary: String },
    note: String,
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: ObjectId, ref: 'User' },
    score: Number,
    total: Number,
    answer: String,
    mediaUrl: String,
    doneAt: Date,
  },
  { _id: false }
);

const ChallengeSchema = new Schema(
  {
    kind: { type: String, enum: ['quiz', 'timed', 'drawing', 'sport', 'creative', 'irl', 'audio', 'game', 'riddle', 'photo', 'video'], default: 'quiz' },
    // Les défis n'existent que dans les conversations ; ils rapportent des trophées.
    conversation: { type: ObjectId, ref: 'Conversation', index: true },
    message: { type: ObjectId, ref: 'Message' },
    trophies: { type: Number, default: 20 },
    subject: String,
    questions: { type: Number, default: 5 },
    // Surprise réelle ajoutée par un parent (« un Kinder »).
    surprise: String,
    fromTiloo: { type: Boolean, default: false },
    settledAt: Date,
    winners: [{ type: ObjectId, ref: 'Child' }],
    title: String,
    instruction: String,
    game: String,
    seed: Number,
    audio: { riddle: String, answer: String, options: [String], hint: String, soundUrl: String },
    from: { child: { type: ObjectId, ref: 'Child' }, user: { type: ObjectId, ref: 'User' } },
    participants: [ParticipantSchema],
    daily: { type: Boolean, default: false },
    // Preuve demandée à la création : aucune (quiz et jeux), photo, audio ou vidéo.
    proof: { type: String, enum: ['none', 'photo', 'audio', 'video'], default: 'none' },
    // Récompense : des étoiles, ou une récompense réelle écrite par le parent (« un Kinder »).
    reward: {
      kind: { type: String, enum: ['stars', 'real'], default: 'stars' },
      stars: { type: Number, default: 10 },
      label: String,
    },
    dueLabel: String,
    date: String,
    stars: { type: Number, default: 10 },
  },
  opts
);
ChallengeSchema.index({ 'participants.child': 1 });
ChallengeSchema.index({ 'participants.user': 1 });

const StarTxSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child', index: true },
    family: { type: ObjectId, ref: 'Family', index: true },
    user: { type: ObjectId, ref: 'User' },
    amount: Number,
    reason: String,
    kind: { type: String, enum: ['learn', 'game', 'mission', 'challenge', 'shop', 'reward', 'effort', 'daily', 'welcome'] },
  },
  opts
);

const RewardRequestSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', index: true },
    child: { type: ObjectId, ref: 'Child' },
    reward: ObjectId,
    title: String,
    cost: Number,
    // pending = à remettre par le parent ; accepted = remise ; refused = annulée (étoiles rendues).
    status: { type: String, enum: ['pending', 'accepted', 'refused'], default: 'pending' },
    source: { type: String, enum: ['shop', 'challenge'], default: 'shop' },
    challenge: { type: ObjectId, ref: 'Challenge' },
  },
  opts
);

/* ---------------- Reels choisis par le parent ---------------- */

// Chaîne ou compte TikTok, Instagram, YouTube (ou lien de reel collé à la main).
const SourceSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', index: true },
    child: { type: ObjectId, ref: 'Child', index: true },
    platform: { type: String, enum: ['youtube', 'tiktok', 'instagram', 'links', 'demo'], required: true },
    kind: { type: String, enum: ['channel', 'links'], default: 'channel' },
    url: String,
    handle: String,
    title: String,
    theme: String,
    channelId: String,
    demoKey: String,
    status: { type: String, enum: ['ok', 'waiting'], default: 'ok' },
    note: String,
    lastFetchedAt: Date,
  },
  opts
);

// Un reel proposé par Tiloo pour un enfant : lu par le lecteur intégré officiel, jamais copié.
const ReelSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', index: true },
    child: { type: ObjectId, ref: 'Child', index: true },
    source: { type: ObjectId, ref: 'Source' },
    platform: { type: String, enum: ['youtube', 'tiktok', 'instagram', 'demo'], required: true },
    // Plateforme affichée (« @labo.express · TikTok »), même pour un reel de démonstration.
    via: String,
    url: String,
    embedId: String,
    thumbUrl: String,
    short: { type: Boolean, default: false },
    // Démonstration uniquement : contenu produit par Tiloo, hébergé par Tiloo.
    mediaUrl: String,
    title: String,
    caption: String,
    author: String,
    duration: Number,
    theme: String,
    color: { type: String, default: '#1E2240' },
    accent: String,
    shape: String,
    minAge: { type: Number, default: 8 },
    tags: [String],
    analysis: { ok: { type: Boolean, default: true }, score: Number, summary: String, excluded: Boolean },
    status: { type: String, enum: ['pending', 'kept', 'refused', 'removed', 'excluded'], default: 'pending', index: true },
    decidedAt: Date,
    decidedBy: { type: ObjectId, ref: 'User' },
    reactions: [{ child: { type: ObjectId, ref: 'Child' }, emoji: String, at: { type: Date, default: Date.now } }],
    order: { type: Number, default: 0 },
  },
  opts
);
ReelSchema.index({ child: 1, status: 1 });

// Trophées des défis : classement entre amis, remis à zéro chaque semaine.
const TrophyTxSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child', index: true },
    amount: Number,
    reason: String,
    challenge: { type: ObjectId, ref: 'Challenge' },
  },
  opts
);

/* ---------------- Localisation (effacée après 24 h) ---------------- */

const LocationSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child', index: true },
    lat: Number,
    lng: Number,
    accuracy: Number,
    at: { type: Date, default: Date.now },
  },
  { versionKey: false }
);
// Historique gardé 24 h au maximum, puis effacé automatiquement par MongoDB.
LocationSchema.index({ at: 1 }, { expireAfterSeconds: 86400 });

/* ---------------- Formules et abonnements (choisis par l'admin) ---------------- */

// Formule : prix, période, fonctions incluses et limites. Une seule formule « gratuite » sert par défaut.
const PlanSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    badge: String, // « 2 mois offerts »
    price: { type: Number, default: 0 },
    currency: { type: String, default: 'EUR' },
    interval: { type: String, enum: ['month', 'year', 'once'], default: 'month' },
    isFree: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    highlighted: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    features: { type: [String], default: [] },
    // Limites chiffrées : { maxChildren: 1, … } ; null = illimité.
    limits: { type: Schema.Types.Mixed, default: {} },
  },
  { ...opts, minimize: false }
);

// Demande du parent, puis activation par l'admin (paiement reçu, offert…).
const SubscriptionSchema = new Schema(
  {
    family: { type: ObjectId, ref: 'Family', required: true, index: true },
    plan: { type: ObjectId, ref: 'Plan', required: true },
    planKey: String,
    planName: String,
    price: Number,
    currency: String,
    interval: String,
    status: { type: String, enum: ['pending', 'active', 'canceled', 'expired', 'refused'], default: 'pending', index: true },
    requestedBy: { type: ObjectId, ref: 'User' },
    startedAt: Date,
    endsAt: Date, // vide = sans date de fin
    method: String, // virement, espèces, carte, store, offert…
    note: String,
    handledBy: { type: ObjectId, ref: 'User' },
    handledAt: Date,
    canceledAt: Date,
  },
  opts
);

const MetaSchema = new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }, { versionKey: false });

/* ---------------- Temps d'écran ---------------- */

const UsageSchema = new Schema(
  {
    child: { type: ObjectId, ref: 'Child', index: true },
    date: { type: String, index: true },
    seconds: { type: Number, default: 0 },
    byActivity: { type: Map, of: Number, default: {} }, // secondes par activité (videos, games, chat…)
    videos: [{ type: ObjectId, ref: 'Video' }],
    reels: [{ type: ObjectId, ref: 'Reel' }],
    games: { type: Number, default: 0 },
    answers: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    gameStars: { type: Number, default: 0 },
    messages: { type: Number, default: 0 },
    learned: [String],
    themes: { type: Map, of: Number, default: {} },
    subjects: { type: Map, of: Number, default: {} },
    playedWith: [String],
    endedAt: Date,
    lastBeatAt: Date,
    nudges: [String],
  },
  opts
);
UsageSchema.index({ child: 1, date: 1 }, { unique: true });

/* ---------------- Communauté et conseils ---------------- */

const CircleSchema = new Schema(
  {
    key: { type: String, unique: true },
    name: String,
    kind: { type: String, enum: ['theme', 'age', 'city'], default: 'theme' },
    description: String,
    icon: String,
    color: String,
    ageMin: Number,
    ageMax: Number,
    members: [{ type: ObjectId, ref: 'User' }],
    nextExpertSession: { date: Date, expert: String, topic: String },
  },
  opts
);

const PostSchema = new Schema(
  {
    circle: { type: ObjectId, ref: 'Circle', index: true },
    author: { type: ObjectId, ref: 'User' },
    pseudonym: String,
    kind: { type: String, enum: ['question', 'testimony', 'poll'], default: 'question' },
    title: String,
    text: String,
    poll: [{ label: String, votes: [{ type: ObjectId, ref: 'User' }] }],
    answers: [
      {
        author: { type: ObjectId, ref: 'User' },
        pseudonym: String,
        text: String,
        expert: { name: String, profession: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    reports: [{ by: ObjectId, reason: String, at: Date }],
    hidden: { type: Boolean, default: false },
  },
  opts
);

const AdviceSchema = new Schema(
  {
    title: String,
    category: String,
    kind: { type: String, enum: ['fiche', 'video', 'activity'], default: 'fiche' },
    ageMin: { type: Number, default: 6 },
    ageMax: { type: Number, default: 12 },
    summary: String,
    body: [String],
    author: String,
    profession: String,
    activity: String,
    minutes: Number,
    tags: [String],
    color: String,
    icon: String,
  },
  opts
);

module.exports = {
  User: mongoose.model('User', UserSchema),
  Family: mongoose.model('Family', FamilySchema),
  Child: mongoose.model('Child', ChildSchema),
  Friendship: mongoose.model('Friendship', FriendshipSchema),
  Video: mongoose.model('Video', VideoSchema),
  Mission: mongoose.model('Mission', MissionSchema),
  Note: mongoose.model('Note', NoteSchema),
  Conversation: mongoose.model('Conversation', ConversationSchema),
  Message: mongoose.model('Message', MessageSchema),
  Alert: mongoose.model('Alert', AlertSchema),
  GameResult: mongoose.model('GameResult', GameResultSchema),
  Challenge: mongoose.model('Challenge', ChallengeSchema),
  StarTx: mongoose.model('StarTx', StarTxSchema),
  RewardRequest: mongoose.model('RewardRequest', RewardRequestSchema),
  Usage: mongoose.model('Usage', UsageSchema),
  Location: mongoose.model('Location', LocationSchema),
  Source: mongoose.model('Source', SourceSchema),
  Reel: mongoose.model('Reel', ReelSchema),
  TrophyTx: mongoose.model('TrophyTx', TrophyTxSchema),
  Meta: mongoose.model('Meta', MetaSchema),
  Circle: mongoose.model('Circle', CircleSchema),
  Post: mongoose.model('Post', PostSchema),
  Advice: mongoose.model('Advice', AdviceSchema),
  Plan: mongoose.model('Plan', PlanSchema),
  Subscription: mongoose.model('Subscription', SubscriptionSchema),
};
