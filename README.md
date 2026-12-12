# Tiloo

Le réseau social fermé des 8-14 ans : le parent choisit ce que l'enfant regarde, et chaque mission ou bonne réponse rapporte de vraies récompenses.

- `mobile/` : application Expo (React Native, SDK 58, Expo Router) — iOS, Android et web.
- `backend/` : API Node.js + Express + MongoDB (Mongoose) + Socket.io.
- `deploy/` : déploiement Docker sur le serveur (MongoDB, API, web, Metro pour Expo Go) et site nginx.

## En ligne

| Quoi | Adresse |
| --- | --- |
| App web + API (HTTPS) | https://tiloo.72-62-71-97.sslip.io |
| API (santé) | https://tiloo.72-62-71-97.sslip.io/api/health |
| API en HTTP direct | http://72.62.71.97:8110/api |
| Expo Go (Metro) | `exps://tiloo-expo.72-62-71-97.sslip.io` (lien fixe, servi en HTTPS par nginx) — QR : https://tiloo.72-62-71-97.sslip.io/download/expo-go-qr.png |
| APK Android | https://tiloo.72-62-71-97.sslip.io/download/tiloo.apk |
| Projet EAS | https://expo.dev/accounts/medaziz29/projects/tiloo |

## Comptes de démonstration

| Rôle | E-mail | Mot de passe | Code parent |
| --- | --- | --- | --- |
| Parent (Samir, enfants Léa 10 ans CM2 et Adam 13 ans 4e) | demo@tiloo.app | tiloo123 | 1234 |
| Proche (Mamie) | mamie@tiloo.app | tiloo123 | — |
| Parent d'Inès (Karima B.) | karima@tiloo.app | tiloo123 | 1234 |

Données de démonstration (cahier des charges v4) :
- Léa (« léa.comète », 240 étoiles) vise « Une séance de ciné » (300) ; un paquet de bonbons acheté est à lui remettre.
- Sources de reels de Léa : Planète Curieuse (YouTube), @petits.chefs (Instagram), @labo.express (TikTok) et 3 liens collés à la main ; une dizaine de reels attendent le tri par swipe.
- Missions : « Ranger ta chambre » (étapes, photo), « Réviser les fractions » (leçon avec quiz de Tiloo), « Préparer ton sac de piscine » (chaque mercredi), « Mettre la table » à confirmer.
- Messages : conversation Tiloo épinglée (devinette sonore du jour), groupe « Les foot du samedi » avec le défi « Quiz des capitales » (30 trophées), défi Lego de Papa à valider (+ un Kinder).
- Classement des défis de la semaine : Inès 150, Léa 120, Noé 95, Sami 60.

Les sources d'exemple sont fictives : leurs reels sont produits par Tiloo (fond et musique générés, illustration dessinée par l'app). Les vraies chaînes YouTube collées par un parent sont lues par le lecteur intégré officiel, sans copie.

Codes amis : Léa `LEA8K2`, Adam `ADM5Q9`, Inès `INE7T3`, Noé `NOE4H6`, Sami `SAM9P4`, Noah `NOA2X8`, Maya `MAY3R7`.

## Lancer en local

```bash
# API (MongoDB local requis)
cd backend
cp .env.example .env
npm install
npm run dev            # http://localhost:4000/api

# App
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://<ip-de-votre-machine>:4000/api npx expo start
```

## Déployer

```bash
# Depuis le poste : copier le code dans /opt/tiloo puis, sur le serveur :
/opt/tiloo/deploy/deploy.sh      # docker compose build + up -d (journal : /tmp/tiloo-build.log)
```

## Générer l'APK

```bash
cd mobile
EXPO_TOKEN=… npx eas-cli@latest build -p android --profile preview
```

## Ce qui est en place (cahier des charges v4, 76 écrans)

