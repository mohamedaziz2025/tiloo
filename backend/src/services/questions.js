// Banque de questions des jeux scolaires, du CE2 à la 3e, alignée sur les grandes notions des programmes.
// Niveaux : 1 = CE2, 2 = CM1, 3 = CM2, 4 = 6e, 5 = 5e, 6 = 4e, 7 = 3e.
const { seededRandom } = require('../utils');

const GRADES = ['CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];
const levelOf = (grade) => Math.max(1, GRADES.indexOf(grade) + 1 || 3);

const SUBJECTS = [
  { key: 'francais', label: 'Français', short: 'Aa', color: '#FF7A45', dark: '#C2410C' },
  { key: 'maths', label: 'Maths', short: '+−', color: '#2FCB8B', dark: '#0F7B53' },
  { key: 'anglais', label: 'Anglais', short: 'EN', color: '#1FB5C9', dark: '#0B7285' },
  { key: 'hg', label: 'Histoire-géo', short: 'HG', color: '#8C7BF7', dark: '#5B47D6' },
  { key: 'sciences', label: 'Sciences', short: 'Sc', color: '#FFC933', dark: '#8A6100' },
  { key: 'logique', label: 'Logique', short: '?!', color: '#1E2240', dark: '#0B0D1F' },
];

const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const shuffle = (r, arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

// Quatre réponses mélangées, la bonne repérée par son index.
function build(r, { q, ok, wrong, explain, topic, subject }) {
  const uniq = [...new Set(wrong.map(String).filter((w) => w !== String(ok)))].slice(0, 3);
  let k = 1;
  while (uniq.length < 3) uniq.push(`${ok}${'′'.repeat(k++)}`);
  const options = shuffle(r, [String(ok), ...uniq]);
  return { q, options, answer: options.indexOf(String(ok)), explain, topic, subject };
}

/* ---------------- Maths : générées, donc jamais deux fois les mêmes ---------------- */

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const MATHS = {
  addition: { min: 1, max: 2, gen: (r) => {
    const a = int(r, 25, 89);
    const b = int(r, 13, 69);
    return { q: `Combien font ${a} + ${b} ?`, ok: a + b, wrong: [a + b + 10, a + b - 1, a + b + 1], explain: `${a} + ${b} = ${a + b}. Ajoute d’abord les dizaines, puis les unités.` };
  } },
  multiplication: { min: 1, max: 3, gen: (r) => {
    const a = int(r, 3, 9);
    const b = int(r, 4, 9);
    return { q: `Combien font ${a} × ${b} ?`, ok: a * b, wrong: [a * b + a, a * b - b, a * (b + 2)], explain: `${a} × ${b} = ${a * b} : c’est ${b} fois ${a}.` };
  } },
  division: { min: 2, max: 4, gen: (r) => {
    const b = int(r, 3, 9);
    const res = int(r, 4, 12);
    return { q: `Combien font ${b * res} ÷ ${b} ?`, ok: res, wrong: [res + 1, res - 1, res + b], explain: `${b} × ${res} = ${b * res}, donc ${b * res} ÷ ${b} = ${res}.` };
  } },
  fractions: { min: 2, max: 5, gen: (r) => {
    const base = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5]][int(r, 0, 5)];
    const k = int(r, 2, 4);
    const [a, b] = base;
    const ok = `${a * k}/${b * k}`;
    const wrong = [`${a * k + 1}/${b * k}`, `${a}/${b * k}`, `${a * k}/${b * k + 1}`, `${a + 1}/${b + 1}`];
    return { q: `Quelle fraction est égale à ${a}/${b} ?`, ok, wrong, explain: `${ok} = ${a}/${b} : on a multiplié le haut et le bas par ${k}.` };
  } },
  'fractions-somme': { min: 3, max: 6, gen: (r) => {
    const d = [4, 5, 6, 8, 10][int(r, 0, 4)];
    const a = int(r, 1, d - 2);
    const b = int(r, 1, d - a - 1);
    const s = a + b;
    const g = gcd(s, d);
    const ok = g > 1 ? `${s / g}/${d / g}` : `${s}/${d}`;
    return { q: `Combien font ${a}/${d} + ${b}/${d} ?`, ok, wrong: [`${s}/${d * 2}`, `${a * b}/${d}`, `${s + 1}/${d}`], explain: `Même dénominateur : on ajoute les numérateurs. ${a} + ${b} = ${s}, donc ${s}/${d}${g > 1 ? ` = ${ok}` : ''}.` };
  } },
  decimaux: { min: 3, max: 5, gen: (r) => {
    const a = int(r, 11, 59) / 10;
    const b = int(r, 105, 395) / 100;
    const s = Math.round((a + b) * 100) / 100;
    return { q: `Combien font ${fmt(a)} + ${fmt(b)} ?`, ok: fmt(s), wrong: [fmt(s + 1), fmt(s - 0.1), fmt(a + b * 10)], explain: `On aligne les virgules : ${fmt(a)} + ${fmt(b)} = ${fmt(s)}.` };
  } },
  aire: { min: 2, max: 5, gen: (r) => {
    const L = int(r, 4, 12);
    const l = int(r, 2, 8);
    return { q: `Quelle est l’aire d’un rectangle de ${L} cm sur ${l} cm ?`, ok: `${L * l} cm²`, wrong: [`${2 * (L + l)} cm²`, `${L + l} cm²`, `${L * l + l} cm²`], explain: `Aire = longueur × largeur = ${L} × ${l} = ${L * l} cm².` };
  } },
  priorites: { min: 4, max: 6, gen: (r) => {
    const a = int(r, 2, 9);
    const b = int(r, 2, 6);
    const c = int(r, 2, 6);
    return { q: `Combien font ${a} + ${b} × ${c} ?`, ok: a + b * c, wrong: [(a + b) * c, a + b + c, a * b + c], explain: `La multiplication passe avant l’addition : ${b} × ${c} = ${b * c}, puis ${a} + ${b * c} = ${a + b * c}.` };
  } },
  pourcentages: { min: 5, max: 7, gen: (r) => {
    const p = [10, 20, 25, 50, 75][int(r, 0, 4)];
    const n = [40, 60, 80, 120, 200][int(r, 0, 4)];
    const ok = (p * n) / 100;
    return { q: `Combien font ${p} % de ${n} ?`, ok, wrong: [ok + 10, n - ok + 5, p + n / 10], explain: `${p} % de ${n} = ${n} × ${p} ÷ 100 = ${ok}.` };
  } },
  relatifs: { min: 5, max: 7, gen: (r) => {
    const a = -int(r, 2, 12);
    const b = int(r, 3, 15);
    return { q: `Combien font (${a}) + ${b} ?`, ok: a + b, wrong: [a - b, -(a + b), b - a], explain: `On part de ${a} et on avance de ${b} : on arrive à ${a + b}.` };
  } },
  equations: { min: 6, max: 7, gen: (r) => {
    const x = int(r, 2, 9);
    const a = int(r, 2, 6);
    const b = int(r, 1, 12);
    return { q: `Résous : ${a}x + ${b} = ${a * x + b}`, ok: `x = ${x}`, wrong: [`x = ${x + 1}`, `x = ${a * x + b - b + a}`, `x = ${x - 1}`], explain: `${a}x = ${a * x + b} − ${b} = ${a * x}, donc x = ${a * x} ÷ ${a} = ${x}.` };
  } },
  puissances: { min: 6, max: 7, gen: (r) => {
    const b = int(r, 2, 5);
    const e = int(r, 2, 4);
    const ok = b ** e;
    return { q: `Combien vaut ${b}${['', '', '²', '³', '⁴'][e]} ?`, ok, wrong: [b * e, ok + b, b ** (e - 1)], explain: `${b}${['', '', '²', '³', '⁴'][e]} = ${Array(e).fill(b).join(' × ')} = ${ok}.` };
  } },
  pythagore: { min: 7, max: 7, gen: (r) => {
    const [a, b, c] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]][int(r, 0, 3)];
    return { q: `Un triangle rectangle a des côtés de ${a} et ${b} cm autour de l’angle droit. Combien mesure l’hypoténuse ?`, ok: `${c} cm`, wrong: [`${a + b} cm`, `${c + 1} cm`, `${b + 1} cm`], explain: `Pythagore : ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}, et √${c * c} = ${c}.` };
  } },
};

