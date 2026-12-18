# Kamal Campus sur l'App Store et Google Play : la fiche et les questionnaires

Ce document contient tout le texte à copier dans **App Store Connect** (Apple) et dans la **Play Console**
(Google), et les réponses aux questionnaires obligatoires. Il a été écrit d'après le code de l'appli au
11/12/2026 (ce qu'elle collecte vraiment). Le guide pas à pas est dans `docs/guide-appli-mobile.md`.

> ⚠️ Règle de la fiche : **ne jamais écrire** « agréé par l'Éducation nationale », « validé par des
> professeurs » ou « conforme à 100 % au programme ». Les contenus sont rédigés à partir des programmes
> officiels et **n'ont pas été validés par des enseignants** (dit dans la confidentialité et la page Parents et écoles).

---

## 1. Choix à valider par Kamal AVANT la première publication

1. **Identifiant de l'appli** : `fr.kamalcampus.app` (Android `package` et iPhone `bundleIdentifier`, dans
   `app/app.json`). L'ancien `com.kamalcampus.app` n'avait jamais été publié, on pouvait donc le changer.
   ⚠️ **Une fois l'appli envoyée sur un magasin, cet identifiant ne peut plus jamais changer.**
   Il n'a pas besoin d'un nom de domaine acheté : c'est seulement un nom unique.
2. **Nom affiché sous l'icône** : « Kamal Campus ».
3. **Numéro de version** : `1.0.0` (dans `app/app.json`). Les numéros de construction (`versionCode`,
   `buildNumber`) sont gérés et augmentés tout seuls par EAS (`appVersionSource: remote`).
4. **iPad** : l'appli accepte l'iPad (`supportsTablet: true`), donc Apple demande aussi des captures iPad
   (elles sont prêtes). Si tu préfères ne pas viser l'iPad, il faut passer `supportsTablet` à `false`.
5. **Discussion entre amis** : voir la partie 8 (point le plus délicat pour les magasins).

---

## 2. Textes de la fiche

### Nom de l'appli (30 caractères maximum, Apple et Google)

**Kamal Campus : révisions** (24 caractères)

### Sous-titre Apple (30 caractères maximum)

**Du CP à la Terminale** (20 caractères)

### Description courte Google Play (80 caractères maximum)

**Fiches, QCM, exercices corrigés et dictées pour réviser du CP à la Terminale.** (77 caractères)

### Texte promotionnel Apple (170 caractères maximum, modifiable sans nouvelle version)

**Nouveau : la chasse aux fautes, avec 104 règles d'orthographe du CP à la Terminale et trois niveaux de difficulté. Gratuit, sans publicité.** (139 caractères)

### Description longue (4 000 caractères maximum, Apple et Google)

> Texte à coller tel quel (2 765 caractères).

```
Kamal Campus t'aide à réviser tes cours, du CP à la Terminale, dans 21 matières : mathématiques, français, physique-chimie, SVT, histoire-géographie, langues vivantes, philosophie, SES, NSI…

Tu choisis ta classe et ta matière : l'appli te propose les chapitres de ton programme, dans l'ordre de l'année.

SUR CHAQUE CHAPITRE
• Une fiche de cours claire, avec les formules et les schémas.
• Un QCM de 20 questions, corrigé tout de suite, avec une explication pour chaque réponse.
• 50 exercices, du plus simple au problème. Tu tapes ta réponse : pour environ 7 exercices sur 10, l'appli te dit tout de suite si elle est juste. Pour les autres, tu compares avec un corrigé détaillé.
• Des cartes de révision qui reviennent au bon moment.

POUR S'ENTRAÎNER PLUS LARGEMENT
• Je révise mon contrôle : un programme jour par jour jusqu'à la date du contrôle.
• Examen sur mesure, sujets type brevet et bac, bacs blancs : en temps limité, avec une note sur 20.
• Carnet d'erreurs : ce que tu as raté revient le lendemain, puis 3 jours et 7 jours plus tard.
• Test de positionnement : un bilan rapide de ce qui est acquis ou à retravailler.
• 280 dictées, du CP à la 3e et en langues, corrigées mot par mot.
• Chasse aux fautes : trouve la faute dans la phrase, avec la règle et une astuce (104 règles, trois niveaux).
• Lecture à voix haute pour les langues et les plus jeunes.

TA PROGRESSION
Chaque activité rapporte des points d'expérience. Tu montes de niveau, tu gagnes des badges, tu relèves les défis de la semaine et tu entretiens ta série de jours. Avec ton compte, ta progression est retrouvée sur le téléphone, la tablette et l'ordinateur.

AVEC LES AUTRES
• Défis entre amis sur les QCM d'un chapitre et classement de la semaine.
• Espace parent : un parent relie son compte à celui de l'enfant et suit son bilan de la semaine.
• Espace enseignant : un professeur crée une classe et donne des devoirs ; il ne voit que le pseudo et les résultats aux devoirs.

HORS CONNEXION
Les fiches, QCM et exercices sont dans l'appli : après ta première connexion, tu peux réviser sans internet.

SANS PUBLICITÉ
Kamal Campus est gratuit, sans publicité, sans achat intégré et sans traceur publicitaire. Un compte (adresse e-mail et mot de passe) sert à enregistrer ta progression ; tu peux le supprimer à tout moment depuis l'appli. Si tu as moins de 15 ans, demande l'accord d'un parent avant de créer ton compte.

À SAVOIR
Les contenus sont rédigés à partir des programmes officiels de l'Éducation nationale, mais ils n'ont pas été validés par des enseignants : un bouton « Signaler une erreur » permet de nous prévenir. Compare toujours avec ton cours et suis les consignes de ton professeur.

Une question ? kamalcampus.contact@gmail.com
```