- **Économie** : deux monnaies séparées. Les étoiles (missions, bonnes réponses aux jeux scolaires) se dépensent dans la boutique ; les trophées (défis gagnés dans les conversations) ne servent qu'au classement entre amis, remis à zéro chaque lundi. Plafond d'étoiles des jeux par jour, réglable par le parent.
- **Inscription parent (11 étapes)** : bienvenue, compte, vérification adulte et charte, profil de l'enfant (date de naissance, classe du CE2 à la 3e), « Ce qu'il regarde » (chaînes TikTok, Instagram, YouTube ou liens, suggestions par thème), première sélection par swipe, premières récompenses, première mission, réglages conseillés (filtre anti-lumière bleue le soir), code parent, passer la main.
- **Premiers pas de l'enfant** : rencontre avec Tiloo sur fond étoilé, avatar, pseudo et couleur, 3 règles, visite guidée avec 20 étoiles offertes.
- **Espace enfant** : barre Accueil, Reels, **Boutique au centre**, Jeux, Messages.
  - Accueil : « Ma prochaine récompense » avec sa jauge, missions du jour, jeu du jour, nouveaux reels, défis en cours, soleil du temps restant.
  - Reels : « Pour toi » (reels choisis par le parent) et « Mes amis », réactions et favoris, aucun partage, captures bloquées, quota puis « Tu as tout vu pour aujourd'hui » ; bouton « + » pour créer une vidéo.
  - Boutique de Tiloo : récompenses réelles, objets pour l'avatar et pour Tiloo, affichage en liste ou en cartes, objectif épinglé, « Je la prends », « Elle arrive bientôt ».
  - Missions : « À faire », « Tiloo vérifie », « Réussies » ; détail avec étapes à cocher, lecture à voix haute, leçon (photos du cahier, PDF, lien) et quiz de Tiloo, preuve photo, audio ou vidéo.
  - Jeux scolaires : français, maths, anglais, histoire-géo, sciences, logique, du CE2 à la 3e ; correction expliquée, difficulté qui s'adapte, progrès par matière.
  - Messages : conversation Tiloo épinglée (devinette sonore, indices, encouragements, messages du parent lus par Tiloo), groupes Famille ou Amis, barre façon WhatsApp, bouton « Défier » (quiz, dessin, devinette sonore, photo, audio, vidéo), classement des défis, « Quelque chose me gêne ».
  - Fin de session douce (bandeau à 10 et 2 minutes), « À demain » avec étoiles du jour, jauge et idée sans écran, filtre anti-lumière bleue (#FFB060 à 8 % le soir, 14 % la nuit).
- **Espace parent** : Accueil, Reels, Missions et boutique, Messages, Réglages.
  - Accueil : sélection de Tiloo à trier, alertes urgentes, « À traiter » (preuves, vidéos des amis, récompenses à remettre, demandes d'amis), carte du jour (temps, étoiles gagnées, bonnes réponses).
  - Reels : sources par plateforme avec le nombre de reels gardés, ajout par lien (détection automatique, flux des chaînes YouTube, oEmbed), tri plein écran par swipe (✕, annuler, ✓), reels validés retirables, analyse automatique qui écarte d'office ce qui n'est pas adapté et apprend des choix du parent.
  - Missions Maison, Leçon (quiz créé par Tiloo, relu et modifiable) et Sur mesure ; échéance, répétition, preuve, étoiles ; validation en un geste.
  - Boutique : récompenses (icône ou photo, couleur, type, prix avec temps estimé, disponibilité, moment, aperçu côté enfant, ordre), récompenses à remettre, barème des jeux.
  - Défier mon enfant depuis la conversation familiale, avec une surprise réelle facultative ; lecture des conversations ; alertes à 3 niveaux ; localisation ; Protection (filtre, captures, partage, vidéos des amis, quota de reels).
- **Tablette en portrait** : barre du bas agrandie, marges de 40 px, boutique en 3 colonnes, réponses des jeux en grille 2 × 2, accueil avec reels en 3 colonnes, tri des reels centré.

## À brancher pour la production

- Notifications push (FCM/APNs) : les alertes arrivent aujourd'hui en temps réel dans l'app (Socket.io).
- Connexion Apple / Google : boutons présents, l'e-mail fonctionne.
- Analyse image/son par un prestataire spécialisé : point d'extension `analyzeVideo()` dans `backend/src/services/moderation.js` et `analyzeReel()` dans `backend/src/services/reels.js` (l'analyse actuelle porte sur les titres, descriptions et comptes).
- Récupération automatique des comptes TikTok et Instagram : il faut leurs interfaces officielles (accès développeur). En attendant, le parent colle les liens des reels ; les chaînes YouTube sont lues par leur flux public.
- Validation juridique (reels externes, cible 8-14 ans) avant toute ouverture au public.
- Paiement des abonnements via les boutiques.