/* ---------------- Banques fixes (avec la correction expliquée) ---------------- */

const Q = (lvl, topic, q, ok, wrong, explain) => ({ lvl, topic, q, ok, wrong, explain });

const BANK = {
  francais: [
    Q(1, 'accords', 'Les fleurs sont …', 'jolies', ['jolie', 'jolis', 'joli'], '« Fleurs » est féminin pluriel : jolies prend un e et un s.'),
    Q(1, 'homophones', 'Léa … un chat.', 'a', ['à', 'as', 'ah'], 'On peut dire « Léa avait un chat » : c’est le verbe avoir, sans accent.'),
    Q(1, 'homophones', 'Le ciel … bleu.', 'est', ['et', 'ai', 'es'], 'On peut dire « le ciel était bleu » : c’est le verbe être.'),
    Q(1, 'conjugaison', 'Nous … (chanter) au présent.', 'chantons', ['chantez', 'chantent', 'chante'], 'Avec « nous », le présent se termine par -ons.'),
    Q(1, 'nature', 'Dans « Le chat dort », quel mot est le verbe ?', 'dort', ['chat', 'le', 'aucun'], 'Le verbe dit ce que fait le sujet : le chat dort.'),
    Q(2, 'conjugaison', 'Hier, nous … (finir) nos devoirs.', 'avons fini', ['finissons', 'finirons', 'avons finis'], 'Au passé composé : avoir + participe passé « fini ».'),
    Q(2, 'homophones', 'Il range … jouets.', 'ses', ['ces', 'c’est', 's’est'], 'Ce sont les jouets à lui : « ses » (les siens).'),
    Q(2, 'vocabulaire', 'Quel est le contraire de « rapide » ?', 'lent', ['vite', 'pressé', 'léger'], 'Un antonyme dit le contraire : rapide ↔ lent.'),
    Q(2, 'accords', 'Les enfants sont …', 'partis', ['parti', 'partie', 'partit'], 'Avec être, le participe s’accorde avec le sujet : les enfants → partis.'),
    Q(3, 'conjugaison', 'À l’imparfait : ils … (jouer).', 'jouaient', ['jouèrent', 'jouaient-ils', 'jouent'], 'L’imparfait avec « ils » se termine par -aient.'),
    Q(3, 'homophones', 'Ils donnent … cahiers aux élèves.', 'leurs', ['leur', 'leurres', 'l’heure'], 'Plusieurs cahiers : « leurs » prend un s.'),
    Q(3, 'nature', 'Dans « une très belle maison », quel mot est un adjectif ?', 'belle', ['très', 'une', 'maison'], 'L’adjectif précise le nom : une maison… belle.'),
    Q(3, 'vocabulaire', 'Quel mot est un synonyme de « content » ?', 'joyeux', ['triste', 'fâché', 'calme'], 'Un synonyme veut dire la même chose : content ≈ joyeux.'),
    Q(4, 'conjugaison', 'Au passé simple : il … (prendre) son sac.', 'prit', ['prenait', 'prenit', 'pris'], 'Passé simple de prendre : il prit.'),
    Q(4, 'fonctions', 'Dans « Le chien mange sa pâtée », quel est le COD ?', 'sa pâtée', ['le chien', 'mange', 'aucun'], 'Le chien mange quoi ? sa pâtée : c’est le complément d’objet direct.'),
    Q(4, 'accords', 'Les pommes que j’ai …', 'mangées', ['mangé', 'mangés', 'manger'], 'Avec avoir, le participe s’accorde avec le COD placé avant : les pommes → mangées.'),
    Q(5, 'conjugaison', 'Il faut que tu … (venir).', 'viennes', ['viens', 'viendras', 'venais'], 'Après « il faut que », on emploie le subjonctif : que tu viennes.'),
    Q(5, 'figures', '« Ses yeux sont des étoiles » : quelle figure de style ?', 'Une métaphore', ['Une comparaison', 'Une hyperbole', 'Une répétition'], 'Pas de mot de comparaison (comme) : c’est une métaphore.'),
    Q(5, 'figures', '« Il est fort comme un lion » : quelle figure de style ?', 'Une comparaison', ['Une métaphore', 'Une personnification', 'Un euphémisme'], 'Le mot « comme » relie les deux éléments : c’est une comparaison.'),
    Q(6, 'conjugaison', 'Si j’avais le temps, je … (lire) davantage.', 'lirais', ['lirai', 'lisais', 'lise'], 'Si + imparfait, puis le conditionnel présent : je lirais.'),
    Q(6, 'propositions', 'Dans « Je sais qu’il viendra », « qu’il viendra » est une proposition…', 'subordonnée conjonctive', ['indépendante', 'relative', 'principale'], 'Elle est introduite par la conjonction « que » : subordonnée conjonctive.'),
    Q(7, 'figures', '« Je meurs de faim » : quelle figure de style ?', 'Une hyperbole', ['Une litote', 'Une métaphore', 'Un oxymore'], 'On exagère pour insister : c’est une hyperbole.'),
    Q(7, 'figures', '« Une obscure clarté » : quelle figure de style ?', 'Un oxymore', ['Une antithèse', 'Une hyperbole', 'Une anaphore'], 'Deux mots contraires réunis dans un même groupe : un oxymore.'),
    Q(7, 'voix', 'Mets à la voix passive : « Le chat attrape la souris ».', 'La souris est attrapée par le chat', ['La souris attrape le chat', 'Le chat est attrapé par la souris', 'La souris a attrapé le chat'], 'Le COD devient sujet et on utilise être + participe passé.'),
  ],
  anglais: [
    Q(1, 'vocabulaire', 'Comment dit-on « chien » en anglais ?', 'dog', ['cat', 'bird', 'duck'], '« Dog » veut dire chien. « Cat » veut dire chat.'),
    Q(1, 'couleurs', 'Comment dit-on « vert » en anglais ?', 'green', ['grey', 'blue', 'brown'], 'Green = vert, grey = gris.'),
    Q(1, 'nombres', 'Comment dit-on « douze » en anglais ?', 'twelve', ['twenty', 'two', 'eleven'], 'Twelve = 12, twenty = 20, eleven = 11.'),
    Q(1, 'jours', 'Quel jour vient après Monday ?', 'Tuesday', ['Thursday', 'Sunday', 'Friday'], 'Monday (lundi), puis Tuesday (mardi).'),
    Q(2, 'verbes', '« I … a sister. » (j’ai une sœur)', 'have', ['has', 'am', 'is'], 'Avec « I », on dit « I have ».'),
    Q(2, 'verbes', '« She … ten years old. »', 'is', ['are', 'am', 'has'], 'En anglais, on dit l’âge avec « to be » : she is ten.'),
    Q(2, 'vocabulaire', 'Que veut dire « kitchen » ?', 'la cuisine', ['le jardin', 'la chambre', 'le salon'], 'Kitchen = cuisine, bedroom = chambre.'),
    Q(3, 'present', '« Look! They … football. »', 'are playing', ['plays', 'play', 'is playing'], 'Une action en cours : présent en be + -ing.'),
    Q(3, 'questions', 'Quelle question demande l’heure ?', 'What time is it?', ['How old are you?', 'Where is it?', 'Who is it?'], '« What time is it? » = Quelle heure est-il ?'),
    Q(4, 'preterit', 'Le passé de « go » est…', 'went', ['goed', 'gone', 'goes'], '« Go » est irrégulier : go, went, gone.'),
    Q(4, 'there', '« … two cats in the garden. »', 'There are', ['There is', 'It is', 'They is'], 'Pluriel : there are.'),
    Q(5, 'comparatifs', '« An elephant is … than a dog. »', 'bigger', ['more big', 'biggest', 'big'], 'Adjectif court : big → bigger (on double le g).'),
    Q(5, 'preterit', 'Le passé de « buy » est…', 'bought', ['buyed', 'brought', 'bougth'], 'Buy, bought, bought.'),
    Q(6, 'present-perfect', '« I … never … to London. »', 'have / been', ['has / went', 'did / go', 'am / going'], 'Present perfect : have + participe passé (been).'),
    Q(6, 'modaux', '« You … wear a helmet. » (obligation)', 'must', ['can', 'might', 'would'], '« Must » exprime une obligation.'),
    Q(7, 'conditionnel', '« If I … rich, I would travel. »', 'were', ['am', 'will be', 'be'], 'Hypothèse irréelle : if + were, puis would.'),
    Q(7, 'passif', '« The cake … by my mum yesterday. »', 'was made', ['is made', 'made', 'has make'], 'Passif au passé : was + participe passé.'),
  ],
  hg: [
    Q(1, 'geographie', 'Quelle est la capitale de la France ?', 'Paris', ['Lyon', 'Marseille', 'Bordeaux'], 'Paris est la capitale de la France.'),
    Q(1, 'geographie', 'Sur quel continent se trouve la France ?', 'L’Europe', ['L’Afrique', 'L’Asie', 'L’Amérique'], 'La France est en Europe de l’Ouest.'),
    Q(1, 'histoire', 'Qui vivait dans les grottes et peignait sur les parois ?', 'Les hommes préhistoriques', ['Les Romains', 'Les chevaliers', 'Les pharaons'], 'Les peintures de Lascaux datent de la Préhistoire.'),
    Q(2, 'geographie', 'Quel est le plus long fleuve de France ?', 'La Loire', ['La Seine', 'Le Rhône', 'La Garonne'], 'La Loire mesure environ 1 000 km.'),
    Q(2, 'histoire', 'Qui fut le chef gaulois face à Jules César ?', 'Vercingétorix', ['Charlemagne', 'Clovis', 'Astérix'], 'Vercingétorix a affronté César à Alésia en 52 av. J.-C.'),
    Q(2, 'capitales', 'Quelle est la capitale de l’Espagne ?', 'Madrid', ['Barcelone', 'Lisbonne', 'Séville'], 'Madrid est la capitale de l’Espagne.'),
    Q(3, 'capitales', 'Quelle est la capitale de l’Italie ?', 'Rome', ['Milan', 'Venise', 'Naples'], 'Rome est la capitale de l’Italie.'),
    Q(3, 'capitales', 'Quelle est la capitale de l’Allemagne ?', 'Berlin', ['Munich', 'Vienne', 'Francfort'], 'Berlin est la capitale de l’Allemagne.'),
    Q(3, 'histoire', 'En quelle année commence la Révolution française ?', '1789', ['1515', '1914', '1848'], 'Le 14 juillet 1789, la Bastille est prise.'),
    Q(3, 'histoire', 'Quel roi était surnommé le Roi-Soleil ?', 'Louis XIV', ['Louis XVI', 'Henri IV', 'François Ier'], 'Louis XIV a fait construire Versailles.'),
    Q(3, 'capitales', 'Quelle est la capitale du Maroc ?', 'Rabat', ['Casablanca', 'Marrakech', 'Tunis'], 'Rabat est la capitale ; Casablanca est la plus grande ville.'),
    Q(4, 'capitales', 'Quelle est la capitale du Royaume-Uni ?', 'Londres', ['Dublin', 'Édimbourg', 'Manchester'], 'Londres est la capitale du Royaume-Uni.'),
    Q(4, 'capitales', 'Quelle est la capitale de la Belgique ?', 'Bruxelles', ['Anvers', 'Liège', 'Amsterdam'], 'Bruxelles est aussi le siège de nombreuses institutions européennes.'),
    Q(4, 'histoire', 'Quelle civilisation a construit les pyramides de Gizeh ?', 'L’Égypte ancienne', ['La Grèce', 'Rome', 'Les Mayas'], 'Les pyramides de Gizeh ont plus de 4 500 ans.'),
    Q(4, 'geographie', 'Quel est le plus grand océan du monde ?', 'Le Pacifique', ['L’Atlantique', 'L’Indien', 'L’Arctique'], 'Le Pacifique couvre près d’un tiers de la Terre.'),
    Q(5, 'histoire', 'Qui fut couronné empereur en l’an 800 ?', 'Charlemagne', ['Clovis', 'Napoléon', 'Hugues Capet'], 'Charlemagne est couronné à Rome en 800.'),
    Q(5, 'capitales', 'Quelle est la capitale du Portugal ?', 'Lisbonne', ['Porto', 'Madrid', 'Séville'], 'Lisbonne est la capitale du Portugal.'),
    Q(5, 'histoire', 'Quel navigateur atteint l’Amérique en 1492 ?', 'Christophe Colomb', ['Magellan', 'Vasco de Gama', 'Jacques Cartier'], 'Colomb pensait arriver aux Indes.'),
    Q(6, 'histoire', 'En quelle année commence la Première Guerre mondiale ?', '1914', ['1870', '1939', '1918'], 'Elle dure de 1914 à 1918.'),
    Q(6, 'capitales', 'Quelle est la capitale du Canada ?', 'Ottawa', ['Toronto', 'Montréal', 'Vancouver'], 'Ottawa, en Ontario, est la capitale.'),
    Q(7, 'histoire', 'En quelle année la Seconde Guerre mondiale se termine-t-elle en Europe ?', '1945', ['1944', '1918', '1950'], 'L’Allemagne capitule le 8 mai 1945.'),
    Q(7, 'histoire', 'En quelle année la Ve République est-elle fondée ?', '1958', ['1945', '1968', '1981'], 'La Constitution de la Ve République date de 1958.'),
    Q(7, 'geographie', 'Combien de pays font partie de l’Union européenne (2026) ?', '27', ['15', '30', '12'], 'Depuis le départ du Royaume-Uni, l’UE compte 27 pays.'),
  ],
  sciences: [
    Q(1, 'vivant', 'Que mange un herbivore ?', 'Des plantes', ['De la viande', 'Des insectes', 'Du poisson'], 'Un herbivore se nourrit de végétaux.'),
    Q(1, 'matiere', 'Sous quelle forme est l’eau dans un glaçon ?', 'Solide', ['Liquide', 'Gazeuse', 'Aucune'], 'La glace, c’est de l’eau à l’état solide.'),
    Q(1, 'planetes', 'Quelle planète habitons-nous ?', 'La Terre', ['Mars', 'Vénus', 'Jupiter'], 'Nous vivons sur la Terre, troisième planète du système solaire.'),
    Q(2, 'planetes', 'Quelle est la planète la plus proche du Soleil ?', 'Mercure', ['Vénus', 'Mars', 'La Terre'], 'Mercure est la plus proche du Soleil.'),
    Q(2, 'planetes', 'Quelle planète est surnommée la planète rouge ?', 'Mars', ['Jupiter', 'Vénus', 'Saturne'], 'Le sol de Mars contient beaucoup d’oxyde de fer : il est rouge.'),
    Q(2, 'corps', 'Quel organe pompe le sang dans le corps ?', 'Le cœur', ['Les poumons', 'L’estomac', 'Le foie'], 'Le cœur est une pompe qui fait circuler le sang.'),
    Q(2, 'matiere', 'À quelle température l’eau gèle-t-elle ?', '0 °C', ['10 °C', '100 °C', '−20 °C'], 'L’eau pure gèle à 0 °C et bout à 100 °C.'),
    Q(3, 'planetes', 'Quelle est la plus grande planète du système solaire ?', 'Jupiter', ['Saturne', 'La Terre', 'Neptune'], 'Jupiter est une géante gazeuse, la plus grande de toutes.'),
    Q(3, 'planetes', 'De quoi sont faits les anneaux de Saturne ?', 'De glace et de cailloux', ['De gaz', 'De feu', 'De sable'], 'Ils sont faits de morceaux de glace et de roche.'),
    Q(3, 'vivant', 'De quoi une plante a-t-elle besoin pour fabriquer sa nourriture ?', 'De lumière', ['De nuit', 'De sel', 'De bruit'], 'Grâce à la lumière, la plante fabrique sa matière : c’est la photosynthèse.'),
    Q(3, 'planetes', 'Combien de planètes compte le système solaire ?', '8', ['9', '7', '12'], 'Depuis 2006, Pluton est une planète naine : il en reste 8.'),
    Q(4, 'electricite', 'Quel matériau conduit l’électricité ?', 'Le cuivre', ['Le bois', 'Le plastique', 'Le verre'], 'Les métaux comme le cuivre sont conducteurs.'),
    Q(4, 'vivant', 'Comment s’appelle la plus petite unité du vivant ?', 'La cellule', ['L’atome', 'L’organe', 'Le tissu'], 'Tous les êtres vivants sont faits de cellules.'),
    Q(5, 'matiere', 'Le passage de l’état liquide à l’état gazeux s’appelle…', 'La vaporisation', ['La fusion', 'La solidification', 'La condensation'], 'Liquide → gaz : vaporisation.'),
    Q(5, 'terre', 'Comment s’appelle la couche de gaz qui entoure la Terre ?', 'L’atmosphère', ['La croûte', 'Le manteau', 'L’hydrosphère'], 'L’atmosphère nous protège et contient l’air que l’on respire.'),
    Q(6, 'chimie', 'Quelle est la formule de l’eau ?', 'H₂O', ['CO₂', 'O₂', 'NaCl'], 'Deux atomes d’hydrogène et un atome d’oxygène.'),
    Q(6, 'physique', 'Quelle est l’unité de la tension électrique ?', 'Le volt', ['L’ampère', 'Le watt', 'L’ohm'], 'La tension se mesure en volts (V).'),
    Q(7, 'physique', 'Quelle est la vitesse de la lumière dans le vide (environ) ?', '300 000 km/s', ['300 km/h', '3 000 km/s', '30 000 km/h'], 'La lumière parcourt environ 300 000 km chaque seconde.'),
    Q(7, 'vivant', 'Où se trouve l’ADN dans une cellule animale ?', 'Dans le noyau', ['Dans la membrane', 'Dans le sang', 'Dans les poumons'], 'L’ADN est rangé dans le noyau, sous forme de chromosomes.'),
  ],
  logique: [
    Q(1, 'intrus', 'Quel est l’intrus ? pomme, poire, carotte, banane', 'carotte', ['pomme', 'poire', 'banane'], 'La carotte est un légume ; les autres sont des fruits.'),
    Q(2, 'enigmes', 'Le père de Léa a 3 filles : Lili, Lola et… ?', 'Léa', ['Lulu', 'Lina', 'On ne sait pas'], 'Relis bien : c’est le père de Léa !'),
    Q(3, 'enigmes', 'Combien de mois ont 28 jours ?', '12', ['1', '2', '6'], 'Tous les mois ont au moins 28 jours.'),
    Q(4, 'enigmes', 'Si 3 chats attrapent 3 souris en 3 minutes, combien de chats pour 100 souris en 100 minutes ?', '3', ['100', '33', '9'], 'Chaque chat attrape une souris en 3 minutes : 3 chats suffisent.'),
    Q(5, 'enigmes', 'Une brique pèse 1 kg plus une demi-brique. Combien pèse une brique ?', '2 kg', ['1,5 kg', '1 kg', '3 kg'], 'La demi-brique pèse 1 kg, donc la brique entière pèse 2 kg.'),
  ],
};

