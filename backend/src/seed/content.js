// Contenus éditoriaux de départ : vidéos Tiloo, conseils, cercles de parents.

const VIDEOS = [
  {
    slug: 'saturne', title: 'Pourquoi Saturne a des anneaux ?', theme: 'espace', color: '#1E2240', accent: '#FFC933', emoji: '🪐', ageMin: 6, ageMax: 12,
    captions: ['Saturne est une planète géante.', 'Autour d’elle tournent des anneaux.', 'Ils sont faits de glace et de petits cailloux !'],
    fact: 'Les anneaux de Saturne sont faits de glace et de petits cailloux.',
    action: { kind: 'quiz', question: 'De quoi sont faits les anneaux de Saturne ?', options: [{ label: 'Glace et cailloux', emoji: '🧊', correct: true }, { label: 'Chocolat', emoji: '🍫' }, { label: 'Nuages', emoji: '☁️' }] },
  },
  {
    slug: 'girafe', title: 'Comment dort la girafe ?', theme: 'animaux', color: '#2FCB8B', accent: '#1E2240', emoji: '🦒', ageMin: 6, ageMax: 12,
    captions: ['La girafe est très grande.', 'Elle dort souvent debout !', 'À peine 30 minutes par jour.'],
    fact: 'La girafe dort à peine 30 minutes par jour, souvent debout.',
  },
  {
    slug: 'ciel-bleu', title: 'Pourquoi le ciel est bleu ?', theme: 'sciences', color: '#1FB5C9', accent: '#1E2240', emoji: '☀️', ageMin: 7, ageMax: 12,
    captions: ['La lumière du soleil a toutes les couleurs.', 'Le bleu rebondit partout dans l’air.', 'Alors on voit le ciel tout bleu !'],
    fact: 'La lumière bleue du soleil rebondit partout dans l’air : le ciel paraît bleu.',
    action: { kind: 'home', text: 'Essaie à la maison : mets une goutte de lait dans un verre d’eau et éclaire-le avec une lampe. Tu vois la couleur changer ?' },
  },
  {
    slug: 'pyramides', title: 'Les pyramides d’Égypte', theme: 'histoire', color: '#FFC933', accent: '#1E2240', emoji: '🏜️', ageMin: 7, ageMax: 12,
    captions: ['Les pyramides sont en Égypte.', 'Elles ont été construites en pierre.', 'Elles ont plus de 4 500 ans !'],
    fact: 'Les pyramides d’Égypte ont plus de 4 500 ans.',
  },
  {
    slug: 'nil', title: 'Le plus long fleuve du monde', theme: 'geographie', color: '#0B7285', accent: '#FFFFFF', emoji: '🌊', ageMin: 8, ageMax: 12,
    captions: ['Le Nil coule en Afrique.', 'L’Amazone coule en Amérique du Sud.', 'Les deux se disputent le titre !'],
    fact: 'Le Nil et l’Amazone se disputent le titre de plus long fleuve du monde.',
    action: { kind: 'quiz', question: 'Sur quel continent coule le Nil ?', options: [{ label: 'Afrique', emoji: '🌍', correct: true }, { label: 'Europe', emoji: '🏰' }, { label: 'Antarctique', emoji: '🐧' }] },
  },
  {
    slug: 'one-two-three', title: 'Compter en anglais', theme: 'langues', color: '#8C7BF7', accent: '#1E2240', emoji: '🔢', ageMin: 6, ageMax: 10,
    captions: ['One, two, three !', 'Four, five, six !', 'Tu sais compter en anglais !'],
    fact: 'One, two, three : on compte en anglais !',
    action: { kind: 'challenge', text: 'Relève le défi en vidéo : compte jusqu’à 10 en anglais !' },
  },
  {
    slug: 'zero', title: 'Qui a inventé le zéro ?', theme: 'maths', color: '#FF7A45', accent: '#1E2240', emoji: '0️⃣', ageMin: 8, ageMax: 12,
    captions: ['Le zéro veut dire « rien ».', 'Il a été inventé en Inde.', 'Sans lui, pas de 10 ni de 100 !'],
    fact: 'Le zéro a été inventé en Inde il y a très longtemps.',
  },
  {
    slug: 'bateau', title: 'Fabrique un bateau en papier', theme: 'bricolage', color: '#B26B00', accent: '#FFFFFF', emoji: '⛵', ageMin: 6, ageMax: 12,
    captions: ['Prends une feuille.', 'Plie-la en deux, puis en triangle.', 'Ouvre le chapeau : c’est un bateau !'],
    fact: 'Avec une feuille pliée, on peut fabriquer un bateau qui flotte.',
    action: { kind: 'home', text: 'Essaie à la maison : fabrique ton bateau et fais-le flotter dans le lavabo avec un adulte.' },
  },
  {
    slug: 'transpirer', title: 'Pourquoi on transpire ?', theme: 'sport', color: '#1F8A5A', accent: '#FFFFFF', emoji: '💧', ageMin: 7, ageMax: 12,
    captions: ['Quand on court, le corps chauffe.', 'La sueur sort de la peau.', 'Elle sèche et nous rafraîchit !'],
    fact: 'Transpirer sert à rafraîchir notre corps quand il chauffe.',
  },
  {
    slug: 'crepes', title: 'Les crêpes magiques', theme: 'cuisine', color: '#D92D3A', accent: '#FFFFFF', emoji: '🥞', ageMin: 6, ageMax: 12,
    captions: ['De la farine, des œufs, du lait.', 'On mélange doucement.', 'Un adulte fait cuire : miam !'],
    fact: 'Pour faire des crêpes, on mélange farine, œufs et lait.',
    action: { kind: 'quiz', question: 'Qu’est-ce qu’on met dans la pâte à crêpes ?', options: [{ label: 'Du lait', emoji: '🥛', correct: true }, { label: 'Du sable', emoji: '🏖️' }, { label: 'Des cailloux', emoji: '🪨' }] },
  },
  {
    slug: 'graines', title: 'Comment poussent les graines ?', theme: 'nature', color: '#0F7B53', accent: '#FFFFFF', emoji: '🌱', ageMin: 6, ageMax: 10,
    captions: ['Une graine a besoin d’eau.', 'Et de lumière pour grandir.', 'Une petite racine sort, puis une tige !'],
    fact: 'Une graine a besoin d’eau et de lumière pour pousser.',
  },
  {
    slug: 'lune', title: 'La Lune change de forme ?', theme: 'espace', color: '#5B47D6', accent: '#FFFFFF', emoji: '🌙', ageMin: 6, ageMax: 12,
    captions: ['La Lune ne change pas vraiment.', 'Le Soleil n’en éclaire qu’une partie.', 'C’est pour ça qu’on la voit en croissant !'],
    fact: 'La Lune paraît changer de forme parce que le Soleil n’en éclaire qu’une partie.',
  },
  {
    slug: 'guepard', title: 'Le guépard, champion de vitesse', theme: 'animaux', color: '#FFC933', accent: '#1E2240', emoji: '🐆', ageMin: 6, ageMax: 12,
    captions: ['Le guépard vit en Afrique.', 'Il peut courir à 100 km/h !', 'C’est l’animal le plus rapide sur terre.'],
    fact: 'Le guépard peut courir à 100 km/h.',
    action: { kind: 'quiz', question: 'Quel est l’animal le plus rapide sur terre ?', options: [{ label: 'Le guépard', emoji: '🐆', correct: true }, { label: 'L’escargot', emoji: '🐌' }, { label: 'La tortue', emoji: '🐢' }] },
  },
  {
    slug: 'volcans', title: 'Comment marche un volcan ?', theme: 'sciences', color: '#C2410C', accent: '#FFFFFF', emoji: '🌋', ageMin: 7, ageMax: 12,
    captions: ['Sous la terre, il fait très chaud.', 'La roche fond : c’est le magma.', 'Il sort par le volcan : c’est la lave !'],
    fact: 'Le magma qui sort d’un volcan s’appelle la lave.',
  },
  {
    slug: 'dinosaures', title: 'Les dinosaures', theme: 'histoire', color: '#2FCB8B', accent: '#1E2240', emoji: '🦕', ageMin: 6, ageMax: 12,
    captions: ['Les dinosaures ont vécu il y a très longtemps.', 'Certains étaient grands comme un immeuble.', 'Les oiseaux sont leurs petits cousins !'],
    fact: 'Les oiseaux sont les cousins des dinosaures.',
  },
  {
    slug: 'abeilles', title: 'Le travail des abeilles', theme: 'nature', color: '#FFC933', accent: '#1E2240', emoji: '🐝', ageMin: 6, ageMax: 12,
    captions: ['Les abeilles volent de fleur en fleur.', 'Elles transportent le pollen.', 'Grâce à elles, les fruits poussent !'],
    fact: 'Grâce aux abeilles qui transportent le pollen, les fruits poussent.',
    action: { kind: 'challenge', text: 'Relève le défi : dessine une abeille et montre-la en vidéo !' },
  },
];

