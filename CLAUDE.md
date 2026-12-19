# CLAUDE.md — Kamal Campus

Contexte de reprise (discussion Cowork du 03/10/2026). À lire en entier avant d'agir.

## 1. Le projet
- **Kamal Campus** : application de révision scolaire (CP → Terminale), Expo / React Native,
  publiée sur **GitHub Pages** depuis le 04/10/2026 : https://kamalrajmuruganathan.github.io/kamal-campus/
  (appli : …/kamal-campus/app/). L'ancien site Netlify (https://kamal-campus.netlify.app) n'est plus mis à jour.
- 956 chapitres, 21 matières. Dépôt `kamalrajmuruganathan/kamal-campus`.
- Branche de travail : **`upgrade-sdk57`**. Publier = fusionner `upgrade-sdk57` dans `main`
  (`bash scripts/publier.sh`, ou sur github.com : Compare `main...upgrade-sdk57` → Pull request → Merge).
  Le workflow `.github/workflows/pages.yml` construit et publie alors le site (≈ 3 min). Dépôt **public**.
- Backend : Supabase (Postgres + RLS + RPC `security definer` + Realtime).
- L'utilisateur (Kamal) code dans un Codespace (VS Code web) et souvent depuis son téléphone.
  Il n'est pas développeur de métier : explications simples, étapes numérotées, en français.

## 2. Règles absolues
1. **Exactitude** : ne jamais inventer une réponse ou une valeur fausse. Appli scolaire → le
   **français doit être correct** (accents, élisions, accords) et les valeurs physiquement réalistes.
2. **Publication** : le site est sur GitHub Pages (pas de crédits). Publier = fusionner `upgrade-sdk57` dans `main` ;
   c'est **Kamal** qui fusionne (Claude n'a pas le droit de pousser sur `main`). Ne jamais publier ni créer
   de PR sans l'accord explicite de Kamal. Netlify (crédits épuisés jusqu'au 16/10/2026) ne sert plus qu'à rediriger.
