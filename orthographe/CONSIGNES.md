# Chasse aux fautes — consignes de rédaction des phrases (v2 : trois niveaux)

Application scolaire française (élèves du CP à la Terminale). L'élève voit une phrase et doit toucher le ou les
mots fautifs, ou répondre « Pas de faute ». La qualité du français est la priorité absolue : une erreur dans une
phrase « juste », ou une faute involontaire en plus de celle(s) annoncée(s), serait grave.

Chaque règle (`orthographe/regles.json`) a trois niveaux de difficulté, choisis par l'élève :

| Niveau | Fichier | Contenu |
|---|---|---|
| Débutant | `orthographe/phrases/<règle>/02.json` | phrases simples : pas de faute, ou UNE faute de la règle |
| Intermédiaire | `orthographe/phrases/<règle>/03.json` | phrases plus dures : pas de faute, ou UNE faute de la règle |
| Expert | `orthographe/phrases/<règle>/04.json` | phrases difficiles : pas de faute, UNE faute, ou PLUSIEURS fautes (2 à 4) |

`01.json` contient les anciennes phrases (déjà relues) : on ne le réécrit pas. On peut seulement corriger son
champ `difficulte` s'il est manifestement faux (une phrase très difficile marquée « debutant »).

## Format

Une phrase par ligne (le formateur s'en charge) :

```json
{
  "regle": "a-a",
  "phrases": [
    {"id":"a-a-02001","difficulte":"debutant","texte":"Léo à un vélo rouge.","faute":{"mot":"à","correction":"a"},"explication":"On peut dire « Léo avait un vélo rouge » : c'est le verbe avoir, donc a sans accent."},
    {"id":"a-a-02002","difficulte":"debutant","texte":"Nous allons à la piscine.","faute":null,"explication":"On ne peut pas dire « nous allons avait la piscine » : à prend un accent. La phrase est juste."},
    {"id":"a-a-04001","difficulte":"expert","texte":"…","fautes":[{"mot":"à","correction":"a"},{"mot":"chantés","correction":"chanté","regle":"pp-avoir-simple"}],"explication":"…"}
  ]
}
```

- `id` : `<règle>-<lot><numéro sur 3 chiffres>` : `a-a-02001`, `a-a-02002`… dans `02.json` ; `a-a-03001`… dans
  `03.json` ; `a-a-04001`… dans `04.json`. Dans l'ordre, sans trou.
- `difficulte` : `"debutant"` (lot 02), `"intermediaire"` (lot 03), `"expert"` (lot 04).
- `texte` : UNE phrase (ou deux courtes), qui finit par `.`, `!`, `?`, `…` ou `»`. Apostrophe droite `'`.
  Ponctuation française : une espace avant `?`, `!`, `:`, `;` et à l'intérieur des guillemets « … ».
  Pas de `$`, `\`, `*`, `_`. 30 mots au plus.
- Une faute : `{ "mot": …, "correction": … }`. `mot` est la forme FAUTIVE telle qu'elle est écrite dans `texte`
  (sans la ponctuation qui la touche), `correction` la forme juste. `mot` peut contenir plusieurs mots
  consécutifs (`"mot": "On a", "correction": "On n'a"`). `correction` peut être `""` pour un mot à supprimer.
  `rang` (facultatif) : obligatoire seulement si `mot` apparaît plusieurs fois dans la phrase. C'est la position
  du (premier) mot fautif, en comptant à partir de 0 ; un signe de ponctuation isolé (« ? », « ! », « : », « » »)
  ne compte pas ; « l'école » compte pour UN mot. En cas d'erreur, le vérificateur affiche les mots numérotés.
- Phrase juste : `"faute": null`.
- Débutant et intermédiaire : toujours le champ `faute` (objet ou `null`), jamais `fautes`.
- Expert : `faute` (objet ou `null`) pour 0 ou 1 faute ; `fautes` (liste de 2 à 4) pour plusieurs fautes.
  Dans `fautes`, au moins une faute relève de LA règle du fichier ; une faute qui relève d'une AUTRE règle porte
  `"regle": "<id de cette règle>"` (un id existant de `regles.json`, d'un niveau inférieur ou égal de préférence).
  Les fautes ne se chevauchent pas (deux mots différents).
- `explication` : 1 à 3 phrases, au tutoiement, qui disent POURQUOI (en réutilisant l'astuce de la règle),
  adaptées à l'âge. Pour une phrase juste, explique pourquoi elle est juste. Pour plusieurs fautes, explique
  chacune.

## Les trois niveaux

- **Débutant** : phrase courte, vocabulaire courant, le piège est bien visible et le cas est le plus fréquent de
  la règle (ex. pour a/à : « Léo à faim. »). Longueur : CP 3 à 8 mots ; CE1–CE2 5 à 10 ; CM et collège 6 à 12 ;
  lycée 8 à 15.
- **Intermédiaire** : phrase plus longue, le piège est moins visible : mot éloigné de ce qui commande l'accord,
  inversion, proposition relative, cas un peu moins fréquent de la règle, vocabulaire plus riche. Longueur :
  CP 5 à 10 mots ; CE1–CE2 8 à 14 ; CM et collège 10 à 18 ; lycée 12 à 22.
- **Expert** : phrase complexe (plusieurs propositions), cas rares mais corrects de la règle, plusieurs
  occurrences du piège dans la même phrase (certaines justes, d'autres fausses), et parfois des fautes d'autres
  règles. Longueur : CP 6 à 12 mots (même pour un expert, un élève de CP lit une phrase simple) ; CE1–CE2 10 à
  18 ; CM et collège 12 à 25 ; lycée 15 à 30. Le vocabulaire reste compréhensible par un élève de la classe.

## Proportions (contrôlées par le vérificateur)

- Débutant et intermédiaire : environ 60 % de phrases avec UNE faute et 40 % de phrases justes
  (accepté : 40 à 75 % avec faute).
- Expert : environ 25 % de justes, 35 % à une faute, 40 % à plusieurs fautes
  (accepté : 15 à 40 % de justes, au moins 25 % à plusieurs fautes).
- Mélange-les (pas toutes les fautes d'abord).
- Objectif : **160 phrases par niveau** (le minimum exigé à la fin est 150).

## Règles de fond (impératives)

1. Une phrase « avec faute » contient EXACTEMENT les fautes annoncées, et rien d'autre. Une fois chaque `mot`
   remplacé par sa `correction`, la phrase est 100 % correcte (orthographe, accords, accents, ponctuation,
   majuscules, élisions, conjugaison, sens).
2. Une phrase juste (`"faute": null`) ne contient AUCUNE faute, et contient quand même le piège de la règle,
   écrit correctement, pour que l'élève doive réfléchir.
3. Fautes plausibles : celles que font vraiment les élèves (homophone, accord oublié, terminaison).
   Jamais de faute de frappe absurde.
4. Une seule lecture possible : une phrase avec faute ne doit pas pouvoir être lue comme juste (ex. éviter
   « Il voit ses amis » / « ces amis » où les deux sont possibles). En cas de doute, change la phrase.
5. Évite les cas discutés ou à double orthographe (rectifications de 1990 : traits d'union des nombres, accent
   circonflexe sur i et u, « événement/évènement », « laissé » ou « vu » + infinitif, accord facultatif du
   participe avec en…) : ne mets jamais une faute sur ces points, et n'emploie pas une forme rectifiée dans
   une phrase juste si la forme traditionnelle est la seule enseignée dans la règle.
6. Phrases originales et variées : vie quotidienne, école, nature, sport, sciences, histoire, voyages,
   animaux, métiers, cuisine, musique… Bienveillantes, sans marque, sans personne réelle, sans violence.
   Prénoms variés (de toutes origines). Varie la structure des phrases (pas 160 fois « X a… »).
7. Pas deux phrases identiques ou quasi identiques, ni dans ton fichier ni avec les autres lots de la règle
   (le vérificateur refuse les phrases qui ont presque les mêmes mots).
8. Contenu exact : pas d'affirmation fausse (sciences, histoire, géographie).
9. Vérifie chaque phrase deux fois : accords, accents (à, où, là, ç, é/è/ê), élisions (l', d', qu'), majuscules.

## Outils (obligatoires)

    node app/scripts/formater-orthographe.mjs <id-règle>        # remet le fichier au format (une phrase par ligne)
    node app/scripts/verifier-orthographe.mjs <id-règle>        # 0 problème exigé

Ne modifie AUCUN autre fichier que ceux de ta règle dans `orthographe/phrases/<id-règle>/`. Ne fais pas de
commit git.
