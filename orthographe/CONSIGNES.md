# Chasse aux fautes — consignes de rédaction des phrases

Application scolaire française (élèves du CP à la Terminale). L'élève voit une phrase courte et doit
toucher le mot fautif, ou répondre « Pas de faute ». La qualité du français est la priorité absolue :
une erreur dans une phrase « juste », ou une deuxième faute involontaire, serait grave.

## Fichier : `orthographe/phrases/<id-de-la-règle>.json`

```json
{
  "regle": "a-a",
  "phrases": [
    { "id": "a-a-01", "texte": "Léo à un vélo rouge.", "faute": { "mot": "à", "correction": "a" },
      "explication": "On peut dire « Léo avait un vélo rouge » : c'est le verbe avoir, donc a sans accent." },
    { "id": "a-a-02", "texte": "Nous allons à la piscine.", "faute": null,
      "explication": "On ne peut pas dire « nous allons avait la piscine » : à prend un accent. La phrase est juste." },
    { "id": "a-a-03", "texte": "Il a rendez-vous a midi, il a faim.", "faute": { "mot": "a", "correction": "à", "rang": 4 },
      "explication": "« Rendez-vous avait midi » n'a pas de sens : il faut à." }
  ]
}
```

- `id` : `<règle>-01`, `<règle>-02`… (deux chiffres), dans l'ordre.
- `texte` : UNE phrase (ou deux très courtes), qui finit par `.`, `!`, `?`, `…` ou `»`. Apostrophe droite `'`.
  Ponctuation française : une espace avant `?`, `!`, `:`, `;` et à l'intérieur des guillemets « … ».
  Pas de `$`, `\`, `*`, `_`.
- `faute` :
  - `null` si la phrase est entièrement juste ;
  - sinon `{ "mot": …, "correction": … }` : `mot` est la forme FAUTIVE telle qu'elle est écrite dans `texte`
    (sans la ponctuation qui la touche), `correction` la forme juste. `mot` peut contenir plusieurs mots
    consécutifs (ex. `"mot": "On a", "correction": "On n'a"` ; `"mot": "plus tôt", "correction": "plutôt"`).
    `correction` peut être `""` pour un mot à supprimer (« pallier à un manque » → `"mot": "à", "correction": ""`).
  - `rang` (facultatif) : obligatoire seulement si `mot` apparaît plusieurs fois dans la phrase. C'est la
    position du (premier) mot fautif, en comptant à partir de 0 ; un signe de ponctuation isolé (« ? », « ! »,
    « : », « » ») ne compte pas comme un mot ; « l'école » compte pour UN mot.
- `explication` : 1 ou 2 phrases, au tutoiement, qui disent POURQUOI (en réutilisant l'astuce de la règle),
  adaptées à l'âge. Pour une phrase juste, explique pourquoi elle est juste.

## Règles de fond (impératives)

1. **Exactement UNE faute** dans une phrase avec faute, et c'est une faute de LA règle du fichier.
   Tout le reste de la phrase est parfaitement juste (orthographe, accords, accents, ponctuation, majuscules).
   Une fois `mot` remplacé par `correction`, la phrase est 100 % correcte.
2. **Aucune faute** dans une phrase avec `"faute": null`. Ces phrases contiennent quand même le « piège » de
   la règle, écrit correctement (ex. pour a/à : la phrase contient « a » ou « à » bien employé), pour que
   l'élève doive réfléchir.
3. **Proportion** : pour 18 phrases, 11 avec faute et 7 justes ; pour 19 phrases, 12 avec faute et 7 justes.
   Mélange-les (pas toutes les fautes d'abord).
4. **Fautes plausibles** : celles que font vraiment les élèves (homophone, accord oublié, terminaison).
   Jamais de faute de frappe absurde.
5. **Phrases originales**, variées (vie quotidienne, école, nature, sport, sciences, voyages, animaux…),
   bienveillantes, sans marque, sans personne réelle, sans violence. Prénoms variés.
   Pas deux phrases identiques ou quasi identiques.
6. **Niveau de langue adapté** à la classe de la règle :
   - CP : 3 à 8 mots, mots simples et courants, phrases au présent ;
   - CE1–CE2 : 5 à 12 mots ;
   - CM1–CM2 et collège : jusqu'à 18 mots ;
   - lycée : jusqu'à 25 mots, vocabulaire plus soutenu permis.
7. **Une seule réponse possible** : la phrase avec faute ne doit pas pouvoir être lue comme juste
   (ex. éviter « Il voit ses amis » / « ces amis » où les deux sont possibles). En cas de doute, change la phrase.
8. Évite les cas discutés ou à double orthographe (rectifications de 1990 : traits d'union des nombres,
   « laissé » + infinitif, accents « événement/évènement »…) : ne mets jamais une faute sur ces points.
9. Vérifie chaque phrase deux fois : accords, accents (à, où, là, ç, é/è/ê), élisions (l', d', qu'), majuscules.

## Vérification (obligatoire, jusqu'à 0 problème)

    node app/scripts/verifier-orthographe.mjs <id-règle-1> <id-règle-2> …

Ne modifie AUCUN autre fichier que tes fichiers `orthographe/phrases/<id>.json`. Ne fais pas de commit git.
