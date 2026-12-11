# Kamal Campus sur Android et iPhone : le guide pas à pas

Aujourd'hui, Kamal Campus n'est publiée que sur le web (GitHub Pages). L'appli est **prête à être construite**
pour Android et iPhone : la configuration est dans `app/app.json` et `app/eas.json`.

**Ce qui a été vérifié (11/12/2026)** :
- le paquet JavaScript de l'appli se construit sans erreur pour Android **et** pour iPhone (`npx expo export`) ;
- les dossiers natifs se génèrent sans erreur (`npx expo prebuild`) : nom, identifiant, icônes, écran de
  démarrage, autorisations ont été contrôlés dans les fichiers produits ;
- aucun code « web seulement » (`window`, `document`, `localStorage`…) n'est appelé sans garde dans l'appli native.

**Ce qui n'a pas pu être fait** : construire l'appli complète (il faut les comptes) et la faire tourner sur un
**vrai téléphone**. Il faut donc la tester (partie 7) avant de la proposer aux élèves.

Le service utilisé s'appelle **EAS** (Expo Application Services). Il construit l'appli sur ses propres
ordinateurs : pas besoin d'Android Studio, ni de Mac pour l'iPhone.

Les textes de la fiche, les captures d'écran et les réponses aux questionnaires des magasins sont dans
**`docs/fiche-stores.md`** et **`docs/captures-stores/`**.

> 🔒 **Sécurité** : ne colle jamais un mot de passe, un jeton (« token »), une clé ou un fichier de clé dans
> la discussion avec Claude. Tape-les seulement dans le terminal ou sur le site concerné.

---

## 0. Avant tout : trois choses à faire une seule fois

1. **Exécuter le SQL de suppression du compte** (Apple et Google l'exigent) :
   1. Ouvre https://supabase.com → ton projet → **SQL Editor** → **New query**.
   2. Copie tout le contenu du fichier `outils/sql/suppression_compte.sql`, colle-le, puis **Run**.
   3. Message attendu : « Success. No rows returned ».
   Sans ce SQL, le bouton « 🗑️ Supprimer mon compte » affiche « pas encore activée ».
2. **Valider les choix** de la partie 1 de `docs/fiche-stores.md` (identifiant `fr.kamalcampus.app`, iPad,
   Discussion entre amis…) et **compléter la politique de confidentialité** (partie 5 du même document).
3. **Créer le compte de test** pour les vérificateurs (partie 9 de `docs/fiche-stores.md`).

---

## 1. Créer un compte Expo (gratuit)

1. Ouvre **https://expo.dev/signup**.
2. Choisis une adresse e-mail, un nom d'utilisateur et un mot de passe.
3. Confirme ton adresse avec l'e-mail reçu.

Le compte gratuit suffit : il donne droit à un nombre limité de constructions par mois, dans une file
d'attente parfois lente (de quelques minutes à plus d'une heure).

## 2. Construire un APK Android de test (depuis le Codespace)

Un **APK** est un fichier d'installation Android pour les tests : il s'installe sans passer par le Play Store.

1. Ouvre ton Codespace, puis le terminal (menu ☰ → *Terminal* → *New Terminal*).
2. Va sur la bonne branche et dans le dossier de l'appli :
   ```bash
   git checkout upgrade-sdk57
   git pull
   cd app
   npm install
   ```
3. Connecte-toi à Expo (les caractères du mot de passe ne s'affichent pas, c'est normal) :
   ```bash
   npx eas-cli login
   ```
4. Lance la construction :
   ```bash
   npx eas-cli build -p android --profile preview
   ```
5. La première fois, EAS pose des questions :
   - « Would you like to create a project for … ? » → **Y** (oui) ;
   - « Generate a new Android Keystore? » → **Y** (oui). Le *keystore* est la « signature » de l'appli ;
     EAS le garde pour toi. Ne le supprime jamais : sans lui, plus de mise à jour possible sur le Play Store.
6. Attends la fin (souvent 10 à 30 minutes ; tu peux fermer le terminal, la construction continue chez Expo).
   Le lien du résultat s'affiche à la fin, et il est aussi sur **https://expo.dev** → ton projet → *Builds*.
7. La première construction ajoute dans `app/app.json` deux lignes (`owner` et `projectId`). Demande à Claude
   de les enregistrer dans un commit (ce ne sont pas des secrets).

Avant de construire, EAS lance tout seul `npm run preparer` : fiches, exercices, dictées et phrases de la
chasse aux fautes sont recréés à partir de `contenu/`, `dictees/` et `orthographe/`.

## 3. Installer l'APK sur un téléphone Android