// Suites logiques générées.
function suite(r, lvl) {
  const kind = int(r, 0, lvl >= 4 ? 2 : 1);
  if (kind === 2) {
    const start = int(r, 1, 4);
    const f = int(r, 2, 3);
    const seq = [0, 1, 2, 3].map((i) => start * f ** i);
    const ok = start * f ** 4;
    return { q: `Quel nombre vient après : ${seq.join(', ')} ?`, ok, wrong: [ok + f, seq[3] + f, ok - start], explain: `Chaque nombre est multiplié par ${f} : ${seq[3]} × ${f} = ${ok}.`, topic: 'suites' };
  }
  const step = int(r, 2, 3 + lvl) * (kind ? -1 : 1);
  const start = kind ? int(r, 60, 99) : int(r, 1, 20);
  const seq = [0, 1, 2, 3].map((i) => start + i * step);
  const ok = start + 4 * step;
  return { q: `Quel nombre vient après : ${seq.join(', ')} ?`, ok, wrong: [ok + 1, ok - step, ok + step], explain: `On ${step > 0 ? 'ajoute' : 'enlève'} ${Math.abs(step)} à chaque fois : ${seq[3]} ${step > 0 ? '+' : '−'} ${Math.abs(step)} = ${ok}.`, topic: 'suites' };
}

