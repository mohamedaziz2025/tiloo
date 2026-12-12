// Catalogues statiques partagés avec l'app (boutique, jeux, missions, défis, quêtes).

const THEMES = [
  { key: 'sciences', label: 'Sciences', emoji: '🔬', color: '#1FB5C9' },
  { key: 'espace', label: 'Espace', emoji: '🪐', color: '#5B47D6' },
  { key: 'animaux', label: 'Animaux', emoji: '🦊', color: '#2FCB8B' },
  { key: 'histoire', label: 'Histoire', emoji: '🏰', color: '#C2410C' },
  { key: 'geographie', label: 'Géographie', emoji: '🌍', color: '#0B7285' },
  { key: 'langues', label: 'Langues', emoji: '💬', color: '#8C7BF7' },
  { key: 'maths', label: 'Maths', emoji: '➗', color: '#FF7A45' },
  { key: 'bricolage', label: 'Bricolage', emoji: '🛠️', color: '#B26B00' },
  { key: 'sport', label: 'Sport', emoji: '⚽', color: '#1F8A5A' },
  { key: 'cuisine', label: 'Cuisine', emoji: '🧁', color: '#D92D3A' },
  { key: 'nature', label: 'Nature', emoji: '🌿', color: '#0F7B53' },
];

const PASSIONS = [
  { key: 'animaux', label: 'Les animaux', emoji: '🐼' },
  { key: 'espace', label: 'L’espace', emoji: '🚀' },
  { key: 'foot', label: 'Le foot', emoji: '⚽' },
  { key: 'dessin', label: 'Le dessin', emoji: '🎨' },
  { key: 'musique', label: 'La musique', emoji: '🎵' },
  { key: 'dinosaures', label: 'Les dinosaures', emoji: '🦕' },
  { key: 'cuisine', label: 'La cuisine', emoji: '🍪' },
  { key: 'nature', label: 'La nature', emoji: '🌳' },
  { key: 'magie', label: 'La magie', emoji: '🎩' },
  { key: 'lecture', label: 'Les histoires', emoji: '📚' },
  { key: 'sciences', label: 'Les expériences', emoji: '🧪' },
  { key: 'danse', label: 'La danse', emoji: '💃' },
];