1. Sur le téléphone, ouvre le lien de la construction (ou scanne le QR code affiché sur expo.dev).
2. Touche **Install** / **Télécharger** : le fichier `.apk` se télécharge.
3. Ouvre-le. Android demande d'autoriser l'installation d'« applis inconnues » pour ton navigateur :
   accepte (*Paramètres* → *Autoriser cette source*), puis reviens et touche **Installer**.
4. Si Google Play Protect affiche un avertissement, choisis *Installer quand même* (normal hors Play Store).
5. Ouvre **Kamal Campus** et fais les tests de la partie 7.

---

## 4. Google Play (Android)

**Prix : 25 $ une seule fois. Délais : vérification d'identité de quelques jours, puis 14 jours de test
fermé obligatoire, puis la vérification de Google (de quelques heures à une semaine).**

### 4.1 Créer le compte développeur

1. Ouvre **https://play.google.com/console/signup** avec un compte Google (de préférence
   kamalcampus.contact@gmail.com).
2. Choisis **« Pour moi-même »** (compte personnel).
3. Paie les **25 $** (carte bancaire), une seule fois.
4. Vérifie ton identité (pièce d'identité, adresse, numéro de téléphone). Compte quelques jours.
5. Google demande aussi si tu es « commerçant » au sens européen (DSA). Appli gratuite, sans pub ni achat → en
   général **non** (sinon ton adresse est affichée publiquement).

### 4.2 Créer l'appli dans la Play Console

1. **Créer une application** → nom « Kamal Campus : révisions », langue **Français (France)**, **Application**,
   **Gratuite**. Coche les déclarations.
2. Menu **Contenu de l'appli** (ou « Règles et programmes ») : remplis chaque rubrique avec les réponses de
   `docs/fiche-stores.md` (partie 7) : politique de confidentialité, accès à l'appli (compte de test), annonces
   (non), classification du contenu, public cible (6 ans → adultes, règles Familles), sécurité des données,
   identifiant publicitaire (non utilisé).
3. Menu **Présence sur le Play Store → Fiche principale** : nom, description courte, description longue
   (partie 2 de `docs/fiche-stores.md`), icône `app/public/icone-512.png`, image de présentation
   `docs/captures-stores/google-play/image-presentation-1024x500.jpg`, captures de
   `docs/captures-stores/android-telephone/` (et `android-tablette/` pour les tablettes).
   Catégorie : **Éducation** ; e-mail : kamalcampus.contact@gmail.com.

### 4.3 Construire la version « magasin » (.aab)

1. Dans le Codespace (dossier `app`) :
   ```bash
   npx eas-cli build -p android --profile production
   ```
2. À la fin, télécharge le fichier **`.aab`** depuis le lien affiché (ou expo.dev → *Builds*).

### 4.4 Premier envoi : à la main (obligatoire la première fois)

Google n'accepte pas d'envoi automatique tant qu'aucune version n'a été déposée à la main.

1. Play Console → **Tester → Tests internes** → **Créer une release**.
2. « Signature d'application par Google Play » : accepte (recommandé).
3. Dépose le fichier `.aab`, écris une note de version (« Première version »), puis **Enregistrer** →
   **Examiner la release** → **Lancer le déploiement**.
4. Onglet **Testeurs** : crée une liste avec ton adresse ; ouvre le lien d'inscription sur ton téléphone, puis
   installe l'appli depuis le Play Store. Le test interne n'est pas vérifié par Google : c'est rapide.

### 4.5 Test fermé de 14 jours (comptes personnels récents)

Pour un compte personnel créé après novembre 2023, Google exige un **test fermé avec au moins 12 testeurs
inscrits pendant 14 jours d'affilée** avant d'ouvrir l'appli à tout le monde.

1. **Tester → Test fermé** → créer une piste, ajouter la même version (ou une nouvelle).
2. Ajoute au moins **12 adresses Gmail** (famille, amis, collègues) ; chacun ouvre le lien d'inscription et
   installe l'appli. Ils doivent rester inscrits 14 jours.
3. Au bout de 14 jours : **Tableau de bord → Demander l'accès à la production**, réponds aux questions
   (comment le test s'est passé, ce que tu as corrigé).

### 4.6 Envois suivants (automatiques)

Pour que `eas submit` envoie l'appli tout seul :
1. Suis le guide d'Expo « Creating a Google Service Account » (https://docs.expo.dev/submit/android/) pour créer
   une **clé de compte de service** (un fichier `.json`). **Ne la mets jamais dans le dépôt Git, ni dans la
   discussion avec Claude.**
2. Puis :
   ```bash
   npx eas-cli build -p android --profile production
   npx eas-cli submit -p android --latest
   ```
   EAS te demande le fichier `.json` la première fois et le garde sur expo.dev. La version arrive en **test
   interne, en brouillon** (réglage de `app/eas.json`) : tu la fais passer en production dans la Play Console.

---

## 5. App Store (iPhone et iPad)

**Prix : 99 $ par an. Délais : inscription de 1 à 2 jours (parfois plus), vérification d'Apple souvent en
24 à 48 h. Pas besoin de Mac.**

### 5.1 Créer le compte Apple Developer

1. Il faut un **identifiant Apple** avec la **double authentification** activée (sur un iPhone : Réglages →
   ton nom → Connexion et sécurité).
2. Ouvre **https://developer.apple.com/programs/enroll/** (ou l'appli **Apple Developer** sur iPhone, plus simple).
3. Choisis **Individual / Particulier**. Ton nom (Muruganathan KAMALRAJ) sera affiché comme développeur.
4. Paie les **99 $** (renouvelés chaque année ; si tu arrêtes de payer, l'appli disparaît de l'App Store).

### 5.2 Construire et envoyer l'appli

1. Dans le Codespace (dossier `app`) :
   ```bash
   npx eas-cli build -p ios --profile production
   ```
2. EAS te demande de te connecter à ton **compte Apple** (e-mail, mot de passe, puis le code reçu sur ton
   iPhone) : il crée tout seul les certificats et le profil de l'appli. Réponds **Y** aux questions.
3. Quand la construction est finie :
   ```bash
   npx eas-cli submit -p ios --latest
   ```
   EAS crée la fiche de l'appli dans App Store Connect si elle n'existe pas, puis envoie la version.
   Compte 10 à 30 minutes avant qu'elle apparaisse dans **TestFlight**.

### 5.3 Tester avec TestFlight

1. Sur ton iPhone, installe l'appli **TestFlight** (App Store).
2. App Store Connect (https://appstoreconnect.apple.com) → ton appli → **TestFlight** → **Internal Testing** →
   ajoute-toi comme testeur. Tu reçois un e-mail : ouvre-le sur l'iPhone, puis installe depuis TestFlight.
3. Fais les tests de la partie 7.

### 5.4 Remplir la fiche et envoyer à la vérification

1. App Store Connect → ton appli → **Informations sur l'app** : sous-titre, catégorie **Éducation**, adresse de
   la politique de confidentialité, classement par âge (questionnaire : partie 6.1 de `docs/fiche-stores.md`),
   droits sur le contenu, statut de commerçant (DSA).
2. **Confidentialité de l'app** : réponses de la partie 6 de `docs/fiche-stores.md`.
3. **Version 1.0.0** : captures `docs/captures-stores/iphone-6.9/` (iPhone) et `ipad-13/` (iPad), texte
   promotionnel, description, mots-clés, adresse d'assistance, puis choisis la construction envoyée à l'étape 5.2.
4. **App Review Information** : coche « Sign-in required » et donne le compte de test + la note en anglais
   (partie 9 de `docs/fiche-stores.md`).
5. **Ajouter pour vérification** → **Soumettre**. Réponse souvent en 24 à 48 h. En cas de refus, Apple explique
   pourquoi (en anglais) : copie le message à Claude (sans mot de passe) pour corriger.

---

## 6. Mettre à jour l'appli plus tard

1. Change le numéro `version` dans `app/app.json` (par exemple `1.0.0` → `1.1.0`) : c'est le numéro montré aux
   utilisateurs. Le numéro de construction est augmenté tout seul par EAS.
2. Construis et envoie :
   ```bash
   npx eas-cli build -p all --profile production
   npx eas-cli submit -p android --latest
   npx eas-cli submit -p ios --latest
   ```
3. Dans chaque console, crée la nouvelle version, écris « Nouveautés », et envoie à la vérification.

Les fiches et exercices sont **dans** l'appli : une correction de contenu demande une nouvelle version sur les
magasins (sur le web, elle est en ligne dès la publication).

---

## 7. Ce qu'il reste à tester sur un vrai téléphone

Ces points ont été écrits pour le téléphone mais **jamais essayés sur un appareil** :

1. **Démarrage** : écran bleu avec le « K », puis l'accueil ; le mode sombre suit le réglage du téléphone.
   Sur Android 13+, l'icône en « thème » (monochrome) s'affiche si ce réglage est activé.
2. **Fiches** : maths avec formules, langues, schémas ; accents et formules bien affichés. Les fiches sont
   **dans l'appli** : elles doivent marcher **en mode avion**.
3. **Zoom sur les schémas** : toucher un schéma → plein écran, pincer, « ✕ Fermer » et bouton « retour » d'Android.
4. **Exercices** : saisie d'une réponse, « Vérifier », grille d'idées, « Voir le corrigé ».
5. **QCM, examens, carnet d'erreurs, contrôle, chasse aux fautes, dictées**.
6. **Lecture à voix haute** : le bouton « Écouter » parle (français, anglais…) ; vérifier avec le mode silencieux.
7. **Rappels** : dans le Profil, activer le rappel quotidien → Android 13+ demande l'autorisation ; la
   notification arrive à l'heure choisie, appli fermée, avec la petite icône « K ».
8. **Connexion et amis** : créer un compte / se connecter, retrouver sa progression du web, ajouter un ami,
   envoyer et jouer un défi.
9. **Appareil photo** : scanner le QR code d'un défi (l'autorisation est demandée avec la bonne phrase).
10. **Partage** : carte de résultats (image) et bilan de l'espace parent.
11. **Confirmations** : « Refuser » un défi, « Retirer » un ami → la fenêtre de confirmation s'affiche.
12. **Liens** : « Confidentialité » et « Mentions légales » (écran de connexion, Ma progression → Compte)
    ouvrent le navigateur.
13. **Supprimer mon compte** (avec un compte jetable) : taper SUPPRIMER → retour à l'écran de connexion ;
    l'ancien e-mail et mot de passe ne marchent plus.
14. **Taille et vitesse** : démarrage en quelques secondes sur un téléphone d'entrée de gamme.

---

## 8. Bon à savoir (partie technique)

- **Taille** : tout le contenu est dans l'appli (pour marcher sans internet). Le paquet JavaScript (Hermes) fait
  **77 Mo** (18 Mo une fois compressé) : 959 fiches, exercices, QCM, cartes, 280 dictées et 49 480 phrases de la
  chasse aux fautes. Chaque fiche n'est lue qu'à l'ouverture du chapitre. Les textes sont stockés en ASCII
  (é → `\u00e9`) : sans cette astuce, Hermes les aurait stockés sur 2 octets par caractère. La taille réelle à
  télécharger sera connue au premier build (Play Console → Explorateur d'app bundle).
  Fichiers générés par `npm run preparer` : `app/src/contenu-lourd.native.js` et le dossier `app/donnees-natif/`
  (ignoré par git).
- **Images** : `python3 outils/stores/generer-images.py` refabrique à partir de `app/assets/icon.png`
  l'écran de démarrage (`splash-icon.png`), le fond de l'icône Android (`adaptive-icon-fond.png`) et l'icône des
  notifications (`notification-icon.png`), et vérifie l'icône iPhone (1024 × 1024, sans transparence) et la zone
  visible de l'icône Android.
- **Captures des magasins** : `cd app && E2E_CAPTURES_STORES=1 CHROMIUM_CHEMIN=/opt/pw-browsers/chromium npx
  playwright test e2e/captures-stores --trace off` → `docs/captures-stores/`.
- **Profils de `app/eas.json`** : `preview` = APK de test ; `production` = `.aab` pour le Play Store et version
  App Store (numéro de construction augmenté par EAS) ; `development` = inutile pour toi.
  `submit.production.android` envoie en **test interne, brouillon**.
- **Autorisations** : appareil photo (QR des défis) et notifications. Micro, fichiers, localisation, fenêtres
  par-dessus les autres applis et identifiant publicitaire sont **bloqués**.
- **iPad** : accepté, en portrait et plein écran (`requireFullScreen`).
- **Ce qui marche différemment dans l'appli téléphone** (pas d'équivalent natif, ou pas utile) :

| Sur le web | Dans l'appli téléphone |
|---|---|
| « 📥 Réviser sans internet » (télécharger des chapitres), bandeau « Hors connexion », service worker | Inutile : tout le contenu est déjà dans l'appli |
| Rappels par l'API Notification (seulement appli ouverte) | Vraies notifications programmées (`expo-notifications`), même appli fermée |
| Installer l'appli (PWA) | — (c'est l'appli du magasin) |
| Police Atkinson Hyperlegible, interligne agrandi dans tous les écrans | Seulement dans les fiches (interligne, taille) ; la police n'est pas encore embarquée dans l'appli native |
| Lien « mot de passe oublié » de l'e-mail qui ouvre « Choisis ton nouveau mot de passe » | Le lien s'ouvre dans le navigateur (site web) ; le **code** reçu par e-mail marche dans l'appli |
| Lien de confirmation d'inscription | S'ouvre dans le navigateur ; ensuite on se connecte dans l'appli |
| Partage par `navigator.share` / copie dans le presse-papiers | Feuille de partage du téléphone (`Share`), y compris pour « copier » les résultats de l'espace enseignant (pas de presse-papiers natif) |
| Avertissement « quitter la page ? » du navigateur pendant un examen | Confirmation « Rester / Quitter » au retour arrière |
| Zoom des schémas dans une `<iframe>` | Même page dans une `WebView` (écrite, jamais testée sur téléphone) |