const ADVICE = [
  { title: 'Fixer des règles d’écran sans conflit', category: 'Écrans', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Sophie Lemoine', profession: 'Psychologue de l’enfant', minutes: 3, color: '#1FB5C9', icon: 'screen', tags: ['ecrans'],
    summary: 'Des règles claires, posées ensemble, évitent la négociation permanente.',
    body: ['Choisissez un moment calme pour en parler, pas au moment d’éteindre.', 'Fixez les règles ensemble : durée, moments, lieux sans écran (table, chambre le soir).', 'Annoncez la fin à l’avance : Tiloo le fait pour vous à 10, 5 et 2 minutes.', 'Montrez l’exemple : votre téléphone aussi a ses pauses.'],
    activity: 'Fabriquez ensemble une affiche « nos règles d’écran » à mettre sur le frigo.' },
  { title: 'Le sommeil des 6-12 ans', category: 'Sommeil', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Dr Claire Martin', profession: 'Pédiatre', minutes: 3, color: '#8C7BF7', icon: 'moon', tags: ['sommeil'],
    summary: 'Entre 9 et 12 heures de sommeil par nuit : un rituel régulier aide beaucoup.',
    body: ['Arrêtez les écrans au moins une heure avant le coucher.', 'Gardez la même heure de coucher, même le week-end, à une heure près.', 'Un rituel court : douche, histoire, câlin, lumière douce.', 'Une chambre fraîche (18-19 °C) et sombre favorise l’endormissement.'],
    activity: 'Lisez une histoire à deux voix : chacun lit une page.' },
  { title: 'Aider aux devoirs sans faire à sa place', category: 'Devoirs', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Karim Haddad', profession: 'Enseignant en CM2', minutes: 4, color: '#FF7A45', icon: 'book', tags: ['maths', 'langues'],
    summary: 'Votre rôle : un cadre calme et des encouragements, pas les réponses.',
    body: ['Un lieu fixe, rangé, sans écran à côté.', 'Commencez par ce qui est le plus facile pour lancer la machine.', 'Posez des questions plutôt que donner la réponse : « Comment tu pourrais vérifier ? »', 'Félicitez l’effort, pas seulement le résultat.'],
    activity: 'Jouez au « prof » : votre enfant vous explique sa leçon du jour.' },
  { title: 'Parler du harcèlement avec son enfant', category: 'Harcèlement', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Sophie Lemoine', profession: 'Psychologue de l’enfant', minutes: 4, color: '#D92D3A', icon: 'shield', tags: ['harcelement'],
    summary: 'Les signes à repérer et les mots pour ouvrir la discussion.',
    body: ['Signes possibles : mal au ventre le matin, affaires abîmées, envie de rester seul.', 'Posez des questions ouvertes : « Avec qui tu as joué aujourd’hui ? »', 'Ne minimisez jamais : « Tu as bien fait de me le dire. »', 'Contactez l’école, et le 3018 en cas de cyberharcèlement.'],
    activity: 'Inventez ensemble une histoire où un personnage aide un ami mis à l’écart.' },
  { title: 'Des repas plus sereins', category: 'Alimentation', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Dr Claire Martin', profession: 'Pédiatre', minutes: 3, color: '#2FCB8B', icon: 'food', tags: ['cuisine'],
    summary: 'Faire goûter sans forcer, et partager un vrai moment à table.',
    body: ['Proposez sans obliger : il faut parfois 10 essais pour aimer un aliment.', 'Impliquez votre enfant dans la cuisine : il goûte plus volontiers ce qu’il a préparé.', 'Pas d’écran à table : la pause « à table ! » de Tiloo vous aide.', 'Évitez de récompenser avec la nourriture.'],
    activity: 'Préparez des crêpes ensemble : votre enfant mesure les ingrédients.' },
  { title: 'Frères et sœurs : apaiser les disputes', category: 'Fratrie', kind: 'fiche', ageMin: 6, ageMax: 12, author: 'Sophie Lemoine', profession: 'Psychologue de l’enfant', minutes: 3, color: '#FFC933', icon: 'users', tags: ['fratrie'],
    summary: 'Les disputes sont normales ; on peut apprendre à les traverser.',
    body: ['Évitez de comparer vos enfants entre eux.', 'Accordez à chacun un moment seul avec vous, même court.', 'Aidez-les à dire ce qu’ils ressentent plutôt que de juger qui a tort.', 'Les défis en équipe sur Tiloo les mettent du même côté.'],
    activity: 'Lancez un défi famille : construire la tour la plus haute à deux.' },
  { title: 'Préparer l’entrée au collège', category: 'Entrée au collège', kind: 'fiche', ageMin: 10, ageMax: 12, author: 'Karim Haddad', profession: 'Enseignant en CM2', minutes: 4, color: '#1E2240', icon: 'school', tags: ['college'],
    summary: 'Plus d’autonomie, un emploi du temps, de nouveaux amis : on s’y prépare doucement.',
    body: ['Faites le trajet ensemble avant la rentrée.', 'Apprenez-lui à lire un emploi du temps et à préparer son sac la veille.', 'Parlez du téléphone : quand, comment, quelles règles.', 'Rassurez : tout le monde est nouveau en 6e.'],
    activity: 'Fabriquez ensemble un emploi du temps de la semaine avec des couleurs.' },
  { title: 'Il adore les animaux : 3 idées de sorties', category: 'Activités', kind: 'activity', ageMin: 6, ageMax: 12, author: 'Équipe Tiloo', profession: 'Rédaction Tiloo', minutes: 2, color: '#2FCB8B', icon: 'paw', tags: ['animaux'],
    summary: 'Une ferme pédagogique, un parc animalier ou une balade d’observation.',
    body: ['Une ferme pédagogique : on nourrit, on touche, on pose des questions.', 'Un parc animalier : préparez une liste d’animaux à trouver.', 'Une balade en forêt avec une loupe : traces, insectes, oiseaux.'],
    activity: 'Tenez un carnet des animaux observés, avec un dessin pour chacun.' },
  { title: 'Il adore l’espace : observer le ciel', category: 'Activités', kind: 'activity', ageMin: 6, ageMax: 12, author: 'Équipe Tiloo', profession: 'Rédaction Tiloo', minutes: 2, color: '#5B47D6', icon: 'star', tags: ['espace'],
    summary: 'Pas besoin de télescope pour commencer : une nuit claire suffit.',
    body: ['Repérez la Lune et notez sa forme chaque soir pendant une semaine.', 'Cherchez la Grande Ourse : une casserole d’étoiles.', 'Visitez un planétarium ou une soirée d’observation près de chez vous.'],
    activity: 'Dessinez la Lune chaque soir pendant 7 jours et comparez.' },
  { title: 'Des expériences faciles à la maison', category: 'Activités', kind: 'activity', ageMin: 6, ageMax: 12, author: 'Équipe Tiloo', profession: 'Rédaction Tiloo', minutes: 2, color: '#1FB5C9', icon: 'flask', tags: ['sciences'],
    summary: 'Volcan au bicarbonate, arc-en-ciel dans un verre, œuf qui flotte.',
    body: ['Le volcan : bicarbonate + vinaigre + une goutte de colorant.', 'L’œuf qui flotte : de l’eau très salée et un œuf frais.', 'L’arc-en-ciel : un verre d’eau au soleil devant une feuille blanche.'],
    activity: 'Faites l’expérience de l’œuf qui flotte et demandez « pourquoi ? ».' },
  { title: 'La nature au coin de la rue', category: 'Activités', kind: 'activity', ageMin: 6, ageMax: 12, author: 'Équipe Tiloo', profession: 'Rédaction Tiloo', minutes: 2, color: '#0F7B53', icon: 'leaf', tags: ['nature'],
    summary: 'Un parc, un balcon ou un trottoir : la nature est partout.',
    body: ['Plantez une graine de haricot dans du coton humide.', 'Faites un herbier avec 5 feuilles différentes.', 'Installez une mangeoire à oiseaux sur le balcon.'],
    activity: 'Plantez une graine ensemble et mesurez-la chaque jour.' },
  { title: 'Bien parler, bien lire : jouer avec les mots', category: 'Langage', kind: 'fiche', ageMin: 6, ageMax: 9, author: 'Julie Moreau', profession: 'Orthophoniste', minutes: 3, color: '#8C7BF7', icon: 'chat', tags: ['langues', 'lecture'],
    summary: 'Jeux de mots, comptines et lectures partagées renforcent le langage.',
    body: ['Lisez à voix haute chaque jour, même aux plus grands.', 'Jouez au « mot qui commence par… » pendant les trajets.', 'Reformulez sans corriger : « Ah, tu as pris le bus ! »', 'Consultez si votre enfant a du mal à se faire comprendre après 6 ans.'],
    activity: 'Inventez une comptine avec le prénom de chacun.' },
];