const GRADES = ['CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];

const GAMES = [
  { key: 'calcul', title: 'Calcul éclair', subject: 'maths', subjectLabel: 'Calcul mental', color: '#FF7A45', dark: '#C2410C', emoji: '➕', rule: 'Trouve le bon résultat le plus vite possible.', minutes: 3, passions: ['sciences'] },
  { key: 'memoire', title: 'Mémoire des planètes', subject: 'memoire', subjectLabel: 'Mémoire', color: '#8C7BF7', dark: '#5B47D6', emoji: '🪐', rule: 'Retourne les cartes et retrouve les paires.', minutes: 3, passions: ['espace'] },
  { key: 'orthographe', title: 'Le bon mot', subject: 'francais', subjectLabel: 'Orthographe', color: '#1FB5C9', dark: '#0B7285', emoji: '✏️', rule: 'Choisis le mot bien écrit.', minutes: 3, passions: ['lecture'] },
  { key: 'lecture', title: 'Petites histoires', subject: 'francais', subjectLabel: 'Lecture', color: '#2FCB8B', dark: '#0F7B53', emoji: '📖', rule: 'Lis la phrase et réponds à la question.', minutes: 4, passions: ['lecture'] },
  { key: 'logique', title: 'La suite logique', subject: 'logique', subjectLabel: 'Logique', color: '#FFC933', dark: '#8A6100', emoji: '🧩', rule: 'Trouve ce qui vient après.', minutes: 3, passions: ['magie'] },
  { key: 'culture', title: 'Le grand quiz', subject: 'culture', subjectLabel: 'Culture générale', color: '#1E2240', dark: '#0B0D1F', emoji: '💡', rule: 'Réponds aux questions sur le monde.', minutes: 4, passions: ['animaux', 'dinosaures', 'nature'] },
  { key: 'geo', title: 'Tour du monde', subject: 'geographie', subjectLabel: 'Géographie', color: '#0B7285', dark: '#0B4F5C', emoji: '🌍', rule: 'Retrouve les pays, les capitales et les continents.', minutes: 4, passions: ['nature'] },
  { key: 'anglais', title: 'Hello Tiloo', subject: 'anglais', subjectLabel: 'Anglais', color: '#D92D3A', dark: '#9E1C27', emoji: '🇬🇧', rule: 'Trouve le mot anglais qui va avec l’image.', minutes: 3, passions: ['musique'] },
];

// Missions « Maison » : un modèle prêt en un appui, avec ses étapes.
const MISSION_TEMPLATES = [
  { key: 'chambre', label: 'Chambre', title: 'Ranger ta chambre', icon: 'bed', stars: 30, proof: 'photo', proofText: 'une photo de ta chambre', steps: ['Ranger les jouets dans le bac', 'Faire ton lit', 'Mettre le linge sale au panier'] },
  { key: 'table', label: 'Table', title: 'Mettre la table', icon: 'utensils', stars: 10, proof: 'none', steps: ['Les assiettes', 'Les couverts et les verres', 'L’eau et le pain'] },
  { key: 'devoirs', label: 'Devoirs', title: 'Faire tes devoirs', icon: 'book', stars: 20, proof: 'photo', proofText: 'une photo de ton cahier', steps: ['Sortir ton cahier de textes', 'Faire les exercices du jour', 'Ranger ton cartable'] },
  { key: 'lecture', label: 'Lecture', title: 'Lire 15 minutes', icon: 'read', stars: 20, proof: 'none', steps: ['Choisir un livre', 'Lire 15 minutes au calme'] },
  { key: 'douche', label: 'Douche', title: 'Prendre ta douche', icon: 'shower', stars: 10, proof: 'none', steps: ['Douche', 'Pyjama', 'Serviette étendue'] },
  { key: 'vaisselle', label: 'Vaisselle', title: 'Vider le lave-vaisselle', icon: 'utensils', stars: 15, proof: 'none', steps: ['Les assiettes', 'Les verres', 'Les couverts'] },
  { key: 'animal', label: 'Animal', title: 'Nourrir le chat', icon: 'paw', stars: 10, proof: 'none', steps: ['Remplir la gamelle', 'Changer l’eau'] },
  { key: 'sac', label: 'Sac', title: 'Préparer ton sac', icon: 'backpack', stars: 15, proof: 'photo', proofText: 'une photo de ton sac', steps: ['Vérifier l’emploi du temps', 'Mettre les cahiers du jour', 'Trousse complète'] },
  { key: 'autre', label: 'Autre', title: 'Une mission spéciale', icon: 'star', stars: 20, proof: 'none', steps: [] },
];

const SHOP = [
  // Tiloo
  { id: 'hat-pirate', cat: 'tiloo', slot: 'tilooHat', name: 'Chapeau de pirate', emoji: '🏴‍☠️', price: 60 },
  { id: 'hat-crown', cat: 'tiloo', slot: 'tilooHat', name: 'Couronne', emoji: '👑', price: 120 },
  { id: 'hat-cap', cat: 'tiloo', slot: 'tilooHat', name: 'Casquette', emoji: '🧢', price: 40 },
  { id: 'hat-party', cat: 'tiloo', slot: 'tilooHat', name: 'Chapeau de fête', emoji: '🥳', price: 50 },
  { id: 'scarf-red', cat: 'tiloo', slot: 'tilooScarf', name: 'Écharpe rouge', emoji: '🧣', price: 30 },
  { id: 'scarf-lagon', cat: 'tiloo', slot: 'tilooScarf', name: 'Écharpe lagon', emoji: '🧣', price: 30 },
  { id: 'glasses-round', cat: 'tiloo', slot: 'tilooGlasses', name: 'Lunettes rondes', emoji: '👓', price: 35 },
  { id: 'glasses-sun', cat: 'tiloo', slot: 'tilooGlasses', name: 'Lunettes de soleil', emoji: '🕶️', price: 45 },
  { id: 'buddy-star', cat: 'tiloo', slot: 'tilooBuddy', name: 'Petite étoile', emoji: '⭐', price: 80 },
  { id: 'buddy-fish', cat: 'tiloo', slot: 'tilooBuddy', name: 'Poisson rouge', emoji: '🐠', price: 90 },
  { id: 'buddy-cat', cat: 'tiloo', slot: 'tilooBuddy', name: 'Chaton', emoji: '🐱', price: 110 },
  // Avatar
  { id: 'outfit-astro', cat: 'avatar', slot: 'outfit', name: 'Tenue d’astronaute', emoji: '🧑‍🚀', price: 100, color: '#E3E5EE' },
  { id: 'outfit-hero', cat: 'avatar', slot: 'outfit', name: 'Cape de super-héros', emoji: '🦸', price: 90, color: '#D92D3A' },
  { id: 'outfit-explorer', cat: 'avatar', slot: 'outfit', name: 'Tenue d’explorateur', emoji: '🧭', price: 70, color: '#B26B00' },
  { id: 'outfit-sport', cat: 'avatar', slot: 'outfit', name: 'Maillot de sport', emoji: '🏃', price: 50, color: '#2FCB8B' },
  { id: 'outfit-artist', cat: 'avatar', slot: 'outfit', name: 'Blouse d’artiste', emoji: '🎨', price: 60, color: '#8C7BF7' },
  // Maison de Tiloo
  { id: 'decor-bed', cat: 'decor', name: 'Lit douillet', emoji: '🛏️', price: 40 },
  { id: 'decor-plant', cat: 'decor', name: 'Plante verte', emoji: '🪴', price: 20 },
  { id: 'decor-lamp', cat: 'decor', name: 'Lampe étoile', emoji: '💡', price: 25 },
  { id: 'decor-books', cat: 'decor', name: 'Bibliothèque', emoji: '📚', price: 35 },
  { id: 'decor-telescope', cat: 'decor', name: 'Télescope', emoji: '🔭', price: 70 },
  { id: 'decor-aquarium', cat: 'decor', name: 'Aquarium', emoji: '🐟', price: 60 },
  { id: 'decor-painting', cat: 'decor', name: 'Tableau', emoji: '🖼️', price: 30 },
  { id: 'decor-ball', cat: 'decor', name: 'Ballon', emoji: '⚽', price: 15 },
  { id: 'decor-rocket', cat: 'decor', name: 'Fusée en carton', emoji: '🚀', price: 80 },
  { id: 'decor-piano', cat: 'decor', name: 'Petit piano', emoji: '🎹', price: 90 },
];

const CHALLENGE_TYPES = [
  { kind: 'quiz', label: 'Quiz', emoji: '❓', color: '#1FB5C9', instruction: 'Réponds à 5 questions. Celui qui en trouve le plus gagne !' },
  { kind: 'timed', label: 'Jeu chrono', emoji: '⏱️', color: '#FF7A45', instruction: 'Fais le plus de calculs en une minute.' },
  { kind: 'drawing', label: 'Dessin', emoji: '🎨', color: '#8C7BF7', instruction: 'Dessine sur le thème du défi et envoie ton dessin.' },
  { kind: 'sport', label: 'Défi sportif', emoji: '🤸', color: '#2FCB8B', instruction: 'Fais 10 sauts de grenouille, puis appuie sur « C’est fait ».' },
  { kind: 'creative', label: 'Défi créatif', emoji: '✂️', color: '#FFC933', instruction: 'Construis quelque chose avec ce que tu trouves et prends-le en photo.' },
  { kind: 'irl', label: 'Dans la vraie vie', emoji: '📸', color: '#C2410C', instruction: 'Trouve un objet rond dans la maison et prends-le en photo.' },
  { kind: 'audio', label: 'Devinette', emoji: '👂', color: '#5B47D6', instruction: 'Écoute la devinette et trouve la réponse.' },
];

const DAILY_CHALLENGES = [
  { kind: 'audio', title: 'Quel animal fait ce bruit ?', instruction: 'Écoute bien : « Meuuuh, meuuuh ! » Quel animal fait ce bruit ?', audio: { riddle: 'Meuuuh, meuuuh ! Quel animal fait ce bruit ?', answer: 'La vache', options: ['La vache', 'Le chat', 'Le lion'] } },
  { kind: 'drawing', title: 'Dessine une planète inventée', instruction: 'Invente une planète : sa couleur, ses anneaux, ses habitants. Dessine-la !' },
  { kind: 'audio', title: 'La devinette du jour', instruction: 'Je suis jaune, je brille le jour et je me couche le soir. Qui suis-je ?', audio: { riddle: 'Je suis jaune, je brille le jour et je me couche le soir. Qui suis-je ?', answer: 'Le soleil', options: ['La lune', 'Le soleil', 'Une banane'] } },
  { kind: 'quiz', title: 'Quiz des planètes', instruction: '5 questions sur l’espace. Prêt à décoller ?', game: 'culture' },
  { kind: 'sport', title: 'Le défi kangourou', instruction: 'Fais 10 sauts de kangourou sans tomber, puis appuie sur « C’est fait ».' },
  { kind: 'irl', title: 'Chasse aux couleurs', instruction: 'Trouve 3 objets verts dans ta maison et prends-les en photo ensemble.' },
  { kind: 'audio', title: 'Qui fait ce bruit ?', instruction: 'Écoute : « Cocorico ! » Qui chante comme ça le matin ?', audio: { riddle: 'Cocorico ! Qui chante comme ça le matin ?', answer: 'Le coq', options: ['Le canard', 'Le coq', 'Le chien'] } },
  { kind: 'timed', title: 'Calcul éclair', instruction: 'Un maximum de calculs en une minute !', game: 'calcul' },
  { kind: 'creative', title: 'La tour la plus haute', instruction: 'Construis la tour la plus haute possible avec des objets de la maison.' },
  { kind: 'audio', title: 'Devine le son de la mer', instruction: 'Écoute : « Chhhh… chhhh… » Où es-tu ?', audio: { riddle: 'Chhhh… chhhh… Les vagues arrivent. Où es-tu ?', answer: 'À la mer', options: ['À la montagne', 'À la mer', 'En ville'] } },
];

const QUESTS = [
  { key: 'read', title: 'Lisez 3 histoires ensemble', icon: 'book', target: 3, manual: true },
  { key: 'games', title: 'Jouez 10 parties', icon: 'game', target: 10 },
  { key: 'missions', title: 'Réussissez 4 missions', icon: 'bag', target: 4 },
  { key: 'challenges', title: 'Relevez 3 défis', icon: 'trophy', target: 3 },
  { key: 'learn', title: 'Apprenez 15 choses', icon: 'spark', target: 15 },
];

const STICKERS = ['tiloo-hello', 'tiloo-love', 'tiloo-wow', 'tiloo-lol', 'tiloo-bravo', 'tiloo-sleep', 'star', 'rocket', 'heart', 'rainbow', 'pizza', 'cat'];
const REACTIONS = ['😍', '😂', '🤩', '👏', '🤔', '🚀'];

const OFFSCREEN_IDEAS = [
  'Dessine ta planète inventée sur du papier.',
  'Construis une cabane avec des coussins.',
  'Raconte à quelqu’un ce que tu as appris aujourd’hui.',
  'Fais un spectacle de marionnettes avec des chaussettes.',
  'Observe le ciel ce soir et compte les étoiles.',
  'Prépare un goûter avec un adulte.',
  'Invente une chanson sur ton animal préféré.',
];

const CREATE_IDEAS = [
  { key: 'defi', title: 'Relève le défi du jour', emoji: '🏆', color: '#1E2240' },
  { key: 'experience', title: 'Montre une expérience', emoji: '🧪', color: '#1FB5C9' },
  { key: 'dessin', title: 'Filme ton dessin', emoji: '🎨', color: '#8C7BF7' },
  { key: 'magie', title: 'Fais un tour de magie', emoji: '🎩', color: '#FF7A45' },
  { key: 'recette', title: 'Partage une recette', emoji: '🧁', color: '#2FCB8B' },
];

const MUSIC = [
  { key: 'joyeux', label: 'Joyeux', emoji: '😄', color: '#FFC933' },
  { key: 'calme', label: 'Calme', emoji: '🌙', color: '#8C7BF7' },
  { key: 'aventure', label: 'Aventure', emoji: '🗺️', color: '#2FCB8B' },
  { key: 'drole', label: 'Drôle', emoji: '🤪', color: '#FF7A45' },
];

const REFUSAL_NOTES = [
  'On ne montre pas notre maison, on en refait une ?',
  'On ne dit pas son nom de famille, tu la refais ?',
  'L’image est un peu sombre, on essaie à la lumière ?',
  'On garde cette vidéo pour la famille, d’accord ?',
  'Super idée ! On la refait ensemble ce week-end ?',
];

module.exports = {
  THEMES, PASSIONS, GRADES, GAMES, MISSION_TEMPLATES, SHOP, CHALLENGE_TYPES, DAILY_CHALLENGES, QUESTS,
  STICKERS, REACTIONS, OFFSCREEN_IDEAS, CREATE_IDEAS, MUSIC, REFUSAL_NOTES,
};