Avant de coller : vérifier que les chiffres sont toujours justes (21 matières, 280 dictées, 104 règles, 50 exercices
et 20 questions par chapitre ; « environ 7 sur 10 » = 70,9 % d'exercices vérifiés par l'appli au 08/12/2026).

### Mots-clés Apple (100 caractères maximum, séparés par des virgules, sans espace)

```
révision,cours,fiches,QCM,exercices,brevet,bac,collège,lycée,primaire,dictée,orthographe,maths
```
(94 caractères. Inutile de répéter les mots déjà dans le nom ou le sous-titre.)

Google Play n'a pas de champ « mots-clés » : il lit la description.

### Catégorie, public, prix

| | Apple | Google |
|---|---|---|
| Catégorie principale | **Éducation** | **Éducation** |
| Catégorie secondaire | Références (facultatif) | — |
| Prix | Gratuit | Gratuit |
| Achats intégrés | Aucun | Aucun |
| Publicité | Aucune | « Contient des annonces » : **Non** |
| Public visé | — (âge calculé par le questionnaire) | **6-8, 9-12, 13-15, 16-17 et 18+** (CP → Terminale, et parents/professeurs) |
| Catégorie « Enfants » d'Apple | **Ne pas la choisir** (voir 6.3) | — |
| Langue de la fiche | Français (France) | Français (France) – fr-FR |

### Adresses à donner

| Champ | Adresse |
|---|---|
| Politique de confidentialité | https://kamalrajmuruganathan.github.io/kamal-campus/politique-confidentialite.html |
| Site / assistance (Apple « Support URL ») | https://kamalrajmuruganathan.github.io/kamal-campus/ |
| Mentions légales | https://kamalrajmuruganathan.github.io/kamal-campus/mentions-legales.html |
| E-mail de contact (public) | kamalcampus.contact@gmail.com |
| Suppression du compte (Google, lien web) | https://kamalrajmuruganathan.github.io/kamal-campus/politique-confidentialite.html (section « Supprimer ton compte », à compléter : voir 5) |

---

## 3. Images

Toutes sont dans `docs/captures-stores/` (JPEG sans transparence, accepté par les deux magasins).
Elles ont été prises sur l'appli **web** en taille téléphone/tablette (Playwright), avec un élève fictif de 3e
(« Léa ») et sans vraie donnée. Pour les refaire après un changement :
`cd app && E2E_CAPTURES_STORES=1 CHROMIUM_CHEMIN=/opt/pw-browsers/chromium npx playwright test e2e/captures-stores --trace off`.