3. **Sécurité** : ne jamais afficher ni committer la clé Supabase `sb_secret_…` (la clé publishable et
   l'URL sont publiques, protégées par RLS). Ne jamais demander de token GitHub dans le chat.
4. Ne modifier un fichier existant que si c'est demandé ; sinon créer à côté.

## 3. Pipeline des exercices
- `scripts/generer-exos.py` : contient `REGISTRE` + un hook `import gen_extra; REGISTRE.update(gen_extra.EXTRA)`.
  Il parcourt `contenu/<niveau>/{maths,physique-chimie}/<slug>/exercice.json` et **réécrit** les
  exercices des chapitres qui ont un générateur (fonction `choisir(niveau, matiere, slug)`).
- `scripts/gen_extra.py` : dict `EXTRA = {(niveau, slug): générateur → liste de 50 exos}`.
- Format d'un exo : `{id, difficulte (application|intermediaire|approfondissement|probleme), notion,
  enonce, corrige: [...], reponse}`. LaTeX entre `$…$`, virgule décimale `{,}`, milliers `\,`.
- Commandes : `python3 scripts/generer-exos.py` puis `cd app && npm run preparer && npm run qualite`.
- Le CI ne bloque que sur : `$` impair, double échappement `\\`, champ vide, nombre d'exos ≠ 10 ou 50.
  Les doublons d'énoncés ne sont que des avertissements (mais on vise 0).
- Fichiers générés à committer avec `-f` : `app/src/contenu-index.js`, `app/src/visionneuse.js`.

## 4. L'app (repères techniques)
- Navigation : `createNativeStackNavigator` dans `app/App.js` (`<Pile.Screen …>`).
- Thème : `useTheme()` → `t.couleur.{fond,texte,attenue,accent,accentTexte,surface,trait,succes,
  succesFond,erreur,erreurFond}`, `t.espace`, `t.police`, `t.rayon`.
- Rendu LaTeX : composant `VisionneuseFiche`.
- `app/src/contenu-index.js` exporte `CHAPITRES, chapitreParId, LIBELLES_NIVEAU, chapitresDe, niveaux`
  (chapitre : `{id, niveau, parcours, titre, matiere, qcm:{questions:[{enonce, choix, reponse, explication}]}}`).
- QCM générés : `aGenerateur` / `genererQuestions` (`app/lib/generateurs`), `melanger` (`app/lib/quizmix`).
- **Piège web** : sur react-native-web, `Alert.alert` est une fonction vide (rien ne s'affiche).

## 5. Déjà fait et EN LIGNE
- **Défis entre amis** (duel 1v1 asynchrone sur le QCM d'un chapitre ; les 10 questions jouées par le
  créateur sont figées et stockées pour que l'adversaire rejoue exactement les mêmes) :
  - SQL exécuté dans Supabase : table **`defis_amis`** (une table `defis` différente existait déjà),
    RLS, RPC `creer_defi_ami`, `repondre_defi_ami`, `refuser_defi_ami`, publication realtime.
  - `app/src/cloud/defis.js`, `app/src/defisContenu.js`, écran `app/src/ecrans/Defis.js`
    (onglets À jouer / Envoyés / Terminés), bouton dans `Defi.js`, route `Defis` dans `App.js`.
  - Vérifié en ligne (commit main `aa8ee479`).

## 6. Prêt mais PAS ENCORE publié : le paquet v7
Kamal a le zip `paquet_v7.zip` (dossier `paquet_v7/`). Contenu :
- `scripts/gen_extra.py` v7 (≈ 3 400 lignes) : **112 chapitres × 50 exos, 0 doublon, 0 anomalie**,
  validé avec `verifier_exos` du dépôt. Il contient notamment :
  - suppression des 556 doublons d'énoncés ; CP « le temps qui passe », solides, figures, symétrie,
    chimie 4e (NaCl n'est plus présenté comme une molécule), nucléaire, acide-base refaits ;
  - une couche d'accentuation automatique (≈ 3 400 mots corrigés, à/où contextuels, « de le » → « du ») ;
  - réécriture des chapitres aux valeurs irréalistes : Terminale premier principe, titrages, dipôle RC,
    Terminale techno probabilités conditionnelles, 5e masse volumique, et les exos de vitesse/son
    (5e, 4e, 2de, 1re, Terminale) remplacés par des situations réelles ;
  - unités kΩ/µF du dipôle RC passées en mode mathématique.
- `app/src/ecrans/Defis.js` : bouton « + Nouveau défi » remonté au-dessus du badge Netlify (web),
  confirmation « Refuser » et messages d'erreur via `window.confirm/alert` sur le web.
- `outils/patch_app.py` + `outils/polyfill_alert.js` : ajoute dans `App.js` un remplacement global de
  `Alert.alert` pour le web (toute l'appli). S'arrête si la ligne d'import attendue n'est pas trouvée.
- `outils/chapitres_sans_generateur.py` : liste les chapitres maths/PC sans générateur.
- `poser.sh` : écrit pour le Codespace (`cd /workspaces/kamal-campus`) **et il publie à la fin** →
  dans cette session, **ne pas l'exécuter tel quel**.

## 7. Ce qu'il faut faire maintenant (dans l'ordre)
1. Créer `CLAUDE.md` à partir de ce fichier.
2. Vérifier si le paquet v7 est déjà appliqué : `grep -c "def r_titrages" scripts/gen_extra.py`.
   - Si **oui** : passer à l'étape 4.
   - Si **non** : demander à Kamal de déposer `paquet_v7/` à la racine du dépôt (ou de le pousser sur
     `upgrade-sdk57`), puis appliquer **à la main** les étapes 2 à 4 de `poser.sh`
     (copie de `gen_extra.py` et `Defis.js`, `python3 paquet_v7/outils/patch_app.py`, ménage
     `patch.py` / `patch_kamal.py` / `scripts/__pycache__` + `.gitignore` avec `paquet_v7/`,
     génération, `npm run preparer`, `npm run qualite`). **Ne pas committer `paquet_v7/`.**
3. Commit unique sur `upgrade-sdk57` (message : « Exos v7 : 0 doublon, accents, valeurs réalistes ;
   alertes web ; Défis : bouton »), push sur `upgrade-sdk57` seulement, puis **demander à Kamal**
   s'il veut publier (`bash scripts/publier.sh` = 1 build).
4. Lancer `python3 paquet_v7/outils/chapitres_sans_generateur.py` (ou reproduire sa logique) : un
   chapitre était « ignoré » à la dernière génération. Lui écrire un générateur de 50 exos exacts.
5. Chercher les autres `Alert.alert` de l'appli (Amis, Discussion, Qcm, Duel, Defi…) et vérifier
   qu'ils marchent avec le correctif web.

## 8. Pistes suivantes (si Kamal le demande)
- Beaucoup de chapitres n'ont que 1 ou 2 notions (ex. 2de vecteurs, 1re dérivation, Terminale gaz parfait,
  électrolyse, lunette, etc.) → les enrichir avec des types de questions variés, valeurs réalistes.
- Petites coquilles restantes possibles : « Une urne a 4 jetons » (correct mais « contient » serait mieux),
  « g = 10 N/kg » au lycée (souvent 9,8).
- Rendu LaTeX à vérifier sur téléphone : 4e racine carrée, 2de vecteurs.

## 9. Tests à faire par Kamal après publication
- Défis : en envoyer un, y jouer avec un 2e compte, en refuser un (la fenêtre de confirmation doit s'ouvrir).
- Amis / Discussion : les confirmations doivent s'afficher sur le web.
- Exos : Terminale > Titrages, Dipôle RC, Premier principe ; 5e > Masse volumique ;
  4e > Propagation du signal ; Terminale > Cinétique chimique (texte entièrement accentué).


## 10. État au 03/10/2026 (session Claude Code)
- Étapes 1 à 5 du § 7 **faites et publiées** (main `3b8cbe6`, CI verte). Relecture faite après publication :
  Titrages, Dipôle RC, Premier principe, CP quadrillage, CM1 grands nombres justes ; 5e masse volumique
  corrigée sur `upgrade-sdk57` (« de l'aluminium », « échantillon », « a une masse de » au lieu de « pèse »).
- Paquet v7 appliqué ; générateur ajouté pour `cp/se-reperer-et-quadrillage` (fin de `gen_extra.py`,
  `r_quadrillage_cp`) → plus aucun chapitre maths/PC sans générateur.
- `generer-exos.py` : 3e atomes-ions-pH réécrit (élisions, 0 doublon, 6 questions de pH),
  élisions « d'euros », « d'obtenir »… corrigées.
- Accents corrigés dans Amis.js, Discussion.js, cloud/social.js (messages visibles sur le web).
- Les 8 écrans à `Alert.alert` utilisent 0 ou 2 boutons (dont un `cancel`) : compatibles avec le correctif web.
- **0 doublon d'énoncé sur tout le site** : les générateurs primaire de `generer-exos.py` passent par
  `_uniques()` (50 énoncés distincts, sinon erreur) ; fractions décalées par niveau (CE2, CM1, CM2, 6e
  n'ont plus les mêmes exos) ; arrondis scolaires (120 500 → 121 000) et espaces des milliers.
- Défis : bug corrigé sur `upgrade-sdk57` (non publié) — l'envoi du résultat se faisait dans un « updater »
  `setJeu`, que React peut exécuter deux fois → risque de défi créé en double. Désormais `jeuRef` + verrou `envoiRef`.
- Correctif `Alert.alert` web testé dans Chromium (message simple, confirmation OK / Annuler) : OK.
- Tests Défis / Amis avec 2 comptes : **faits le 05/10** (kamalraj28 / testeur) : amitié, défi joué, refus → OK.
- **Exercices enrichis (03/10, non publiés)** : 162 chapitres maths/PC réécrits par lots dans
  `scripts/gen_enrichi_{a,b1,b2,c1,c2,d,e,f}.py` (chargés en dernier par `generer-exos.py`, ils remplacent
  les anciens générateurs). Chaque chapitre : 50 exos, ≥ 6 notions, ≤ 15 par notion, ≥ 3 difficultés.
  Avant d'intégrer un générateur : `python3 scripts/verifier_gen.py scripts/<fichier>.py` (0 problème exigé).
  Formules : `node outils/verifier-katex.cjs` (0 erreur sur ~119 000 formules).
- Points pédagogiques à faire valider par Kamal : voir le message de synthèse de la session du 03/10
  (notions retirées car hors fiche, constantes K données, prix du kWh 0,25 €, dérivée du quotient en 1re techno…).
- **Autres matières (04/10, non publiées)** : 97 chapitres à 10 exos rééquilibrés (≥ 4 notions, ≤ 4 par notion) ;
  vérificateur `python3 scripts/verifier_json.py <niveau/matiere/slug>`. Relecture approfondie des 8 100 exos
  maths/PC : 0 erreur de calcul, 146 corrections de fond. Philosophie : accents rétablis (fiches, QCM, exos,
  flashcards) + attributions corrigées (« conquis, construit, constaté » = Bourdieu et al. ; adage scolastique ≠ Hume).
  218 « \n » littéraux remplacés par de vrais retours à la ligne (29 fichiers).
- **GitHub Pages** : `.github/workflows/pages.yml` (publie à chaque push sur `main`, adresse
  https://kamalrajmuruganathan.github.io/kamal-campus/). Testé localement. **Bloquant** : le dépôt est privé →
  Pages exige un dépôt public (gratuit) ou GitHub Pro. Ensuite : Settings → Pages → Source « GitHub Actions »,
  et ajouter l'URL dans Supabase (Authentication → URL Configuration → Redirect URLs).
- **04/10/2026 : passage à GitHub Pages réussi.** Dépôt rendu public, Pages activé (Source : GitHub Actions),
  fusion PR #1 `upgrade-sdk57` → `main` (b402d83), CI verte, déploiement OK. Pas de limite de crédits.
  Claude ne peut pas pousser sur `main` lui-même (bloqué par la sécurité) : c'est Kamal qui fusionne.
- **Netlify → redirection** (préparé le 04/10, sur `upgrade-sdk57`) : `netlify.toml` redirige tout
  (`/*` → GitHub Pages, 301) avec un build de quelques secondes (`scripts/build-redirection-netlify.sh`).
  S'activera au premier build Netlify après le 16/10 (crédits revenus). Ensuite, Kamal peut couper les builds
  Netlify (Site configuration → Build & deploy → Stop builds) : la redirection reste en ligne.
- **05/10/2026 (PR #2 publiée)** : Amis visible (bouton « 👥 Amis » en haut de l'accueil + pastille des
  demandes reçues, « 👥 Amis » dans Ma progression, lien dans Défis) ; carte « Amis et défis » ; nouveau défi :
  classe (présélectionnée) → matière → chapitre ; défi refusé affiché « Refusé » ; scores sur 10 ;
  recherche d'amis avec message si aucun résultat ; bouton Retirer ; sous-titre « 21 matières » ;
  « Réviser N cartes » ne compte que les cartes déjà étudiées (`src/coach.js`).

## 11. À faire après le 16/10/2026 : se débarrasser de Netlify (choix de Kamal en attente)
Netlify est encore relié au dépôt : il apparaît dans chaque PR (deploy-preview, Header/Redirect rules).
Ce n'est pas bloquant (build de quelques secondes, ne sert qu'à la redirection). Deux options :
1. **Garder la redirection (conseillé)** : après le 16/10 (crédits revenus), une fusion de plus → l'ancien lien
   `kamal-campus.netlify.app` renvoie vers GitHub Pages. Puis sur netlify.com : site → Site configuration →
   Build & deploy → Continuous deployment → **Stop builds** (Netlify disparaît des PR, la redirection reste).
2. **Tout supprimer** : netlify.com → site → Site configuration → General → **Delete this site**
   (l'ancien lien ne marchera plus du tout).
→ À la première session après le 16/10, **rappeler ces deux options à Kamal**.

## 12. Choix pédagogiques tranchés (05/10/2026, avec l'accord de Kamal)
Règle : **le programme officiel (docs/programme-*.txt) fait foi**, puis la fiche du chapitre.
- 1re techno dérivation : produit, quotient, 1/x et √x **retirés** (programme l. 440-441 : x², x³, somme, kf,
  polynômes de degré ≤ 3). Fiche, QCM, cartes et générateur corrigés ; remplacés par « développer puis dériver »
  et « coût marginal ».
- Prix du kWh dans les exercices : **0,20 €** (proche du tarif réglementé), et non 0,25 €.
- Notions retirées car hors programme du niveau (5e : × des relatifs, translation, v = d/t ; 4e : double
  distributivité, a√b ; 6e : moyenne ; CE2 : aire, degrés ; 3e : sigle « PGCD ») : **retrait confirmé**.
- Valeurs vérifiées et conservées : solubilité du sucre ≈ 2 000 g/L, bicarbonate 96 g/L (20 °C) ; K(FeSCN²⁺) ≈ 10²,
  K(Fe²⁺/Ag⁺) ≈ 3,2, K(Cu/Ag⁺) ≈ 2,2 × 10¹⁵ ; estérification K = 4 (eau comptée) ; saut de pH en 1re (dans la fiche).
- Nombres en lettres : orthographe de 1990 (CP–CE2) et traditionnelle (CM) — les deux sont correctes, conservées.
- **Publié le 05/10/2026** (PR #4, main `e69d0eb`, contrôle qualité et déploiement Pages verts).

## 13. Chantiers du 05/10/2026 (après la PR #4) — sur `upgrade-sdk57`, non publiés
- **Amis en temps réel** : `ecouterAmities` (cloud/social.js) + rechargement toutes les 60 s (Accueil, Amis).
  Pour l'instantané, Kamal doit exécuter **une fois** `outils/sql/realtime_amities.sql` dans Supabase (SQL Editor).
- **Ordre des chapitres** : `contenu/<niveau>/<parcours>/ordre.json` (143 fichiers, ordre de l'année scolaire),
  lu par `app/scripts/generer-index.mjs` (chapitre absent → fin de liste + avertissement).
- **50 exercices partout — TERMINÉ (05/10)** : les 956 chapitres ont 50 exercices (hors maths/PC : 10 d'origine
  gardés + 40 écrits à la main). Vérif : `python3 scripts/verifier_json.py <chemin>` (50 → ≥ 6 notions, ≤ 15/notion,
  ≥ 3 difficultés) → 776 chapitres, 0 problème. Une trentaine de fiches corrigées au passage (Descartes, BRICS,
  haute mer, Hadès/Apollon, Bauhaus, mégapole/mégalopole, fiches de langues…).
- **Audit des 956 QCM (≈ 19 000 questions) terminé** : ~20 bonnes réponses mal indexées corrigées, ~600 retouches
  (deux bonnes réponses, explications « choix A » alors que l'appli mélange les choix, unités, langues).
- Difficultés « decouverte » et « probleme » ont maintenant une étiquette dans `Exercices.js`.

## 14. Sept nouveautés (06-07/10/2026) — PR #5, PUBLIÉES le 08/10/2026 (main `59f2f71`, SQL exécutés par Kamal)
- **Appli plus rapide** : les fiches et exercices ne sont plus dans le bundle (40 Mo → 15 Mo). `generer-index.mjs`
  génère `src/contenu-lourd.{web,native}.js` (`chargerFiche(id)`, `chargerExercices(id)`) et copie les fichiers dans
  `app/public/donnees/` (ignoré par git, recréé par `npm run preparer`, étape ajoutée dans `pages.yml`). Hook `src/useFiche.js`.
- **Formules** : `app/lib/markdownmath` protège les `$…$` avant markdown-it (corrige `\\` des matrices et `\,` des milliers).
- **Exercices interactifs** : `app/lib/autocorrection` + `Exercices.js` (saisie, « Vérifier », +5 XP par exo réussi, `exosReussis`).
- **Je révise mon contrôle** : `app/lib/controle` + écran `Controle.js` (plan jour par jour, `profil.controles`).
- **Rappels web** : `src/notifications.web.js` (API Notification, appli ouverte seulement) ; PWA installable
  (`public/manifest.json`, `sw.js`, icônes).
- **Classement entre amis** (`Classement.js`, `app/lib/classement`) et **Espace parent** (`EspaceParent.js`,
  `cloud/parents.js`, `app/lib/parent`).
- **SQL à exécuter une fois par Kamal dans Supabase** : `outils/sql/realtime_amities.sql`,
  `outils/sql/classement_amis.sql`, `outils/sql/espace_parent.sql` (sans eux, l'appli affiche « pas encore activé »).
- Testé dans Chromium (téléphone simulé) : 4e racine carrée, 2de vecteurs, exercices, contrôle, classement, parent : OK.

## 15. Exercices auto-corrigés : attendus.json (10/10/2026) — sur `upgrade-sdk57`, non publié
- **65 % des exercices sont vérifiés par l'appli** (31 167 / 47 800), contre 28 % avant. Pour cela, 926 chapitres ont
  un `contenu/<niveau>/<matiere>/<slug>/attendus.json` (créé à côté, exercice.json inchangé) :
  `{ "<id>": { "reponse": "<copie exacte>", "accepte": [formes courtes] } }` ou `"ensemble": [éléments, ordre libre]`.
  Si la `reponse` d'un exercice change, la ligne est ignorée (avertissement dans `generer-index`) → mettre à jour.
- Fusion à la construction : `generer-index.mjs` (web : public/donnees ; natif : import + `fusionnerAttendus`).
- Logique : `app/lib/autocorrection` (`analyserExercice`, `comparerExercice`, `typeExercice`…), ~70 tests.
  Accents exigés en français et en langues ; articles et espaces exigés en langues ; nombres : signe, virgule,
  milliers, puissances de 10, chiffres significatifs (saisie plus précise acceptée) ; unités (m/s² = m.s-2,
  mol/L = mol·L⁻¹, MW ≠ mW) ; « f(x) = », « S = {…} », flèches, « < ».
- Vérificateur : `node app/scripts/verifier-attendus.mjs [chemins…]` (0 problème exigé ; refuse un nombre absent
  de l'énoncé/réponse/corrigé, une forme non vérifiable, une réponse « Exemple : »).
- ~88 erreurs repérées dans les exercices pendant ce travail : corrigées (voir le message de commit « Corrections »).
- **Examen sur mesure** (`src/ecrans/ExamenSurMesure.js`, `app/lib/examen/composer.js` + tests) : classe → matière →
  chapitres → format (Express 10 min, Standard 20 min, Long 40 min) ; QCM (1 pt) + exercices auto-corrigés (2 pts),
  chrono, note /20, chapitres à revoir, corrigé ; historique `profil.examens` (30 max, fusionné dans `cloud/fusion.js`).
  Carte « 🎓 Examen sur mesure » sur l'accueil (à côté de « Mode examen »). Testé dans Chromium.
- **Hors connexion (web)** : `public/sw.js` (réseau d'abord, copie de secours `kamal-campus-v1` pour l'appli et
  public/donnees) ; `src/horsLigne.{web,}.js` (`useEnLigne`, `telechargerHorsLigne`, `compterDisponibles`) ;
  bouton « 📥 Réviser sans internet » dans la liste des chapitres (`composants/HorsLigneParcours.js`) ; bandeau
  « Hors connexion » (`composants/BandeauHorsLigne.js`, dans App.js). `contenu-lourd.web.js` exporte `cheminDonnees(id)`.
  Testé dans Chromium : téléchargement de 15 chapitres, coupure réseau, rechargement, fiche lisible avec formules.
  **Ne pas changer le nom du cache** `kamal-campus-v1` (aussi dans `src/horsLigne.web.js`) : un nouveau nom effacerait les
  chapitres téléchargés par les élèves. Ménage (21/10) : quand une nouvelle page ou un nouveau bundle est mis en cache, `menage()`
  supprime les anciens fichiers `_expo/static/…` (≈ 16 Mo par publication) non cités par la page ni par ses bundles
  (morceaux chargés à la demande gardés) ; il ne touche jamais à `donnees/`.
- **Grilles d'idées (12/10/2026, non publié)** : 11 614 exercices « à rédiger » ont dans `attendus.json` une ligne
  `{ "reponse": …, "criteres": [{ "idee": "…", "mots": ["racine", …] }] }` (2 à 6 idées, 1 à 8 mots-clés ≥ 3 lettres
  une fois nettoyés). Dans `Exercices.js` : l'élève écrit, « Voir le corrigé », l'appli pré-coche les idées dont un
  mot-clé (début de mot, sans accents ; « CO₂ » = « CO2 ») est dans son texte (`detecterCriteres`), il corrige les cases
  puis « Valider ma réponse » (réussi si toutes les idées sont cochées). Vérificateur : même commande
  `node app/scripts/verifier-attendus.mjs` (mots-clés présents dans la réponse/corrigé, pas trop courts).
  Bilan : 65 % des exercices vérifiés automatiquement + 24 % guidés par une grille ≈ 89 %.
- **Calculs corrigés par l'appli (12/10/2026, non publié)** : `app/lib/expressions` (+ tests) lit une réponse-formule
  (LaTeX du corrigé ou saisie : `3x^2`, `3x²`, `√`, `sqrt`, `e^x`, `ln`, `i`) et compare par évaluation en 10 points
  (à une constante près pour « une primitive », à un facteur près pour une équation de droite/plan/cercle).
  Forme exigée selon l'énoncé : « développe/réduis/forme algébrique » (aucune somme multipliée, pas plus de termes),
  « factorise » (produit, facteurs réduits, même facteur constant), « forme canonique ». Expression juste mais pas
  sous la bonne forme → message 🟠 « Continue ! » (pas compté faux). Exclus : « démontrer/justifier/interpréter »,
  unités, d/dt, recopie possible de l'énoncé. Une grille d'idées garde la priorité. ≈ 350 exercices de maths en plus ;
  corrige aussi un ancien défaut (« E = 3(2x + 5) » était lu comme le nombre 3).
  Suite (`app/lib/expressions/autres.js` + tests) : intervalles et réunions (« ]-∞ ; 5[ ∪ [7 ; 9] », ou « x < 5 »),
  coordonnées « M(2 ; 1) » (pas « un vecteur / un point » : plusieurs réponses), équations de réaction ajustées
  (« 2 H2 + O2 -> 2 H2O », charges « Fe3+ », ordre libre, pas les noyaux) : ≈ 140 exercices de plus.
- **Publié le 13/10/2026** : PR #6 (`upgrade-sdk57` → `main`, merge `7f0be03`), contrôle qualité et déploiement Pages verts.
  Tout le § 15 est en ligne.

## 16. Carnet d'erreurs (13/10/2026) — sur `upgrade-sdk57`, non publié
- `app/lib/carnet` (+ tests) : QCM et exercices ratés → `profil.carnet` (entrées `{cle, type: qcm|exo, chapitreId, titre,
  question | exoId, etape, prochaine, echecs, maj}`), répétition espacée 1 → 3 → 7 jours, maîtrisé après 3 réussites
  dues (`profil.carnetMaitrisees`), échec = retour au début. Reprise automatique de l'ancienne réserve `profil.erreurs`.
- `Contexte.js` : `enregistrerResultat` note les QCM ; `noterExerciceCarnet` (appelé par `Exercices.js`).
  `cloud/fusion.js` : `fusionnerCarnets` (par clé, `maj` la plus récente).
- Écrans : `ModeErreurs.js` réécrit (« Mon carnet d'erreurs » : à revoir aujourd'hui / plus tard / maîtrisées, par
  chapitre) ; `CarnetExercices.js` (exercices dus, réutilise `CarteExercice` exportée par Exercices.js). Carte d'accueil
  « 📒 Mon carnet d'erreurs » (nombre à revoir aujourd'hui). Testé dans Chromium avec l'horloge avancée d'un jour.

## 17. Lecture à voix haute (13/10/2026) — sur `upgrade-sdk57`, non publié
- `app/lib/lecture` (+ tests) : `lectureActive(matiere, niveau, profil)` (langues vivantes dont l'italien, CP, CE1, ou
  réglage `profil.lecturePartout`) ; `latexEnMots` (« 3 + 4 = 7 » → « 3 plus 4 égale 7 ») ; `segmentsFiche` /
  `segmentsTexte` : chaque passage avec sa voix (tableaux de vocabulaire par colonne, gras, « citations »),
  morceaux ≤ 220 caractères (Chrome coupe les lectures longues).
- `src/parole.js` : voix it-IT, `parlerSequence` accepte `{texte, langue}`, une nouvelle lecture annule la précédente.
  `BoutonEcouter` : `texte` ou `segments`, second appui = « ⏹️ Arrêter ». Boutons dans Chapitre (fiche), Exercices
  (énoncé), Qcm (« Écouter la question » : énoncé + réponses A, B…), Flashcards, RevisionSRS.
  Réglage dans Profil : « Bouton « Écouter » dans toutes les matières ». Testé dans Chromium (voix espionnées).

## 18. Schémas dans les fiches (13/10/2026) — sur `upgrade-sdk57`, non publié
- `outils/schemas/base.mjs` (style « papier », `texte`, `fleche`, `boite`, `repere`, `courbe`, `frise` à l'échelle…) ;
  lots `outils/schemas/lot_{maths_primaire,maths_college,maths_lycee,pc,svt,histgeo,techno}.mjs` (SCHEMAS + POSES) ;
  `node outils/poser-schemas.mjs [lot_x.mjs] [--dry-run]` pose chaque schéma sous le titre de section voulu, avec une
  légende visible, entre `<!-- schema:<cle> -->` et `<!-- /schema -->` (relançable : remplace le bloc). Ne pas éditer
  ces blocs à la main : corriger le lot puis relancer. Les anciens `<!-- schema:auto -->` (outils/generer-schemas.mjs)
  restent.
- ≈ 990 schémas dans ≈ 460 fiches (maths, PC, SVT/sciences, hist-géo, techno/SI/SNT/NSI), chacun regardé en aperçu PNG.
  Pas de carte géographique dessinée à main levée.

## 19. Relecture approfondie des 956 fiches (15/10/2026) — sur `upgrade-sdk57`, non publié
- Les 956 fiches ont été relues en entier en 24 lots (commits « Relecture des fiches : lot r00 » … « r23 »). On a corrigé les erreurs
  de fond (faits, dates, définitions, attributions, valeurs), le français et les exemples dans les langues étudiées. Quand la même
  erreur se trouvait dans le QCM, les cartes, les exercices non générés ou attendus.json du chapitre, elle y a été corrigée aussi.
  Blocs de schémas non touchés.
- Contrôles après la relecture : `npm test` (541 OK), `verifier-attendus` (0 problème), `verifier-contenu` (OK), KaTeX (154 086 formules, 0 erreur).
- Les points qui demandent une décision de Kamal (hors programme, conventions, faits à vérifier) sont listés dans
  `docs/relecture-a-trancher.md`, et ils n'ont pas été modifiés.
- **16/10/2026 : Kamal a choisi l'option 1 (garder la redirection).** `netlify.toml` (redirection 301) est déjà sur `main`.
  Elle s'active au prochain build Netlify de `main`, c'est-à-dire à la fusion de la PR #7. Ensuite, Kamal clique sur
  « Stop builds » dans Netlify (Site configuration → Build & deploy → Continuous deployment).
- **Publié le 16/10/2026** : PR #7 fusionnée à la demande de Kamal (main `3ec77c9`). Contrôle qualité et déploiement
  Pages verts. Les § 16 à 19 sont en ligne. La redirection Netlify s'active avec ce build ; il reste à Kamal à cliquer sur « Stop builds ».

## 20. Points à trancher traités (17/10/2026) — sur `upgrade-sdk57`, non publié
- Kamal a dit « continue » : les points de `docs/relecture-a-trancher.md` ont été traités selon la règle du § 12
  (programme officiel), en 4 lots (commits « Points à trancher (lot A/B/C/D) »). Détail et **questions restantes**
  dans `docs/relecture-a-trancher.md` (section « Encore à décider par Kamal »).
- Nouveaux générateurs de QCM (`app/lib/generateurs/modeles.js`) : `eqSimple5e`, `conversionDureeCM1`, `fractionSomme6e`,
  `fractionSomme5e`, `penseUnNombre6e`, `motifEvolutif6e`, `schemaBarres6e`. `dilution()` accepte `uniteC: ''` (g/L ou mol/L).
- Contrôles : `npm test` 546 OK, attendus 0 problème, contenu OK, KaTeX 0 erreur.
- **Suite (17/10, « fais tout »)** : questions restantes tranchées (détail en fin de `docs/relecture-a-trancher.md`).
  Nouveaux chapitres : `seconde/maths/information-chiffree` (générateur `scripts/gen_enrichi_g.py`),
  `premiere-techno/pc-maths-sti2d-stl/derivees` et `primitives` (exercices écrits à la main). 959 chapitres.
  `g2_calcul_numerique_algebrique` (gen_extra.py) réécrit. Incertitudes harmonisées (a/√3, arrondi au plus proche).
- **Publié le 17/10/2026** : PR #8 fusionnée (main `4bc5bfb`), contrôle qualité et déploiement Pages verts. Attention :
  le CI (`node app/scripts/verifier-qualite.mjs`) exige **exactement 20 questions de QCM et 12 cartes** par chapitre.
- **Après la PR #8 (sur `upgrade-sdk57`, non publié)** : autocorrection — sens des évolutions contrôlé (« baisse » ≠ « +25 % »),
  puissances « 2^8 », a√b, vecteurs « −2i + 7j », division euclidienne, angles en π (`app/lib/expressions/exactes.js`) ;
  107 exercices de plus vérifiés (66,4 %). 1re PC : titrages colorimétriques seulement, schéma `montage-titrage-colorimetrique`.

## 21. Zoom, signalements, voix, autocorrection (18/10/2026)
- **Zoom sur les schémas** : toucher un schéma l'ouvre en plein écran (pincement, double-tap, + / −, déplacement, Échap/retour) :
  `app/src/composants/ZoomSchema{,.web}.js`, `pageZoomSchema.js`, `preparer-katex.mjs`. Version native écrite, non testée sur téléphone.
- **« ⚠️ Signaler une erreur »** (fiche, QCM, exercices) → table Supabase `signalements` (insertion seule, aucune lecture par
  l'appli). **Kamal doit exécuter une fois `outils/sql/signalements.sql`** dans Supabase (SQL Editor). Lecture : Table editor.
- ~~Relecture par un professeur~~ : **retirée le 16/12/2026** à la demande de Kamal (voir § 39).
- **Lecture à voix haute** : détection de langue par indices (titres français lus en français dans les fiches de langues).
- **Autocorrection** : comparaisons/encadrements, limites ±∞, égalités de calcul, équations de mise en problème (5e) → 66,8 %.
- **Publié le 18/10/2026** : PR #9 fusionnée (main `4f86faf`), contrôle qualité et déploiement Pages verts. Tout le § 21 est en ligne
  (le bouton « Signaler une erreur » n'enregistre rien tant que `outils/sql/signalements.sql` n'a pas été exécuté).

## 22. Dictées, sujets, bilan parent (18/10/2026)
- **Dictées** : `dictees/*.json` (140 dictées originales : 12 par niveau CP → 3e, 8 par langue). Règle : `phrases.join(' ') === texte`.
  Logique `app/lib/dictee` (comparaison mot par mot, types de fautes, note /10) ; écran `Dictees.js` (carte « ✍️ Dictées ») ;
  `src/dictees-donnees.{web,native}.js` (web : `public/donnees/dictees/`, chargé à l'ouverture) ; XP `enregistrerDictee`, `profil.dictees`.
- **Sujets** : 17 sujets originaux de maths/PC ajoutés (195 au total). `outils/verifier-katex.cjs` ne couvre pas `sujets/`.
- **Espace parent** : bilan de la semaine (comparaison semaine d'avant, carnet, examens, contrôles, conseils, partage).
  **Kamal doit exécuter une fois `outils/sql/espace_parent_v2.sql`** (sans lui, ces rubriques restent masquées).
- Relecture indépendante des 140 dictées et 17 sujets : aucune faute dans les textes, 7 retouches (étiquettes, énoncés).
- **Publié le 18/10/2026** : PR #10 fusionnée (main `e823310`), contrôle qualité et déploiement Pages verts. Tout le § 22 est en ligne.
- **21/10/2026 : Kamal a exécuté `outils/sql/signalements.sql` et `outils/sql/espace_parent_v2.sql` dans Supabase.**
  Les signalements sont enregistrés (Table editor → signalements) et le bilan parent complet est actif.
- **Publié le 21/10/2026** : PR #11 fusionnée (main `bfb7f21`). Corrections après vérification en ligne : virgule décimale
  dans les QCM générés (`nombreLatex`), vitrine lisible sur téléphone avec des textes exacts, ménage du cache hors ligne (`menage()`).

## 23. Les 9 chantiers du 21/10/2026 — PUBLIÉS le 22/10/2026 (PR #12, main `56bfff2`)
- **Signalements** : lisibles directement par Claude avec l'outil Supabase (projet `zxhxevucpuudknyfidla`,
  `select … from signalements where not traite`). Au 21/10 : table vide.
- **Sujets** : `node outils/verifier-katex.cjs` couvre aussi `sujets/` (0 erreur). Brevet de français noté sur 100 (réécriture dans
  les 18 pts de grammaire) ; parties de sciences du DNB = 30 min, 25 pts.
- **Épreuve en conditions réelles** : `app/lib/epreuve` + `Epreuve.js` (chrono, pause, reprise, auto-évaluation question par question,
  note /20 selon le barème du sujet ou estimation annoncée), `profil.epreuves` (30 max, fusionné).
- **Révisions de vacances** (`app/lib/vacances`, `Vacances.js`, `profil.vacances`) ; **défis de la semaine** (`app/lib/defisSemaine`,
  `DefisSemaine.js`, `profil.semaine`, bonus une seule fois) ; 16 badges de plus ; bannières `composants/Annonces.js`.
- **Dictées** : 280 (24 par niveau CP–3e, 16 par langue), relues indépendamment.
- **Autocorrection** : 70,0 % des exercices vérifiés (`node app/scripts/verifier-attendus.mjs`).
- **Appli mobile** : `app/eas.json`, guide `docs/guide-appli-mobile.md` ; données natives générées dans `app/donnees-natif/` (ignoré
  par git, recréé par `npm run preparer`). Jamais testée sur un vrai téléphone.
- **Chargement à la demande** : QCM, cartes, sujets et quiz ne sont plus dans le bundle (16 Mo → 2,1 Mo). Utiliser `src/useContenu.js`
  (`useQcm`, `useCartes`, `useSujet`, `chargerQcm`…) ; ne plus lire `chapitre.qcm`, `chapitre.flashcards`, `sujet.contenu`,
  `quiz.questions`. Écrans rares chargés à part via `src/ecransParesseux{,.web}.js`.
- Correctif : `fusionnerDictees` n'était pas importé dans `cloud/fusion.js` (synchronisation en erreur en ligne).

## 24. Chasse aux bugs et retouches (24/10/2026) — PUBLIÉES le 29/10/2026 (PR #13, main `21b737b`)
- **QCM : les choix n'étaient pas mélangés** (bonne réponse surtout en A/B) → `melangerChoix` (`lib/quizmix.js`) dans Qcm, Duel,
  Mode examen, examen sur mesure ; les questions dont l'explication cite une lettre gardent leur ordre. Ne plus écrire « choix A ».
- Générateurs de QCM : `sansDoublons` + `completerQuestions` (complétés par la banque du chapitre). Notions affichées accentuées.
- Recherche dans les titres de sections (`src/sections-recherche.js`, généré). À propos calculé depuis l'index. SRS : cartes déjà
  étudiées seulement. Carnet : `marquerOrigine`. Jeux au hasard dans la classe de l'élève. `src/partage.web.js`,
  `src/useConfirmerSortie.js` (confirmation avant de quitter un examen/dictée).
- Quiz : « Bac blanc » réservé à la 1re/Tle ; 3e = « Brevet blanc » ; 6e-4e et 2de = « Évaluation ».
- Lycée : g = 9,8 N/kg partout (le collège peut garder 10 si l'énoncé le dit). « Une urne contient ».
- Autocorrection : 70,8 % (clés `ordre`, `groupes`, `exacte` dans attendus.json ; `edo.js`).

## 25. Page « Parents et écoles » — PUBLIÉE le 30/10/2026 (PR #14, main `01c8ab7`)
- `web-vitrine/parents-et-ecoles.html` (lien dans l'en-tête et le pied de page de l'accueil), imprimable sur 2 pages A4.
- Textes à envoyer : `docs/presentation-parents-ecoles.md` (+ PDF). Contact : kamalcampus.contact@gmail.com.
- Ne jamais y promettre : agrément de l'Éducation nationale, contenus « validés par des professeurs », appli dans les stores.

## 26. Campagne de tests unitaires (03/11/2026) — PUBLIÉE le 03/11/2026 (PR #15, main `393b933`)
- 744 → 1 214 tests (`cd app && npm test`, ≈ 16 s). Tests clés à garder verts :
  `lib/autocorrection/coherence.test.js` (chaque bonne réponse des 34 000 exercices vérifiables est acceptée),
  `lib/generateurs/verification.test.js` (64 générateurs recalculés), `lib/fusion/fusion.test.js` (synchro sans perte,
  ordre indifférent ; recense les champs du profil), `lib/contenu-qcm.test.js` (959 QCM + quiz), `lib/solveur/aleatoire.test.js`.
- Bugs corrigés : choix de QCM encore non mélangés et ~70 questions écartées à tort ; XP du jour / de la semaine perdus à
  la synchro ; -x² mal lu par le résolveur, cos/sin inutilisable ; réponses fausses acceptées (131 pour 130, étiquettes
  échangées, constante de primitive) ; note 16,25 → 16 ; lecture à voix haute des formules ; jours UTC au lieu du jour local.
- `app/lib/format-calcul.js` (écriture des nombres des outils) ; BigInt utilisé dans suites/arithmétique/dérivation (build web OK).

## 27. Les 8 chantiers du 03/11/2026 — PUBLIÉS le 03/11/2026 (PR #16, main `7d377b0`)
- **Sécurité Supabase** (`outils/sql/securite_fonctions.sql`, APPLIQUÉ) : fonctions des défis réservées à `authenticated`.
  À faire par Kamal : Authentication → activer « Leaked password protection » (si l'offre le permet).
  La base contient aussi des tables/fonctions `thaayam_*` qui ne sont PAS à Kamal Campus : ne pas y toucher.
- **Mentions légales** : `web-vitrine/mentions-legales.html`, éditeur « Muruganathan KAMALRAJ » (nom KAMALRAJ, prénom
  Muruganathan, donnés par Kamal le 03/11). Confidentialité : données en Irlande (eu-west-1), pas en Allemagne.
- **Supabase gratuit** (pause après 7 jours) : `.github/workflows/supabase-actif.yml` appelle `rpc/ping` tous les 2 jours
  (actif seulement une fois sur `main`).
- **Statistiques anonymes** (`outils/sql/statistiques_usage.sql`, APPLIQUÉ) : table `stats_usage` (totaux par jour), RPC
  `compter_usage`, vue `stats_resume_7j` ; appli : `src/cloud/stats.js`, `lib/statsUsage`, `onStateChange` dans App.js.
- **Tests des écrans** : `app/e2e/*.spec.js` (14 scénarios, Playwright, Supabase simulé), `.github/workflows/e2e.yml` ;
  en local : `cd app && E2E_RECONSTRUIRE=1 CHROMIUM_CHEMIN=/opt/pw-browsers/chromium npx playwright test`.
- **Espace enseignant** (`outils/sql/espace_enseignant.sql`, APPLIQUÉ) : classes, code, devoirs, résultats ; `lib/enseignant`,
  `src/cloud/enseignant.js`, écrans `EspaceEnseignant.js` / `MesClasses.js`. L'enseignant ne voit que pseudo + résultats.
- **Accessibilité** : plugin Babel web `app/scripts/babel-etat-accessible.cjs` (accessibilityState → aria-*), `lib/accessibilite`,
  `src/accessibiliteWeb*.js` ; réglages Profil : police Atkinson Hyperlegible (OFL, `app/public/polices/`), interligne, animations.
- **23 chapitres enrichis** : `scripts/gen_enrichi_h.py` (relancer `python3 scripts/gen_enrichi_h.py --attendus` après
  `generer-exos.py`). Autocorrection 70,9 %.
- Le contrôle qualité GitHub lance `npm test` SANS installer les paquets : un test qui a besoin d'un paquet npm doit se sauter
  s'il est absent (modèle : `lib/accessibilite/babel-etat.test.js`, `lib/generateurs/verification.test.js` pour katex).
- `supabase-actif.yml` lancé à la main le 03/11 : « ok » reçu (vert).

## 28. Réglages faits par Kamal (04/11/2026)
- Supabase « Leaked password protection » : **réservée à l'offre Pro** → impossible en gratuit, abandonné. Longueur minimale
  du mot de passe laissée à 6 (l'écran Connexion affiche « 6 caractères minimum »). Ne pas activer le Captcha (l'appli ne le gère pas).
- Les tables `thaayam_*` de Supabase viennent de l'autre projet de Kamal (« thaayam », aussi sur Netlify) : ne jamais y toucher.
- **Netlify : « Stopped builds » activé** (Developer settings → Build settings). Les crédits Netlify sont de nouveau épuisés ;
  l'ancien lien kamal-campus.netlify.app ne répondait pas le 04/11. Rien à faire : le vrai site est GitHub Pages ;
  ne partager que l'adresse github.io.
- **Thème « 💎 Bleu cristal »** (04/11, PUBLIÉ le 15/11, PR #17, main `c950fae`) : 4e choix d'apparence dans Profil (`themePref: 'cristal'`). Palette `CRISTAL`
  dans `src/theme.js` (claire, bleu glacier, textes ≥ 4,5:1, testé dans `lib/affichage.test.js`) ; `theme(sombre, { palette })`,
  passé par `useTheme` et App.js. Test d'écran `app/e2e/theme.spec.js`.

## 29. Mot de passe oublié (15/11/2026) — PUBLIÉ le 05/12/2026 (PR #18, main `6ce7f5a`)
- Écran `Connexion.js` : lien « Mot de passe oublié ? » → e-mail → `resetPasswordForEmail` → code provisoire (modèle « Reset
  Password » avec `{{ .Token }}`, valable 10 min = « Email OTP expiration » 600 s) → `verifyOtp({type:'recovery'})` puis
  `updateUser({password})` (`AuthContexte.reinitialiserMotDePasse` ; `recuperation` garde l'écran de connexion affiché pendant ce temps,
  App.js). Règles et messages : `app/lib/motDePasse` (+ tests). Test d'écran `app/e2e/mot-de-passe.spec.js`.
- « Confirm email » est désactivé dans Supabase (les 2 comptes ont été confirmés à la création).
- **À faire par Kamal** (guide `docs/guide-mot-de-passe-oublie.md`) : OTP 600 s, modèle d'e-mail en français, et **SMTP personnalisé**
  (Gmail kamalcampus.contact@gmail.com + mot de passe d'application) : le SMTP par défaut de Supabase n'envoie qu'aux membres de l'équipe.

## 30. Chantiers du 08/12/2026 — PUBLIÉS le 08/12/2026 (PR #19, main `cdfa20c`, SQL appliqués par Claude)
- **Pause Supabase (fin nov.)** : projet en pause → « Load failed » partout (connexion, synchro, mot de passe oublié). Relancé le 05/12
  (`restore_project`). Cause : l'ancien ping (`select 'ok'`, tous les 2 jours) ne comptait pas comme activité.
  `outils/sql/ping_actif.sql` (APPLIQUÉ) : `ping()` écrit dans `public.battement` ; `supabase-actif.yml` tourne **chaque jour**
  (actif seulement une fois sur `main`) et échoue visiblement (e-mail GitHub) si Supabase ne répond plus.
- **Mot de passe** : si l'e-mail contient un LIEN (modèle Supabase non modifié), l'appli ouvre « Choisis ton nouveau mot de passe »
  (`LIEN_AUTH` lu dans `cloud/supabase.js` avant `createClient`, `analyserLienAuth` dans `lib/motDePasse`, `lienRecuperation`
  dans AuthContexte) ; lien expiré → message + « Mot de passe oublié ». `redirectTo` = page actuelle. Ma progression → Compte →
  « 🔑 Changer mon mot de passe » (`composants/FormulaireNouveauMotDePasse.js`).
  Au 06/12, l'e-mail reçu par Kamal contenait encore un lien : **réglages Supabase toujours à faire par Kamal** (modèle avec
  `{{ .Token }}`, OTP 600 s, Site URL = github.io/…/app/, SMTP Gmail) — guide `docs/guide-mot-de-passe-oublie.md`.
- **Tableau de bord** (`outils/sql/tableau_de_bord.sql`, APPLIQUÉ) : table `administrateurs` (compte kamalraj_28 seulement),
  RPC `est_administrateur()`, `tableau_de_bord()` (totaux : comptes, visites 30 j, écrans, chapitres, signalements, amis/défis/
  classes, dernier ping). Écran `TableauDeBord.js`, bouton dans Ma progression visible seulement pour l'administrateur.
  Constat du 08/12 : `stats_usage` vide et profils non mis à jour depuis le 05/10 = personne n'a utilisé l'appli connecté
  (synchro testée en SQL : elle marche).
- **Test de positionnement** (`lib/positionnement` + tests, `Positionnement.js`, carte « 🧭 » sur l'accueil) : ~15 QCM répartis
  sur tous les chapitres de l'année (ordre du programme), « Je ne sais pas », bilan acquis / fragile / à travailler, chapitres
  prioritaires cliquables. Historique `profil.positionnements` (10 max, fusionné dans `cloud/fusion.js`).
- Terminale ondes : notion « plusieurs-sources » → tous les chapitres ont ≥ 6 notions (§ 8 « 1 ou 2 notions » est réglé).
- Autocorrection : 70,9 % auto + 24,3 % grilles d'idées ; les 4,8 % restants (2 325) sont surtout des réponses ouvertes
  (« Exemple : », productions libres, démonstrations, code) : peu convertibles.
- Contrôles : `npm test` 1 257 OK ; e2e 22/22 (nouveaux : changer-mot-de-passe, tableau-de-bord, positionnement, lien e-mail).

## 31. Grand balayage de bout en bout (09/12/2026)
- Robots Playwright lancés à la demande (≈ 2 h, pas dans le CI) : `cd app && E2E_BALAYAGE=1 CHROMIUM_CHEMIN=/opt/pw-browsers/chromium
  npx playwright test e2e/balayage --trace off` (option `E2E_FILTRE=troisieme/maths,cp/francais` pour une partie).
  - `e2e/balayage/chapitres.spec.js` : pour chacun des 959 chapitres, fiche, QCM complet (20 réponses + explications), cartes,
    50 exercices ; tape la bonne réponse (forme « élève », via `recopies`) des exercices auto-corrigés et exige ✅.
  - `e2e/balayage/ecrans.spec.js` : 43 écrans, chaque bouton touché (sauf supprimer / déconnecter / envoyer / partager…).
  - Relevé : erreurs JS/console, `.katex-error`, LaTeX visible en clair, « undefined », « NaN », « [object Object] »
    (pas « null » : zéro en allemand). Rapports JSON dans `app/e2e-balayage/` (ignoré par git).
  - Accès direct aux écrans : `window.__kcNav` (App.js), posé seulement si le test définit `window.__KC_E2E__`.
  - Piège : deux lancements Playwright en même temps partagent le serveur du port 4173 ; quand le premier finit, le second
    reçoit « ERR_CONNECTION_REFUSED ». Lancer un seul balayage à la fois.
- Résultat du 09/12 : 43 écrans sans erreur ; 959 chapitres : une seule erreur (1re STL chimie verte, 11 énoncés avec
  `$…$\ \mathrm{g\cdot mol^{-1}}` → unité hors formule), corrigée. `scripts/verifier-qualite.mjs` refuse désormais toute
  commande LaTeX hors des `$…$` (fiches, QCM, cartes, exercices).
- Le bandeau « non relu par un professeur » reste : le balayage vérifie l'affichage, pas l'exactitude pédagogique.

## 32. Chasse aux fautes (09/12/2026)
- Module d'orthographe original (sur le principe « trouve la faute dans la phrase ») : **55 règles** du CP à la Terminale
  (`orthographe/regles.json` : id, niveau, thème, titre, règle, astuce, exemples) et **1 000 phrases originales**
  (`orthographe/phrases/<règle>.json` : 18 ou 19 par règle, ≈ 60 % avec UNE faute de la règle, ≈ 40 % justes avec le piège).
  Consignes d'écriture : `orthographe/CONSIGNES.md`. Vérificateur : `node app/scripts/verifier-orthographe.mjs` (0 problème exigé ;
  aussi testé dans `lib/orthographe/orthographe.test.js`). Phrases écrites puis relues par des agents indépendants.
- Logique `app/lib/orthographe` (+ tests) : `decouper`/`corriger`/`juger` (faute sur un ou plusieurs mots, `rang` si le mot apparaît
  plusieurs fois), parcours adaptatif `choisirPhrase` (3 règles en cours dans l'ordre du programme + 30 % de révisions dues),
  maîtrise = 4 bonnes réponses de suite (5 essais min.), ou 2 sans erreur pour une règle d'une classe précédente ; rappels 3, 7, 15, 30 j.
  `profil.orthographe` fusionné entre appareils (`fusionnerOrthographe`, commutative/associative, dans `cloud/fusion.js`).
- Écran `src/ecrans/Orthographe.js` (route `Orthographe`, carte « 🔎 Chasse aux fautes » sur l'accueil) : série de 10, mots à toucher,
  « Pas de faute », correction + règle + astuce, « Écouter » au CP/CE1, XP (2 par bonne réponse, +5 si 10/10), entraînement par règle,
  « Signaler une erreur » (`orthographe/<règle>`, `exo:<id>`). Données : `public/donnees/orthographe.json` (web) /
  `donnees-natif/orthographe.js`, créés par `npm run preparer`. Test d'écran `app/e2e/orthographe.spec.js` ; écran ajouté au balayage.
- **Publié le 09/12/2026** (PR #21, main `2b3ead7`, contrôles et déploiement verts) ; testé par Kamal sur son téléphone : OK.
- Relu par 3 relecteurs indépendants puis par Claude (≈ 35 phrases corrigées : ambiguïtés, hors règle, tolérances de 1976 sur vu + infinitif
  → seules les fautes sur « fait » + infinitif sont comptées). Balayage des 44 écrans : 0 erreur.
- **Niveaux et 49 480 phrases (10-11/12/2026) — PUBLIÉ le 11/12/2026 (PR #22, main `5862c9b`)** : 3 niveaux au choix — Débutant (0 ou 1 faute),
  Intermédiaire (plus dur, 0 ou 1 faute), Expert (0, 1 ou plusieurs fautes : champ `fautes: [{mot, correction, rang?, regle?}]`, une faute
  secondaire porte une `regle` de niveau ≤). **104 règles** (CP → Terminale). Phrases rangées par règle et par lot :
  `orthographe/phrases/<règle>/01.json` (phrases d'origine), `02.json` débutant, `03.json` intermédiaire, `04.json` expert (160 chacun).
  Outils : `node app/scripts/formater-orthographe.mjs <règle>` puis `node app/scripts/verifier-orthographe.mjs [<règle>]` (sans argument :
  aussi les doublons entre règles ; 0 problème exigé). Proportions contrôlées : débutant/intermédiaire 40–75 % avec faute ; expert 15–40 %
  justes et ≥ 25 % à plusieurs fautes. Chaque règle écrite par un agent puis relue phrase par phrase par un relecteur indépendant
  (genre inconnu de je/tu/nous/vous et des noms épicènes évité, faute jamais lisible comme juste, aucune faute sur une graphie de 1990
  ni sur un cas discuté). Les 1 000 phrases d'origine relues avec les mêmes critères. Test d'écran `e2e/orthographe.spec.js` : 3/3.
  Choix validés par Kamal le 11/12 (« tout est bon ») : « avoir à faire à » compté faux (règle affaire) ; « après que + subjonctif » compté faux ;
  « J'espère que tu ailles mieux » compté faux ; 6 paires de paronymes en plus de la liste ; « connection » compté faux.
- **Défis de la semaine « chasse aux fautes » (11/12/2026, non publié)** : famille `orthographe` dans `lib/defisSemaine` :
  `orthoJustes` (« Réponds juste à 15/25 phrases… », compteur noté par `noterOrthographe`) et `orthoParfaite` (« Termine 1/2 série(s)…
  sans erreur », noté par `terminerSerieOrthographe`). Champ `depuis: '2026-12-21'` (publié le lundi 14/12 → reporté d'une semaine) : un défi daté n'entre dans le tirage qu'à partir
  de ce lundi. **Règle : tout nouveau défi s'ajoute en FIN de catalogue avec un `depuis` futur** (sinon les défis de la semaine en
  cours changent pour tout le monde) ; `defisSemaine-fige.test.js` fige les semaines de 2025 au 20/12/2026.
  Bug corrigé au passage : après plusieurs bonnes réponses, une règle maîtrisée en cours de série faisait choisir une règle non
  chargée → « Phrase suivante » ne faisait plus rien (`choisirPhrase` finit maintenant la série avec les règles chargées).

## 33. Les 6 chantiers du 11/12/2026 (« On fait tt ») — PUBLIÉS le 14/12/2026 (PR #23, main `0522939`)
Écrits par des agents dans des worktrees, fusionnés, puis relus par des relecteurs indépendants.
- **Défis de la semaine « chasse aux fautes »** + correctif « Phrase suivante » bloqué (voir § 32). Défis datés `depuis: '2026-12-21'`.
- **Devoirs « chasse aux fautes »** dans l'Espace enseignant (`lib/enseignant`, `cloud/enseignant.js`, `useReglesOrthographe.js`,
  `Orthographe.js` param `devoir`). SQL `outils/sql/devoirs_orthographe.sql` APPLIQUÉ par Claude le 14/12.
  Limites : score déclaré par l'appli, existence de la règle non vérifiée en SQL.
- **Visibilité** : `outils/generer-vitrine-classes.mjs` (14 pages par classe + sitemap.xml/robots.txt, générés dans pages.yml) ;
  `web-vitrine/affiche.html` (QR : `outils/generer-qr-affiche.mjs`) ; `docs/kit-communication.md` ; écran `InviterAmi.js` (`lib/invitation`).
  À faire par Kamal après publication : Google Search Console. Les nombres écrits dans l'affiche/l'index ne se mettent pas à jour seuls.
- **Calcul mental** (`lib/calculMental`, `CalculMental.js`, `profil.calculMental`, `terminerCalculMental`) : 14 classes × 3 niveaux,
  série de 10 ou 60 s ; ≈ 66 000 questions recalculées par un programme indépendant : 0 erreur.
- **Conjugaison éclair** (`conjugaison/verbes.json` : 196 verbes, données dérivées de verbecc/Verbiste — licence à vérifier ;
  `lib/conjugaison`, `Conjugaison.js`, `profil.conjugaison`) ; vérif `node app/scripts/verifier-conjugaison.mjs`. Relu : 0 forme fausse.
  Champ `auxiliaireAdmis` (« il a apparu » accepté sans être affiché). Répartition des temps par classe non comparée aux programmes de
  français (absents de docs/) : conditionnel en CM2 et aller/faire/dire/venir en CE2 à faire confirmer.
- **Vocabulaire** (`vocabulaire/<langue>/<thème>.json` : 6 624 mots, 4 langues, 28 thèmes ; `lib/vocabulaire`, `Vocabulaire.js`,
  `profil.vocabulaire`) ; vérif `node app/scripts/verifier-vocabulaire.mjs` (le champ `fr` doit être identique pour un même id dans
  les 4 langues). Relu par 4 relecteurs (≈ 165 corrections). Phrase à trous : seules les variantes au même article sont acceptées.
- **Stores** : `app/app.json` (identifiant `fr.kamalcampus.app`, définitif au 1er envoi — à valider), `eas.json`, `expo-splash-screen`,
  images `outils/stores/generer-images.py`, `docs/fiche-stores.md`, `docs/captures-stores/`, `docs/guide-appli-mobile.md`.
  **Suppression du compte** dans l'appli (Compte → « 🗑️ Supprimer mon compte ») : SQL `outils/sql/suppression_compte.sql` APPLIQUÉ par Claude le 14/12.
  Liens Confidentialité/Mentions légales dans l'appli. **Bloquant avant envoi** : la Discussion entre amis n'a ni « Signaler » ni
  « Bloquer » (règle Apple 1.2) — choix de Kamal attendu.
- Contrôles : `npm test` 1 352 OK ; e2e 77 OK ; balayage complet (959 chapitres + tous les écrans) : 0 erreur ; CI et déploiement Pages verts.

## 34. Accueil simplifié (14/12/2026) — PUBLIÉ le 14/12/2026 (PR #24, main `543ce09`)
- `src/ecrans/Accueil.js` : barre de 4 onglets en bas (🏠 Accueil, 🎯 S’entraîner, 📝 Examens, 👥 Ensemble ; état local `onglet`,
  gardé au retour d'un écran ; pastille des demandes d'ami sur « Ensemble »). Accueil : prochaine action, contrôle, vacances,
  matières de la classe, Rechercher, progression, défis de la semaine, quêtes. Les autres onglets : cartes rangées par rubrique
  (`RUBRIQUES`), `cacher: true` pour les cartes sans intérêt dans la classe (primaire : Outils, Bac blanc, Mode examen, Sujets,
  Annales ; CP : Conjugaison). « Ma progression » et « À propos » dans Ensemble. Rien n'a été supprimé.
- Tests d'écran : `toucher()` (e2e/outils.js) cherche la carte dans les onglets si elle n'est pas à l'écran. e2e 78 OK (×2), balayage des écrans 0 erreur.

## 35. Limites infinies (14/12/2026) — PUBLIÉ le 14/12/2026 (PR #25, main `0fe1fd1`)
- Autocorrection : « -infinie », « +infinie », « -infine » (faute de frappe), « moins infini », « -inf » acceptés pour ±∞
  (`lib/autocorrection/index.js` et `lib/expressions/autres.js`). Le signe reste exigé.

## 36. Nom de domaine (14/12/2026) — décision de Kamal : plus tard
- Choix : **kamalcampus.fr chez OVHcloud** (vu au panier : 3 ans = 18,70 € TTC, 1re année offerte, puis 7,79 € HT/an ;
  DNSSEC et e-mail Zimbra Starter inclus ; AUCUN hébergement à prendre, le site reste sur GitHub Pages).
- Kamal achètera quand le site sera « vraiment propre ». Ensuite : DNS OVH (A/AAAA GitHub Pages + CNAME www),
  Settings → Pages → Custom domain, adapter l'appli (baseUrl `/kamal-campus/app`, sitemap, liens, Supabase Redirect URLs).
  Rappel : un élève sans compte perd sa progression locale et ses téléchargements hors connexion au changement d'adresse.

## 37. Passage sur Cloudflare Pages (14/12/2026)
- `.github/workflows/cloudflare.yml` : à chaque push sur `main`, construit l'appli avec `KC_BASE_URL=/app` (`app/app.config.js`),
  assemble le site (`scripts/assembler-site.sh`, aussi utilisé par pages.yml), remplace l'adresse github.io partout
  (`outils/adapter-adresse.mjs` : liens, sitemap, QR de l'affiche, bundle), publie avec wrangler sur le projet `kamal-campus`
  (créé par l'API s'il n'existe pas ; adresse lue dans `result.subdomain`) puis vérifie `…/app/`. Sauté sans les secrets
  `CLOUDFLARE_API_TOKEN` (permission Account → Cloudflare Pages → Edit) et `CLOUDFLARE_ACCOUNT_ID`, à créer par Kamal.
  Variable `KC_ADRESSE` (ex. `https://kamalcampus.fr/`) quand le domaine sera branché sur le projet Cloudflare.
- Redirection de l'ancienne adresse : variable du dépôt `KC_REDIRECTION` = nouvelle adresse → pages.yml publie seulement
  `outils/site-redirection.mjs` (chaque page → même chemin à la nouvelle adresse ; `app/sw.js` d'adieu qui vide le cache et se
  désinstalle). À régler seulement quand Cloudflare marche ET que Supabase autorise la nouvelle adresse (Authentication →
  URL Configuration : Site URL + Redirect URLs). Tests : `app/lib/adresse-site.test.js`.
- **Publié le 14/12/2026** (PR #26, main `6e1cd24`) : GitHub Pages toujours vert avec `assembler-site.sh` ; la publication
  Cloudflare est sautée tant que Kamal n'a pas créé les 2 secrets. Ensuite : lancer « Publier sur Cloudflare Pages » (Run workflow).
- **14/12/2026 : secrets créés par Kamal, 1re publication Cloudflare réussie** → https://kamal-campus.pages.dev/ (appli : …/app/),
  vérifiée par le workflow (appli + données). Compte Cloudflare de Kamal (le même que « thaayam » : ne pas toucher au jeton
  « thaayam build token »). Hôte pages.dev non joignable depuis la session Claude (proxy). Reste : Supabase URL Configuration
  (Kamal), puis variable `KC_REDIRECTION=https://kamal-campus.pages.dev/` et relancer pages.yml.
- **Piège Cloudflare (corrigé, PR #27, main `f3c2de1`)** : Pages n'envoie jamais les dossiers `node_modules` → la flèche « retour »
  (`app/assets/node_modules/@react-navigation/…/back-icon.png`) manquait. `adapter-adresse.mjs` renomme le dossier en `nm` et
  corrige les chemins ; il échoue s'il reste un dossier `node_modules` dans le site.

## 38. Non-régression GitHub Pages ↔ Cloudflare (14/12/2026)
- `app/e2e/cible.mjs` : la suite e2e vise au choix le site construit pour GitHub Pages (défaut), pour Cloudflare
  (`E2E_CIBLE=cloudflare`, `npm run e2e:cloudflare` : build `KC_BASE_URL=/app` + `adapter-adresse`, servi par
  `e2e/serveur.mjs … cloudflare` qui IMITE Cloudflare : dossiers node_modules et fichiers cachés jamais servis,
  « .html » retiré des adresses, 404.html), ou un site EN LIGNE (`E2E_URL=https://…/`, `E2E_SITE=<site construit>`).
  Dans les tests : `APPLI`, `VITRINE`, `ADRESSE`, `donnees('…')` (jamais de chemin « /kamal-campus/ » en dur).
- Toute réponse HTTP ≥ 400 d'un fichier du site fait échouer le test (fixture `page` de `e2e/outils.js`).
  `e2e/hebergement.spec.js` : fichiers servis à l'identique, flèche « retour », SW/manifeste, 404, adresse sans « / ».
  Vérifié : avec l'ancien bug remis exprès (node_modules), 5 tests échouent.
- `outils/verifier-site-en-ligne.mjs <site> <adresse> [--cloudflare]` : chaque fichier en ligne = fichier construit (SHA-256).
- CI : `e2e.yml` joue la suite 2 fois (github + cloudflare) à chaque push/PR, et chaque jour + à la demande (job
  `en-ligne`) sur les deux sites en ligne ; `cloudflare.yml` et `pages.yml` (job `verifier`) contrôlent le site
  en ligne et y jouent toute la suite après chaque publication.
- Piège local : `npm run preparer` n'efface pas les vieux fichiers de `app/public/donnees/` (un `orthographe.json`
  du 09/12 traînait) ; le CI part d'un dossier propre.
- 14/12 : grand balayage sur la version Cloudflare (`E2E_CIBLE=cloudflare E2E_BALAYAGE=1`) : 190/190 (959 chapitres + tous les écrans), 0 erreur.
  Suite e2e : 82/82 sur les sites en ligne GitHub Pages ET Cloudflare (run e2e.yml 49318376345), 4 933 fichiers identiques.
- **Publié le 15/12/2026** (PR #28, main `9f2bb20`) : après publication, 4 933 fichiers identiques sur les DEUX sites ; suite en ligne
  82/82 sur GitHub Pages, 82/82 sur Cloudflare (dont exercices.spec.js réussi au 2e essai : champ de l'exercice 2 pas affiché en 60 s
  juste après la publication, puis 6 s ; jamais vu en local). Si ça revient dans le contrôle du matin : chercher une lenteur au 1er chargement.
- **Contrôle du matin rouge du 15 au 18/12 (corrigé le 18/12, sur `upgrade-sdk57`)** : (1) `sitemap.xml` portait la date de la
  construction → le site reconstruit le matin différait du site en ligne ; la date est maintenant celle du dernier commit
  (`dateDuSite()` dans `outils/generer-vitrine-classes.mjs`). (2) GitHub Pages répondait « HTTP 429 » (trop de requêtes depuis les
  machines GitHub) : `verifier-site-en-ligne.mjs` patiente (Retry-After) et ne fait plus que 8 demandes à la fois.

## 39. Fin des chantiers (16/12/2026) — PUBLIÉ le 18/12/2026 (PR #29, main `d207d73`)
- **Relecture par un professeur retirée partout** (demande de Kamal) : bandeaux « non relu » et mentions « Relu par » enlevés des
  écrans, `app/lib/relecture` et `docs/guide-relecture-professeur.md` supprimés ; vitrine/docs : « contenus non validés par des
  enseignants, le cours de la classe fait foi, bouton Signaler une erreur ». Les champs `reluPar`/`reluLe` restent dans l'index (inutilisés).
  Message après un signalement : « Merci ! Ton signalement a été envoyé : nous allons le vérifier. »
- **Modération de la Discussion (règle Apple 1.2, dernier blocage avant les stores)** : SQL `outils/sql/moderation_discussion.sql`
  APPLIQUÉ par Claude (table `blocages`, `blocage_entre`, policies `msg_insert`/`am_insert` qui refusent un compte bloqué, RPC
  `bloquer_utilisateur` (supprime aussi l'amitié) et `signaler_message` (destinataire seulement), table `messages_signales` lisible
  seulement dans le Table editor). Appli : `app/lib/moderation` (motifs, filtre de mots grossiers `contientGrossierete` /
  `masquerGrossieretes`, mots entiers, sans accents ni lettres répétées), `src/cloud/moderation.js`, Discussion (« ⚠️ Signaler »,
  « 🚫 Bloquer », envoi refusé si mot grossier, mots reçus masqués), Amis (🚫 sur une demande reçue, « Comptes bloqués » + Débloquer).
  Test d'écran `e2e/discussion.spec.js`. Le balayage ne touche pas « bloquer ».

## 40. Suite du 18/12/2026 — PUBLIÉ le 18/12/2026 (PR #30, main `64b5d22`)
- Contrôle du matin réparé (voir fin du § 38) ; relancé à la main après publication : vert sur les deux sites en ligne (run 50402584071).
- **Inscription** : case obligatoire « J’ai 15 ans ou plus, ou un parent est d’accord pour que je crée ce compte. » (`Connexion.js`,
  testID `accord-parent`, rôle checkbox) ; test d'écran `e2e/inscription.spec.js`. Fiche des stores, point 3 : fait.
- Contrôles : `npm test` 1 359 OK ; e2e 86/86 (GitHub Pages) et 86/86 (Cloudflare).

## 41. Déménagement terminé : Cloudflare est l'adresse officielle (19/12/2026)
- Kamal a réglé Supabase (Site URL `https://kamal-campus.pages.dev/app/`, Redirect URL `https://kamal-campus.pages.dev/**`, github.io
  gardé) et testé la connexion sur pages.dev : « tout marche ». Il a créé la variable du dépôt `KC_REDIRECTION=https://kamal-campus.pages.dev/`
  (le proxy de la session refuse l'API des variables : c'est Kamal qui la règle, lien direct `…/settings/variables/actions/new`).
- pages.yml relancé (run 50483890100) : l'ancienne adresse github.io renvoie chaque page vers le même chemin sur pages.dev
  (vérifié dans Chromium : accueil, app/, parents-et-ecoles.html, reviser-3e.html) ; `app/sw.js` d'adieu en place.
  Le job `en-ligne` github du contrôle quotidien est désormais sauté (ACTIF=false). **Adresse à partager : https://kamal-campus.pages.dev/**
- Contrôle du matin du 19/12 : vert sur les deux sites (avant la redirection).
- **19/12 : mot de passe oublié en état de marche.** Kamal a activé la validation en deux étapes de kamalcampus.contact@gmail.com,
  créé un mot de passe d'application et réglé le SMTP Gmail dans Supabase. Test : e-mail reçu en 1 min (expéditeur « Kamal Campus »),
  le lien ouvre « Choisis ton nouveau mot de passe » sur pages.dev. Reste (sur ordinateur) : modèle français avec `{{ .Token }}`,
  OTP 600 s, limite d'envoi 30/h (voir `docs/guide-mot-de-passe-oublie.md`).
- **Bouton « 👤 Compte »** (19/12, non publié) en haut de l'accueil, à côté de « 👥 Amis » : ouvre Ma progression directement sur le
  cadre Compte (`navigate('Profil', { section: 'compte' })`, défilement dans `Profil.js`) → Se déconnecter / changer de mot de passe.
  Test d'écran `e2e/compte.spec.js`.
- **Test complet du mot de passe oublié réussi par Kamal (19/12)** : e-mail → lien → nouveau mot de passe → reconnexion.
- **Textes « Mot de passe oublié » (19/12, non publié)** : l'e-mail actuel contient un LIEN (modèle anglais), pas de code →
  `Connexion.js` dit « Ouvre l’e-mail reçu : s’il contient un lien, touche-le ; s’il contient un code, tape-le ici… »,
  boutons « Recevoir l’e-mail » / « Renvoyer l’e-mail », étiquette « CODE REÇU PAR E-MAIL (S’IL Y EN A UN) » ;
  `lib/motDePasse` : « Demande un nouvel e-mail ci-dessous ». Valable que le modèle contienne un lien ou `{{ .Token }}`.