const CIRCLES = [
  { key: 'ecrans', name: 'Écrans', kind: 'theme', icon: 'screen', color: '#1FB5C9', description: 'Temps d’écran, règles, jeux vidéo, premiers téléphones.' },
  { key: 'devoirs', name: 'Devoirs', kind: 'theme', icon: 'book', color: '#FF7A45', description: 'Organisation, motivation, difficultés scolaires.' },
  { key: 'sommeil', name: 'Sommeil', kind: 'theme', icon: 'moon', color: '#8C7BF7', description: 'Coucher, cauchemars, réveils nocturnes.' },
  { key: 'alimentation', name: 'Alimentation', kind: 'theme', icon: 'food', color: '#2FCB8B', description: 'Repas, goûters, enfants difficiles.' },
  { key: 'fratrie', name: 'Fratrie', kind: 'theme', icon: 'users', color: '#FFC933', description: 'Disputes, jalousie, complicité.' },
  { key: 'harcelement', name: 'Harcèlement', kind: 'theme', icon: 'shield', color: '#D92D3A', description: 'Repérer, en parler, agir.' },
  { key: 'college', name: 'Entrée au collège', kind: 'theme', icon: 'school', color: '#1E2240', description: 'Préparer la 6e, l’autonomie, le premier téléphone.' },
  { key: 'age-6-9', name: 'Parents des 6-9 ans', kind: 'age', icon: 'child', color: '#FF7A45', description: 'Tout ce qui concerne les 6-9 ans.', ageMin: 6, ageMax: 9 },
  { key: 'age-9-12', name: 'Parents des 9-12 ans', kind: 'age', icon: 'child', color: '#5B47D6', description: 'Tout ce qui concerne les 9-12 ans.', ageMin: 9, ageMax: 12 },
];