| Dossier | Taille (pixels) | Pour |
|---|---|---|
| `iphone-6.9/` | 1320 × 2868 | App Store, iPhone 6,9 pouces (**obligatoire**) |
| `ipad-13/` | 2048 × 2732 | App Store, iPad 13 pouces (**obligatoire** tant que l'iPad est accepté) |
| `android-telephone/` | 1080 × 1920 | Google Play, téléphone (2 à 8 captures, obligatoire) |
| `android-tablette/` | 1600 × 2560 | Google Play, tablette 10 pouces (facultatif) |
| `google-play/image-presentation-1024x500.jpg` | 1024 × 500 | Google Play, « image de présentation » (**obligatoire**) |

Les 8 écrans, dans l'ordre : 1 accueil, 2 fiche de cours (triangles, Pythagore), 3 QCM corrigé (génétique),
4 exercice auto-corrigé (puissances), 5 chasse aux fautes, 6 dictées, 7 examen sur mesure, 8 ma progression.

Icônes :
- **Apple** : `app/assets/icon.png` (1024 × 1024, sans transparence) — EAS le met dans l'appli tout seul.
- **Google Play, icône de la fiche** : `app/public/icone-512.png` (512 × 512).
- Icône adaptative Android (avant-plan, fond dégradé, version monochrome d'Android 13), icône des notifications et
  écran de démarrage : fabriqués par `python3 outils/stores/generer-images.py` à partir de l'icône existante.

⚠️ Apple refuse les captures qui ne montrent pas l'appli « en vrai ». Celles-ci sont l'appli web, identique à
l'appli téléphone, sans barre du navigateur : c'est accepté en pratique, mais l'idéal sera de les **refaire
sur un vrai iPhone** (ou avec le simulateur) une fois l'appli construite.

---

## 4. Ce que l'appli collecte vraiment (relevé dans le code)

| Donnée | Où | Pourquoi | Liée au compte ? |
|---|---|---|---|
| Adresse e-mail, mot de passe (haché par Supabase) | `auth.users` | Créer et sécuriser le compte | Oui |
| Prénom saisi à l'accueil de l'appli (facultatif, l'élève peut mettre un surnom) | `profils.data` | Afficher « Salut … » | Oui |
| Progression (XP, séries, résultats de QCM et d'exercices, carnet d'erreurs, examens, dictées, réglages) | `profils.data` | Synchroniser entre appareils | Oui |
| Pseudo, avatar, niveau, XP, XP de la semaine (profil public) | `profils_publics` | Amis, défis, classement | Oui |
| Demandes d'amis, amitiés | `amities` | Amis | Oui |
| **Messages entre amis** (texte libre) | `messages` | Discussion | Oui |
| Défis (10 questions, scores, temps) | `defis_amis` | Défis entre amis | Oui |
| Lien parent ↔ enfant, codes parents | `liens_parents`, `codes_parents` | Espace parent | Oui |
| Classes rejointes (pseudo choisi pour la classe), résultats aux devoirs | `membres_classes`, `resultats_devoirs` | Espace enseignant | Oui |
| Signalements d'erreurs (texte libre, extrait, identifiant du compte) | `signalements` | Corriger le contenu | Oui (rendu anonyme si le compte est supprimé) |
| Compteurs d'usage par jour (visites, écrans, chapitres ouverts) | `stats_usage` | Savoir ce qui est utilisé | **Non** : totaux sans identifiant, sans IP, sans cookie |

**Ce que l'appli ne fait pas** : pas de publicité, pas de SDK publicitaire ni de mesure d'audience tierce
(pas de Google Analytics, Firebase Analytics, Facebook…), pas de localisation, pas d'accès aux contacts ni aux
photos, pas de micro, pas d'identifiant publicitaire (bloqué : `com.google.android.gms.permission.AD_ID`),
pas de notification envoyée par un serveur (les rappels sont programmés sur le téléphone), pas d'achat.

**Autorisations demandées sur le téléphone** :
- **Appareil photo** : seulement pour scanner le code QR d'un défi ; l'image n'est ni enregistrée ni envoyée.
- **Notifications** : rappels de révision programmés sur le téléphone, si l'élève les active.
- (Android ajoute aussi Internet, vibration et « redémarrage terminé » pour reprogrammer les rappels : sans risque.)
- La lecture à voix haute utilise la voix du téléphone, sans internet et sans enregistrer.

**Hébergeur** : Supabase, serveurs dans l'Union européenne (Irlande). Les échanges sont chiffrés (HTTPS).
Supabase garde aussi des journaux techniques des requêtes (dont l'adresse IP) pendant une courte durée ;
l'appli ne s'en sert pas.

---

## 5. Politique de confidentialité : ce qu'il faut y ajouter

Lien à donner aux deux magasins : https://kamalrajmuruganathan.github.io/kamal-campus/politique-confidentialite.html
(fichier `web-vitrine/politique-confidentialite.html`). Elle est aussi accessible **dans l'appli** (liens
« Confidentialité · Mentions légales » sur l'écran de connexion et dans Ma progression → Compte), comme l'exige Apple.

La page actuelle (3 novembre 2026) est juste sur le compte, la progression, les classes, l'hébergement et les
statistiques. **À ajouter avant l'envoi aux magasins** (à faire valider par Kamal) :

1. **Section 2 (données collectées)** : le **prénom** facultatif ; le **pseudo et le profil public** (pseudo,
   avatar, niveau, XP visibles par les autres élèves qui cherchent ce pseudo et par les amis) ; les **messages
   entre amis** ; les **défis** ; les **signalements d'erreurs** (texte écrit par l'élève, lié à son compte).
2. **Espace parent** : ce que voit le parent relié (le bilan de la semaine de l'enfant), et comment défaire le lien.
3. **Appli mobile** : autorisations (appareil photo seulement pour le code QR, rien n'est enregistré ;
   notifications programmées sur le téléphone ; voix du téléphone) ; les magasins (Apple, Google) traitent
   leurs propres données de téléchargement selon leurs politiques.
4. **Section 10 (supprimer ton compte)** : remplacer « en nous écrivant » par :
   « Dans l'appli : **Ma progression → Compte → 🗑️ Supprimer mon compte**, puis tape SUPPRIMER. Tout est effacé
   aussitôt : progression, pseudo, amis, messages, défis, classes, lien parent, adresse e-mail. Les erreurs que
   tu as signalées sont gardées sans ton nom. Tu peux aussi écrire à kamalcampus.contact@gmail.com depuis
   l'adresse de ton compte : nous effaçons tout sous 30 jours. » (Google exige ce lien web.)
5. **Section 6** : préciser que les **amis** voient le pseudo, l'avatar, le niveau et l'XP, et que seuls les deux
   amis lisent leurs messages.
6. **Durées** : progression gardée tant que le compte existe ; messages et défis effacés avec le compte ;
   journaux techniques de Supabase : quelques jours.
7. Mettre à jour la date en haut de la page.

---

## 6. Apple : « App Privacy » (Confidentialité de l'app) et autres réponses

App Store Connect → ton appli → **App Privacy** → « Get Started ».

1. « Do you or your third-party partners collect data from this app? » → **Yes**.
2. Types de données à cocher, et pour chacun :

| Type (nom Apple) | Utilisation | Lié à l'identité ? | Suivi (tracking) ? |
|---|---|---|---|
| Contact Info → **Email Address** | App Functionality | Oui | Non |
| Contact Info → **Name** (prénom facultatif) | App Functionality | Oui | Non |
| Identifiers → **User ID** (identifiant du compte, pseudo) | App Functionality | Oui | Non |
| User Content → **Emails or Text Messages** (messages entre amis) | App Functionality | Oui | Non |
| User Content → **Other User Content** (signalements, défis) | App Functionality | Oui | Non |
| Other Data → **Other Data Types** (progression scolaire) | App Functionality | Oui | Non |
| Usage Data → **Product Interaction** (compteurs anonymes) | Analytics | **Non** | Non |

   Ne PAS cocher : Location, Contacts, Health, Financial, Purchases, Browsing/Search History, Sensitive Info,
   Diagnostics, Device ID, Advertising Data, Photos or Videos, Audio.
3. « Tracking » : **No** partout (aucune donnée n'est utilisée pour de la publicité ni croisée avec d'autres
   entreprises). Pas besoin de la fenêtre « App Tracking Transparency ».
4. Le même contenu est déclaré dans le **manifeste de confidentialité** de l'appli (`ios.privacyManifests`
   dans `app/app.json`) ; les deux doivent rester d'accord.

### Autres réponses Apple

- **Chiffrement (Export Compliance)** : l'appli n'utilise que le HTTPS standard → déjà déclaré
  (`ITSAppUsesNonExemptEncryption: false`), aucune question à l'envoi.
- **Content Rights** : « Does your app contain, show, or access third-party content? » → **Yes** (les fiches
  citent des textes d'auteurs et les dictées des extraits courts ; les liens « Annales » mènent
  vers des sites d'annales, officiels ou associatifs) et « I have the necessary rights » → à confirmer par Kamal (contenus écrits pour l'appli, citations
  courtes à but pédagogique).
- **Statut de commerçant (DSA, Union européenne)** : Apple demande si tu es un « trader ». Appli gratuite, sans
  publicité ni achat, éditée par un particulier → **non-commerçant** est la réponse habituelle. Si tu réponds
  « commerçant », ton adresse et ton téléphone seront affichés publiquement dans l'UE.
- **Connexion pour la revue** : voir la partie 9.

### 6.1 Classement par âge Apple (questionnaire « Age Rating »)

Réponses (contenu) : violence, sexe, nudité, grossièretés, drogue/alcool/tabac, horreur, jeux d'argent,
concours, thèmes « matures » → **None / Non** pour tout. (Les chapitres d'histoire parlent des guerres et de la
Shoah **en texte, dans un but éducatif**, sans image violente : la réponse « None » est la règle pour un
contenu scolaire ; si tu as un doute, « Infrequent/Mild » pour « Mature/Suggestive Themes » donne au pire 9+.)

Réponses (fonctions) :
- Navigateur web sans restriction : **Non** (les liens ouvrent le navigateur du téléphone, l'appli n'en contient pas).
- **Messagerie / discussion** : **Oui** (Discussion entre amis acceptés).
- **Contenu créé par les utilisateurs** : **Oui** (messages, pseudos).
- Publicité : **Non**. Contrôle parental : **Non** (l'espace parent ne bloque rien). Vérification de l'âge : **Non**.

Avec la messagerie, Apple calcule souvent un âge **plus élevé que 4+** (le résultat exact s'affiche à la fin
du questionnaire ; il ne peut pas être deviné ici). Voir la partie 8 pour l'éviter.

### 6.2 Les règles d'Apple qui s'appliquent

- **5.1.1 (v) Suppression du compte** : obligatoire dès qu'on peut créer un compte → **fait** (Ma progression →
  Compte → 🗑️ Supprimer mon compte ; `outils/sql/suppression_compte.sql` appliqué le 14/12/2026).
- **5.1.1 (i) Politique de confidentialité dans l'appli** → **fait** (liens sur l'écran de connexion et dans le compte).
- **1.2 Contenu créé par les utilisateurs** (messages, pseudos) : Apple exige un **filtre** des contenus choquants,
  un moyen de **signaler** un message ou un utilisateur, de **bloquer** un utilisateur, et un contact publié.
  → **fait (16/12/2026)** : « ⚠️ Signaler » sur chaque message reçu (motif au choix), « 🚫 Bloquer » dans la
  Discussion et sur les demandes d'ami, liste « Comptes bloqués » dans Amis, filtre de mots grossiers (envoi
  refusé, mots masqués à la lecture), contact kamalcampus.contact@gmail.com. SQL `outils/sql/moderation_discussion.sql`
  appliqué ; signalements lisibles dans Supabase (table `messages_signales`).
- **Connexion obligatoire** : l'appli demande un compte dès l'ouverture. Apple accepte un compte quand il sert
  vraiment l'appli (synchronisation, amis, classes), mais peut demander qu'on puisse **réviser sans compte**.
  Risque de refus faible à moyen ; voir la partie 8.
- **Sign in with Apple** : pas obligatoire (l'appli n'utilise que e-mail + mot de passe, pas Google ni Facebook).

### 6.3 Pourquoi ne pas choisir la catégorie « Enfants » (Kids) d'Apple

La catégorie Kids impose : aucun lien vers l'extérieur ni demande d'autorisation sans **barrière parentale**
(par exemple un calcul réservé aux adultes), aucune mesure d'audience, aucune donnée envoyée à des tiers.
L'appli ouvre des liens (annales, confidentialité) et s'adresse aussi aux lycéens : la catégorie **Éducation**
est la bonne. Ne pas cocher « Made for Kids ».

---

## 7. Google Play : questionnaires

### 7.1 « Sécurité des données » (Data safety)

Play Console → ton appli → **Règles et programmes → Contenu de l'appli → Sécurité des données**.

1. « Votre application collecte-t-elle ou partage-t-elle des types de données utilisateur requis ? » → **Oui**.
2. « Toutes les données collectées sont-elles chiffrées en transit ? » → **Oui** (HTTPS).
3. « Quels moyens proposez-vous pour demander la suppression des données ? » →
   **« Les utilisateurs peuvent demander la suppression de leurs données »**, en donnant le lien web de la partie 2.
4. Types de données (tout est **collecté**, rien n'est **partagé** : Supabase est un sous-traitant, et ce que voient
   un ami, un parent ou un professeur vient d'une action de l'élève, ce que Google ne compte pas comme partage) :

| Catégorie Google | Type | Obligatoire ? | Finalités |
|---|---|---|---|
| Informations personnelles | **Adresse e-mail** | Obligatoire | Fonctionnement de l'appli, Gestion du compte |
| Informations personnelles | **Nom** (prénom facultatif) | Facultatif | Fonctionnement de l'appli, Personnalisation |
| Informations personnelles | **ID utilisateur** (identifiant du compte, pseudo) | Obligatoire | Fonctionnement de l'appli, Gestion du compte |
| Messages | **Autres messages dans l'appli** | Facultatif | Fonctionnement de l'appli |
| Activité dans les applis | **Interactions avec l'appli** (progression, résultats) | Obligatoire | Fonctionnement de l'appli, Personnalisation |
| Activité dans les applis | **Autre contenu généré par l'utilisateur** (signalements, défis) | Facultatif | Fonctionnement de l'appli |

   Compteurs d'usage anonymes : Google n'exige pas de déclarer des données **entièrement anonymisées**. Pour
   rester transparent, on peut quand même ajouter « Interactions avec l'appli → Données analytiques ».
   Ne rien cocher pour : localisation, données financières, santé, photos/vidéos (le QR n'est pas enregistré),
   audio, fichiers, agenda, contacts, historique web, identifiants de l'appareil, plantages/diagnostics.
5. Données traitées de façon éphémère : **Non**.

### 7.2 Classification du contenu (questionnaire IARC)

Play Console → **Contenu de l'appli → Classification du contenu** → adresse e-mail → catégorie
**« Référence, actualités ou éducation »**.

- Violence, peur, sexualité, grossièretés, drogue, alcool, tabac, jeux d'argent, discrimination : **Non**
  (même remarque que pour Apple sur les chapitres d'histoire : texte éducatif).
- « Les utilisateurs peuvent-ils interagir ou échanger du contenu ? » → **Oui** (messages entre amis, défis).
- « L'appli partage-t-elle la position de l'utilisateur ? » → **Non**.
- « Achats numériques » → **Non**.
- Résultat attendu : **PEGI 3** / ESRB « Tout public », avec la mention « **Interactions entre utilisateurs** ».

### 7.3 Public cible et règles « Familles » de Google

**Contenu de l'appli → Public cible et contenu** : cocher **6-8, 9-12, 13-15, 16-17 et 18+**.
Comme des **moins de 13 ans** sont visés (CP → 5e), l'appli entre dans le programme **« Familles »** et doit
respecter ses règles. Vérification point par point :

| Obligation (règles Familles de Google) | Kamal Campus | État |
|---|---|---|
| Publicité adaptée aux enfants uniquement, avec des SDK certifiés « Familles » | Aucune publicité, aucun SDK publicitaire | ✅ |
| Pas d'identifiant publicitaire (AAID) ni d'identifiant fixe de l'appareil pour les enfants | `AD_ID` bloqué dans `app.json`, aucun identifiant d'appareil lu | ✅ |
| Pas de localisation précise | Aucune localisation, autorisations bloquées | ✅ |
| Seulement les autorisations nécessaires | Appareil photo (QR des défis) et notifications | ✅ |
| SDK tiers conformes (aucun SDK non approuvé pour les enfants) | Supabase (client du serveur de l'appli), Expo. `expo-notifications` contient Firebase Messaging, **inactif** : pas de fichier `google-services.json`, donc aucun jeton envoyé à Google | ✅ (à revérifier si Firebase est ajouté un jour) |
| Politique de confidentialité complète, et conforme au RGPD / à la loi américaine COPPA | Existe ; compléments listés en partie 5 | ⚠️ à compléter |
| Déclarations exactes (Sécurité des données, classification) | Réponses ci-dessus | ✅ |
| Fonctions sociales : déclarées, et sans échange d'informations personnelles entre enfants sans contrôle adapté | Discussion libre entre amis acceptés, recherche par pseudo | ⚠️ voir partie 8 |
| Pas de contenu inadapté aux enfants | Contenu scolaire | ✅ |
| Suppression du compte dans l'appli + lien web | Bouton dans l'appli ; lien web = politique de confidentialité | ✅ après le SQL et la mise à jour de la politique |
| Consentement parental pour les moins de 15 ans (RGPD en France) | Annoncé dans la politique et la description, pas vérifié par l'appli | ⚠️ voir partie 8 |

Autres rubriques de « Contenu de l'appli » : **Annonces** → Non ; **Accès à l'appli** → donner le compte de test
(partie 9) ; **Applis gouvernementales / financières / santé / actualités** → Non ; **Identifiant publicitaire** →
« Non, mon appli n'utilise pas l'identifiant publicitaire ».

---

## 8. Points à trancher par Kamal avant l'envoi (ils peuvent faire refuser l'appli)

1. **La Discussion entre amis** (messages libres entre élèves, dès le CP). C'est le point le plus risqué :
   Apple (règle 1.2) exige filtre + signalement + blocage, et Google regarde de près les échanges entre enfants.
   → **Option b choisie et faite le 16/12/2026** (voir 6.2). Pour mémoire, les trois possibilités étaient :
   - **a. Masquer la Discussion dans l'appli mobile** (et la garder sur le web) — le plus simple, et l'âge
     Apple redescend probablement à 4+. Défis et classement restent.
   - **b. Ajouter « Signaler » et « Bloquer »** dans la Discussion + un filtre de mots grossiers (la table
     `amities` prévoit déjà le statut `bloquee`) — plus de travail, à faire avant l'envoi.
   - **c. Réserver la Discussion aux élèves à partir de la 4e** (ou avec l'accord du parent via l'espace parent).
2. **Compte obligatoire dès l'ouverture** : prévoir un jour un mode « sans compte » (progression gardée sur le
   téléphone seulement) réduirait le risque de refus chez Apple et éviterait de demander un e-mail aux plus jeunes.
3. **Accord parental des moins de 15 ans** → **fait (18/12/2026)** : case obligatoire à l'inscription « J’ai 15 ans ou plus,
   ou un parent est d’accord pour que je crée ce compte. » (sans elle, le compte n'est pas créé ; test `e2e/inscription.spec.js`).
4. **Politique de confidentialité** : compléments de la partie 5.
5. **Identifiant `fr.kamalcampus.app`** : définitif après le premier envoi.

---

## 9. Compte de test pour les vérificateurs (Apple et Google)

L'appli demande un compte : les deux magasins exigent un compte de test qui marche.

1. Dans l'appli (web ou téléphone), créer un compte avec une **adresse e-mail réservée aux tests** (par exemple
   un alias de kamalcampus.contact@gmail.com) et un mot de passe long. **Ne jamais le donner dans la discussion
   avec Claude.**
2. Choisir une classe (par exemple 3e), faire un QCM et quelques exercices, pour que l'appli ne soit pas vide.
3. Apple : App Store Connect → ton appli → version → **App Review Information** → « Sign-in required » → e-mail et
   mot de passe. Notes pour le vérificateur (en anglais) :
   ```
   Kamal Campus is a free French revision app for pupils (age 6 to 18). An account (email + password) is used to sync
   progress across devices. Test account provided above. Account deletion: "Ma progression" (top of home screen)
   > "Compte" > "Supprimer mon compte". The camera is only used to scan the QR code of a friend's challenge
   ("Défi à distance"). No ads, no in-app purchases, no tracking.
   ```
4. Google : Play Console → **Contenu de l'appli → Accès à l'appli** → « Tout ou partie des fonctionnalités sont
   limitées » → ajouter les mêmes identifiants et la même explication (en français ou en anglais).
5. Ne pas supprimer ce compte tant que l'appli est publiée (les vérificateurs le réutilisent à chaque mise à jour).
