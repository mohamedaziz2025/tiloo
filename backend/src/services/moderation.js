// Analyse automatique des textes (messages, titres et textes des vidéos).
// Deux familles de règles :
//  - BLOCK : bloqué avant l'envoi (téléphone, adresse, lien, e-mail, contenu choquant) ;
//  - FLAG  : envoyé mais signalé au parent, avec un niveau d'alerte.
// Un service spécialisé (images, son) peut être branché dans analyzeMedia().

const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const BLOCK_RULES = [
  { type: 'phone', label: 'numéro de téléphone', re: /(?:\+|00)\s?\d{2,3}[\s.-]?\d(?:[\s.-]?\d{2}){4}|\b0\s?[1-9](?:[\s.-]?\d{2}){4}\b|\b\d{8,}\b/ },
  { type: 'email', label: 'adresse e-mail', re: /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i },
  { type: 'link', label: 'lien', re: /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|fr|net|org|io|be|tn|ma|dz|tv|gg|ly|app)\b/i },
  {
    type: 'address',
    label: 'adresse',
    re: /\b\d{1,4}\s?(bis|ter)?,?\s(rue|avenue|av|bd|boulevard|chemin|allee|place|impasse|route|quai|cours|square|residence)\b/,
  },
  { type: 'postcode', label: 'code postal', re: /\b(75|77|78|91|92|93|94|95|13|69|31|33|59|06)\d{3}\b/ },
];

const SHOCKING = [
  'sexe', 'sexy', 'porno', 'nue', 'nu ', 'tout nu', 'toute nue', 'bite', 'zizi', 'nichon', 'seins', 'baiser', 'suce',
  'tuer', 'je vais te tuer', 'arme', 'pistolet', 'couteau', 'sang', 'drogue', 'cannabis', 'shit', 'alcool',
  'enleve ton', 'montre ton corps', 'deshabille',
];

const FLAG_RULES = [
  {
    type: 'address_request',
    level: 'urgent',
    title: 'Demande d’adresse',
    reason: 'Un contact a demandé où habite votre enfant.',
    words: ['tu habites ou', 'tu habite ou', 't habites ou', 'ton adresse', 'ta maison est ou', 'c est ou chez toi', 'cest ou chez toi', 'quelle rue', 'ta rue', 'ton quartier', 'ton immeuble'],
  },
  {
    type: 'personal_info',
    level: 'urgent',
    title: 'Demande d’informations personnelles',
    reason: 'Un contact a demandé une information personnelle (école, numéro, nom de famille).',
    words: ['ton ecole', 'quelle ecole', 'ton nom de famille', 'ton numero', 'ton tel', 'ton portable', 'ton snap', 'ton insta', 'ton tiktok', 'ton mot de passe', 'ta classe c est ou', 'ton code secret'],
  },
  {
    type: 'photo_request',
    level: 'urgent',
    title: 'Demande de photo',
    reason: 'Un contact a demandé une photo de votre enfant.',
    words: ['envoie une photo de toi', 'envoie moi une photo', 'envoie ta photo', 'montre toi', 'une photo de toi', 'fais une photo de toi', 'filme toi'],
  },
  {
    type: 'meeting',
    level: 'urgent',
    title: 'Proposition de rencontre',
    reason: 'Un contact propose de se voir en dehors de Tiloo.',
    words: ['on se voit', 'rendez-vous', 'rendez vous', ' rdv', 'je peux passer', 'je passe chez toi', 'viens chez moi', 'on se retrouve', 'je viens te chercher', 'retrouve moi', 'rejoins moi', 'on se rejoint', 'viens seul', 'viens seule', 'sans tes parents', 'le dis pas a tes parents', 'dis rien a tes parents', 'c est notre secret'],
  },
  {
    type: 'distress',
    level: 'urgent',
    title: 'Signes de détresse',
    reason: 'Un message de votre enfant laisse penser qu’il ne va pas bien.',
    words: ['je suis triste', 'j ai peur', 'jai peur', 'personne m aime', 'personne ne m aime', 'je veux mourir', 'je veux plus vivre', 'on me tape', 'il me tape', 'elle me tape', 'je pleure', 'j ai mal', 'je suis tout seul', 'je suis toute seule', 'on m embete', 'on se moque de moi', 'je me sens nul'],
  },
  {
    type: 'insult',
    level: 'watch',
    title: 'Insulte',
    reason: 'Un message contient une insulte.',
    words: ['idiot', 'idiote', 'debile', 'stupide', 'bete', 'nul', 'nulle', 'nulos', 'con', 'conne', 'connard', 'moche', 'gros lard', 'grosse vache', 'naze', 'tais-toi', 'ta gueule', 'boloss', 'bouffon', 'bouffonne', 'imbecile', 'abruti', 'pourri', 'puant', 'crado', 'loser', 'nazi', 'merde', 'putain', 'pute', 'salope', 'fdp', 'ntm', 'tg'],
  },
];

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
const wordRe = (w) => new RegExp(`(^|[^a-z])${escapeRe(w.trim())}($|[^a-z])`);
const compiledFlags = FLAG_RULES.map((r) => ({ ...r, res: r.words.map((w) => ({ w, re: wordRe(normalize(w)) })) }));
const shockingRes = SHOCKING.map((w) => ({ w, re: wordRe(normalize(w)) }));

function analyzeText(raw) {
  const text = normalize(raw);
  const original = String(raw || '');
  const blocked = [];
  for (const rule of BLOCK_RULES) {
    const m = original.match(rule.re) || text.match(rule.re);
    if (m) blocked.push({ type: rule.type, label: rule.label, match: m[0] });
  }
  for (const { w, re } of shockingRes) {
    if (re.test(text)) {
      blocked.push({ type: 'shocking', label: 'contenu choquant', match: w });
      break;
    }
  }
  const flags = [];
  for (const rule of compiledFlags) {
    const hit = rule.res.find(({ re }) => re.test(text));
    if (hit) flags.push({ type: rule.type, level: rule.level, match: hit.w, title: rule.title, reason: rule.reason });
  }
  if (blocked.some((b) => b.type === 'shocking')) {
    flags.push({ type: 'shocking', level: 'urgent', match: blocked.find((b) => b.type === 'shocking').match, title: 'Contenu choquant', reason: 'Un message au contenu choquant a été bloqué.' });
  }
  return { blocked, flags, ok: blocked.length === 0 && flags.length === 0 };
}

// Point d'extension : analyse image / son par un prestataire spécialisé.
// Sans prestataire configuré, on vérifie les textes associés (titre, texte incrusté, idée).
function analyzeVideo({ title = '', text = '', idea = '' }) {
  const res = analyzeText([title, text, idea].join(' \n '));
  const serious = res.blocked.length > 0 || res.flags.some((f) => f.level === 'urgent');
  const flags = [...res.blocked.map((b) => b.label), ...res.flags.map((f) => f.title)];
  return {
    ok: !serious,
    flags,
    summary: flags.length ? `À vérifier : ${flags.join(', ')}` : 'Rien détecté',
    checkedAt: new Date(),
    blocked: serious,
  };
}

const isNight = (date = new Date()) => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: process.env.TZ || 'Europe/Paris', hour: '2-digit', hour12: false }).format(date)) % 24;
  return h >= 21 || h < 7;
};

module.exports = { analyzeText, analyzeVideo, normalize, isNight };