const POSTS = [
  { circle: 'ecrans', kind: 'question', title: 'Combien de temps d’écran à 8 ans ?', text: 'Ma fille réclame toujours « encore 5 minutes ». Vous fixez combien en semaine ?', pseudonym: 'Maman de L.',
    answers: [
      { pseudonym: 'Papa de deux', text: '45 minutes en semaine chez nous, 1 h le week-end. La fin douce de Tiloo a vraiment calmé les crises.' },
      { expert: { name: 'Sophie Lemoine', profession: 'Psychologue de l’enfant' }, text: 'Il n’y a pas de chiffre magique : regardez surtout ce que l’écran remplace (sommeil, jeu libre, sport). Prévenir la fin à l’avance aide beaucoup.' },
    ] },
  { circle: 'ecrans', kind: 'poll', title: 'À quel âge le premier téléphone ?', pseudonym: 'Karine', poll: ['Avant 10 ans', 'À l’entrée en 6e', 'Après 13 ans', 'On ne sait pas encore'] },
  { circle: 'sommeil', kind: 'question', title: 'Cauchemars à répétition', text: 'Mon fils de 7 ans fait des cauchemars plusieurs fois par semaine depuis la rentrée. Des idées ?', pseudonym: 'Nadia',
    answers: [{ expert: { name: 'Dr Claire Martin', profession: 'Pédiatre' }, text: 'C’est fréquent après un changement. Un rituel rassurant, une veilleuse et parler de la journée avant le coucher aident. Consultez si cela dure plus d’un mois.' }] },
  { circle: 'devoirs', kind: 'testimony', title: 'Le minuteur a tout changé', text: 'On travaille 15 minutes, pause de 5 minutes. Ma fille sait que ça a une fin, elle râle beaucoup moins.', pseudonym: 'Julien' },
  { circle: 'age-6-9', kind: 'question', title: 'Activités du mercredi sans écran ?', text: 'Je cherche des idées pour les mercredis pluvieux.', pseudonym: 'Papa de Noé',
    answers: [{ pseudonym: 'Mamie Jo', text: 'Pâte à sel, cabane de coussins et chasse au trésor dans l’appartement : succès garanti !' }] },
  { circle: 'college', kind: 'question', title: 'Comment préparer la 6e ?', text: 'Mon fils entre en 6e l’an prochain, il est stressé. Comment l’aider ?', pseudonym: 'Samia' },
];