/**
 * Questions d'une partie : adaptées au niveau (± 1), mélangées de façon reproductible.
 * topic permet de cibler une leçon (« fractions », « capitales », « planètes »…).
 */
function makeQuestions({ subject, level = 3, n = 10, seed = Date.now(), topic }) {
  const r = seededRandom(seed);
  const out = [];
  const seen = new Set();
  const lvl = Math.max(1, Math.min(7, level));
  for (let tries = 0; out.length < n && tries < n * 12; tries++) {
    let item;
    if (subject === 'maths') {
      let gens = Object.entries(MATHS).filter(([, g]) => lvl >= g.min - 1 && lvl <= g.max + 1);
      if (topic) {
        const t = gens.filter(([k]) => k.startsWith(topic) || topic.startsWith(k.split('-')[0]));
        if (t.length) gens = t;
      }
      const [key, g] = gens[int(r, 0, gens.length - 1)];
      item = { ...g.gen(r), topic: key };
    } else if (subject === 'logique' && r() < 0.6) {
      item = suite(r, lvl);
    } else {
      let pool = (BANK[subject] || BANK.sciences).filter((x) => Math.abs(x.lvl - lvl) <= 1 || (x.lvl < lvl && tries > n * 4));
      if (topic) {
        const t = (BANK[subject] || []).filter((x) => x.topic === topic && x.lvl <= lvl + 1);
        if (t.length) pool = t;
      }
      if (!pool.length) pool = BANK[subject] || BANK.sciences;
      item = pool[int(r, 0, pool.length - 1)];
    }
    if (seen.has(item.q) && tries < n * 10) continue;
    seen.add(item.q);
    out.push(build(r, { ...item, subject }));
  }
  return out;
}