// « Pas d'idée ? Partez d'un thème » : vraies chaînes YouTube (vérifiées : lisibles dans Tiloo, flux public disponible).
const THEME_SUGGESTIONS = [
  { key: 'sciences', label: 'Sciences', channels: [
    { handle: '@DrNozman', title: 'Dr Nozman', lang: 'fr' }, { handle: '@CestPasSorcierOfficiel', title: 'C’est pas sorcier', lang: 'fr' },
    { handle: '@SciShowKids', title: 'SciShow Kids', lang: 'en' }, { handle: '@TedEd', title: 'TED-Ed', lang: 'en' },
  ] },
  { key: 'espace', label: 'Espace', channels: [{ handle: '@NASA', title: 'NASA', lang: 'en' }] },
  { key: 'nature', label: 'Nature et animaux', channels: [{ handle: '@GEOfrance', title: 'GEO France', lang: 'fr' }, { handle: '@NatGeoFrance', title: 'Nat Geo France', lang: 'fr' }] },
  { key: 'cuisine', label: 'Cuisine', channels: [{ handle: '@CuisineAZ', title: 'CuisineAZ', lang: 'fr' }, { handle: '@Hervecuisine', title: 'Hervé Cuisine', lang: 'fr' }] },
  { key: 'langues', label: 'Langues', channels: [{ handle: '@BBCLearningEnglish', title: 'BBC Learning English', lang: 'en' }] },
];

module.exports = { THEME_SUGGESTIONS, VIDEOS, ADVICE, CIRCLES, POSTS };