// Mots-clés d'une leçon → notion ciblée par le quiz de Tiloo.
const LESSON_TOPICS = [
  [/fraction/i, 'maths', 'fractions'], [/multipli|table/i, 'maths', 'multiplication'], [/division/i, 'maths', 'division'],
  [/d[ée]cima/i, 'maths', 'decimaux'], [/aire|p[ée]rim/i, 'maths', 'aire'], [/pourcent/i, 'maths', 'pourcentages'],
  [/[ée]quation/i, 'maths', 'equations'], [/puissance/i, 'maths', 'puissances'], [/pythagore/i, 'maths', 'pythagore'], [/relatif/i, 'maths', 'relatifs'],
  [/conjug|pr[ée]sent|imparfait|pass[ée]/i, 'francais', 'conjugaison'], [/accord/i, 'francais', 'accords'], [/homophone/i, 'francais', 'homophones'],
  [/figure|m[ée]taphore|comparaison/i, 'francais', 'figures'], [/capitale/i, 'hg', 'capitales'], [/r[ée]volution|roi|guerre|histoire/i, 'hg', 'histoire'],
  [/plan[èe]te|syst[èe]me solaire|espace/i, 'sciences', 'planetes'], [/corps|c[œoe]ur/i, 'sciences', 'corps'], [/[ée]lectri/i, 'sciences', 'electricite'],
  [/[ée]tat|eau|mati[èe]re/i, 'sciences', 'matiere'], [/preterit|irr[ée]gulier/i, 'anglais', 'preterit'],
];

function lessonQuiz({ subject, title = '', grade, n = 5, seed }) {
  const hit = LESSON_TOPICS.find(([rx]) => rx.test(title));
  const s = subject || hit?.[1] || 'maths';
  const topic = hit && hit[1] === s ? hit[2] : undefined;
  return makeQuestions({ subject: s, level: levelOf(grade), n, seed: seed || Date.now(), topic });
}

// Devinettes sonores de Tiloo (le son est généré par le serveur).
const RIDDLES = [
  { key: 'baleine', answer: 'Une baleine', options: ['Un dauphin', 'Un loup', 'Une baleine', 'Un hibou'], hint: 'Il vit dans la mer et il est très grand.' },
  { key: 'hibou', answer: 'Un hibou', options: ['Un hibou', 'Un coq', 'Un chat', 'Une vache'], hint: 'Il ne sort que la nuit et tourne la tête presque en entier.' },
  { key: 'loup', answer: 'Un loup', options: ['Un chien', 'Un loup', 'Un lion', 'Un cheval'], hint: 'Il hurle à la lune et vit en meute.' },
];

module.exports = { GRADES, SUBJECTS, levelOf, makeQuestions, lessonQuiz, RIDDLES };
