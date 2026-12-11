/**
 * Conjugaison éclair — logique pure (testable, sans React).
 *
 * Données : conjugaison/verbes.json : { verbes: [{ infinitif, groupe (0 = être/avoir, 1, 2, 3), niveau (classe où le verbe
 * apparaît), difficulte (1, 2, 3), auxiliaire ('avoir' | 'etre'), participe (masculin singulier), pronominal?, hAspire?,
 * avoirPossible? (verbe de mouvement qui prend avoir avec un COD), auxiliaireAdmis? (autre auxiliaire accepté sans être
 * affiché : « il a apparu », vieilli), personnes? (verbe impersonnel : [2]), infinitif1990?,
 * formes: { present, imparfait, futur, passe-simple, conditionnel, subjonctif, imperatif } }] }.
 * Chaque tableau de formes a 6 cases (je, tu, il, nous, vous, ils) : null (forme absente), un texte, ou une liste de
 * graphies acceptées (la première est affichée ; ex. « paie » / « paye », « renouvelle » / « renouvèle » (1990)).
 * Les formes simples sont écrites sans pronom ; les temps composés sont construits ici (auxiliaire pris dans les tables
 * d'« avoir » et d'« être » + participe passé accordé si l'auxiliaire est « être »).
 *
 * Fonctions principales :
 *   etapeDuTemps(temps, niveau)       → ce qui est au programme de la classe pour ce temps (ou null)
 *   tirerQuestion(...)                → prochaine question { verbe, temps, personne, sujet, cle }
 *   reponsesAcceptees(tables, q)      → { attendue, autres, acceptees: Set } (réponses complètes, avec ou sans sujet)
 *   corriger(tables, q, saisie)       → { juste, attendue, autres, indice }
 *   verifierTables(tables)            → liste des problèmes (vérificateur ; recalcule les 1er et 2e groupes)
 *   noter / terminerSerie / fusionnerConjugaison / resumeAccueil … → progression (profil.conjugaison)
 */

// ─── Niveaux, temps, personnes ───────────────────────────────────────────────────

export const NIVEAUX = ['cp', 'ce1', 'ce2', 'cm1', 'cm2', 'sixieme', 'cinquieme', 'quatrieme', 'troisieme', 'seconde', 'premiere', 'terminale'];
const ALIAS = { 'premiere-techno': 'premiere', 'terminale-techno': 'terminale' };

export function rangNiveau(niveau) {
  const i = NIVEAUX.indexOf(ALIAS[niveau] ?? niveau);
  return i < 0 ? NIVEAUX.length - 1 : i;
}

export const TEMPS_SIMPLES = ['present', 'imparfait', 'futur', 'passe-simple', 'conditionnel', 'subjonctif', 'imperatif'];

/**
 * Les temps, dans l'ordre du programme. `etapes` : à partir de quelle classe le temps est travaillé, et avec quelles
 * restrictions (`personnes`, `groupes` : 0 = être et avoir). `rang` : 1 = temps de base, 2 = temps courant, 3 = temps
 * composé plus rare (sert aux niveaux Débutant / Intermédiaire / Expert). `compose` : temps de l'auxiliaire.
 * Repères (programmes de français, cycles 2, 3 et 4) : CE1 présent (être, avoir, verbes en -er) ; CE2 futur, imparfait,
 * passé composé ; CM1 impératif, passé simple aux 3es personnes (être, avoir, -er) ; CM2 conditionnel présent,
 * plus-que-parfait, passé simple aux 3es personnes des autres verbes ; 6e futur antérieur ; 5e subjonctif présent,
 * passé simple à toutes les personnes ; 4e passé antérieur, conditionnel passé, subjonctif passé.
 */
export const TEMPS = [
  { id: 'present', libelle: 'présent de l’indicatif', court: 'Présent', rang: 1, etapes: [{ niveau: 'ce1' }] },
  { id: 'imparfait', libelle: 'imparfait de l’indicatif', court: 'Imparfait', rang: 1, etapes: [{ niveau: 'ce2' }] },
  { id: 'futur', libelle: 'futur simple de l’indicatif', court: 'Futur simple', rang: 1, etapes: [{ niveau: 'ce2' }] },
  { id: 'passe-compose', libelle: 'passé composé de l’indicatif', court: 'Passé composé', rang: 1, compose: 'present', etapes: [{ niveau: 'ce2' }] },
  { id: 'imperatif', libelle: 'impératif présent', court: 'Impératif présent', rang: 2, etapes: [{ niveau: 'cm1' }] },
  {
    id: 'passe-simple', libelle: 'passé simple de l’indicatif', court: 'Passé simple', rang: 2,
    etapes: [{ niveau: 'cm1', personnes: [2, 5], groupes: [0, 1] }, { niveau: 'cm2', personnes: [2, 5] }, { niveau: 'cinquieme' }],
  },
  { id: 'plus-que-parfait', libelle: 'plus-que-parfait de l’indicatif', court: 'Plus-que-parfait', rang: 2, compose: 'imparfait', etapes: [{ niveau: 'cm2' }] },
  { id: 'conditionnel', libelle: 'conditionnel présent', court: 'Conditionnel présent', rang: 2, etapes: [{ niveau: 'cm2' }] },
  { id: 'futur-anterieur', libelle: 'futur antérieur de l’indicatif', court: 'Futur antérieur', rang: 3, compose: 'futur', etapes: [{ niveau: 'sixieme' }] },
  { id: 'subjonctif', libelle: 'subjonctif présent', court: 'Subjonctif présent', rang: 2, etapes: [{ niveau: 'cinquieme' }] },
  { id: 'passe-anterieur', libelle: 'passé antérieur de l’indicatif', court: 'Passé antérieur', rang: 3, compose: 'passe-simple', etapes: [{ niveau: 'quatrieme' }] },
  { id: 'conditionnel-passe', libelle: 'conditionnel passé', court: 'Conditionnel passé', rang: 3, compose: 'conditionnel', etapes: [{ niveau: 'quatrieme' }] },
  { id: 'subjonctif-passe', libelle: 'subjonctif passé', court: 'Subjonctif passé', rang: 3, compose: 'subjonctif', etapes: [{ niveau: 'quatrieme' }] },
];
export const TEMPS_PAR_ID = Object.fromEntries(TEMPS.map((t) => [t.id, t]));
const estSubjonctif = (temps) => temps === 'subjonctif' || temps === 'subjonctif-passe';

export const PRONOMS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];
export const LIBELLES_PERSONNE = [
  '1re personne du singulier', '2e personne du singulier', '3e personne du singulier',
  '1re personne du pluriel', '2e personne du pluriel', '3e personne du pluriel',
];
const REFLECHIS = ['me', 'te', 'se', 'nous', 'vous', 'se'];

/**
 * Sujets proposés pour chaque personne. `genre` : 'm' | 'f' | null (inconnu : je, tu, nous, vous, on).
 * Un groupe mixte (« Tom et Léa ») s'accorde au masculin pluriel.
 */
export const SUJETS = [
  [{ texte: 'je', genre: null }],
  [{ texte: 'tu', genre: null }],
  [
    { texte: 'il', genre: 'm', pronom: true }, { texte: 'elle', genre: 'f', pronom: true }, { texte: 'on', genre: null, pronom: true },
    { texte: 'Léa', genre: 'f' }, { texte: 'Tom', genre: 'm' }, { texte: 'Nina', genre: 'f' }, { texte: 'Lucas', genre: 'm' },
    { texte: 'mon frère', genre: 'm' }, { texte: 'ma sœur', genre: 'f' },
  ],
  [{ texte: 'nous', genre: null }],
  [{ texte: 'vous', genre: null }],
  [
    { texte: 'ils', genre: 'm', pronom: true }, { texte: 'elles', genre: 'f', pronom: true },
    { texte: 'les garçons', genre: 'm' }, { texte: 'les filles', genre: 'f' }, { texte: 'Léa et Nina', genre: 'f' },
    { texte: 'Tom et Léa', genre: 'm' }, { texte: 'mes parents', genre: 'm' },
  ],
];

// ─── Niveaux de difficulté (choisis par l'élève) ─────────────────────────────────

export const DIFFICULTES = ['debutant', 'intermediaire', 'expert'];
export const LIBELLES_DIFFICULTE = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert' };
export const DESCRIPTIONS_DIFFICULTE = {
  debutant: 'Verbes réguliers, être et avoir, aux temps les plus courants.',
  intermediaire: 'Verbes réguliers et irréguliers fréquents, à tous les temps de ta classe.',
  expert: 'Tous les verbes de ta classe, même les plus difficiles, à tous les temps.',
};
/** Verbes (difficulté maximale) et temps (rang maximal) de chaque niveau. */
const FILTRES = { debutant: { verbe: 1, temps: 2 }, intermediaire: { verbe: 2, temps: 3 }, expert: { verbe: 3, temps: 3 } };

export const TAILLE_SERIE = 10;
export const XP_PAR_REPONSE = { debutant: 2, intermediaire: 3, expert: 4 };
/** XP d'une série : 2, 3 ou 4 par bonne réponse selon le niveau, +5 si la série est sans faute. */
export function xpSerie(justes, total, difficulte = 'debutant') {
  if (!total) return 0;
  return (XP_PAR_REPONSE[difficulte] ?? 2) * justes + (justes === total ? 5 : 0);
}

// ─── Formes ──────────────────────────────────────────────────────────────────────

/** Une case du tableau de formes → liste des graphies acceptées ([] si absente). */
export function graphies(x) {
  if (x == null) return [];
  return Array.isArray(x) ? x.filter((s) => typeof s === 'string' && s) : [x];
}

/** Infinitif sans le pronom réfléchi (« se laver » → « laver », « s'asseoir » → « asseoir »). */
export function infinitifSimple(inf) {
  return String(inf).replace(/^se /, '').replace(/^s['’]/, '');
}

const VOYELLE = /^[aeiouyàâäéèêëîïôöûùüœæ]/i;
/** Le mot commence-t-il par une voyelle ou un h muet ? */
function elidable(mot, hAspire = false) {
  const m = String(mot);
  if (VOYELLE.test(m)) return true;
  return /^h/i.test(m) && !hAspire;
}
/** « je » + « aime » → « j'aime » ; « me » + « habille » → « m'habille ». */
function lier(mot, suite, hAspire = false) {
  if (['je', 'me', 'te', 'se', 'que'].includes(mot) && elidable(suite, hAspire)) return `${mot.slice(0, -1)}'${suite}`;
  return `${mot} ${suite}`;
}

/** Participe passé accordé (genre 'm' | 'f', pluriel). */
export function accorderParticipe(pp, genre, pluriel) {
  let p = String(pp);
  if (genre === 'f') p += 'e';
  if (pluriel && !/[sx]$/.test(p)) p += 's';
  return p;
}

/** Accords possibles d'un participe avec « être » pour ce sujet : [{ genre, pluriel }]. */
function accordsPossibles(personne, sujet) {
  if (sujet?.genre) return [{ genre: sujet.genre, pluriel: personne >= 3 }];
  if (personne === 4) return [{ genre: 'm', pluriel: true }, { genre: 'f', pluriel: true }, { genre: 'm', pluriel: false }, { genre: 'f', pluriel: false }];
  const pluriel = personne >= 3;
  return [{ genre: 'm', pluriel }, { genre: 'f', pluriel }];
}

/** Index des verbes par infinitif. */
export function indexer(tables) {
  if (tables?._index) return tables._index;
  const idx = new Map((tables?.verbes ?? []).map((v) => [v.infinitif, v]));
  if (tables && typeof tables === 'object') Object.defineProperty(tables, '_index', { value: idx, enumerable: false });
  return idx;
}

/** Le verbe utilise-t-il l'auxiliaire être aux temps composés ? */
const avecEtre = (v) => v.auxiliaire === 'etre' || !!v.pronominal;

/**
 * Groupes verbaux acceptés (ce qui suit le sujet), du plus courant au moins courant :
 * « chante », « me lave », « est allée », « s'est assise »… `options.auxiliaire` force un auxiliaire,
 * `options.accordLibre` accepte tous les accords (pour repérer une faute d'accord).
 */
export function groupesVerbaux(tables, { verbe, temps, personne, sujet = 0 }, options = {}) {
  const idx = indexer(tables);
  const v = idx.get(verbe);
  const t = TEMPS_PAR_ID[temps];
  if (!v || !t) return [];
  const s = SUJETS[personne]?.[sujet] ?? null;
  const refl = v.pronominal ? REFLECHIS[personne] : null;
  if (!t.compose) {
    if (temps === 'imperatif' && v.pronominal) return [];
    const formes = graphies(v.formes?.[temps]?.[personne]);
    return formes.map((f) => (refl ? lier(refl, f, v.hAspire) : f));
  }
  // Temps composé : auxiliaire (forme courante) + participe passé.
  if (!v.participe) return [];
  if (v.personnes && !v.personnes.includes(personne)) return [];
  const etre = options.auxiliaire ? options.auxiliaire === 'etre' : avecEtre(v);
  const aux = idx.get(etre ? 'être' : 'avoir');
  const formeAux = graphies(aux?.formes?.[t.compose]?.[personne])[0];
  if (!formeAux) return [];
  const debut = refl ? lier(refl, formeAux) : formeAux;
  if (!etre) return [`${debut} ${v.participe}`];
  const accords = options.accordLibre
    ? [{ genre: 'm', pluriel: false }, { genre: 'f', pluriel: false }, { genre: 'm', pluriel: true }, { genre: 'f', pluriel: true }]
    : accordsPossibles(personne, s);
  return [...new Set(accords.map((a) => `${debut} ${accorderParticipe(v.participe, a.genre, a.pluriel)}`))];
}

/** Sujets que l'élève peut écrire : le sujet affiché, ou le pronom personnel qui le remplace. */
function sujetsEcrits(personne, s) {
  if (!s) return [PRONOMS[personne]];
  const l = [s.texte];
  if (!s.pronom && personne === 2) l.push(s.genre === 'f' ? 'elle' : 'il');
  if (!s.pronom && personne === 5) l.push(s.genre === 'f' ? 'elles' : 'ils');
  return l;
}

/** Sujet + groupe verbal (élision de « je » ; « que » / « qu' » au subjonctif). */
function phrase(sujetTexte, groupe, temps, hAspire) {
  // « je » s'élide devant une voyelle ou un h muet (« j'habite », mais « je hais »).
  const base = sujetTexte === 'je' ? lier('je', groupe, hAspire) : `${sujetTexte} ${groupe}`;
  return estSubjonctif(temps) ? lier('que', base) : base;
}

/** Ce que l'appli affiche avant la case de réponse (« que je », « Léa », « (tu) »…). */
export function invite(q) {
  const s = SUJETS[q.personne]?.[q.sujet ?? 0];
  if (q.temps === 'imperatif') return '';
  const texte = s?.texte ?? PRONOMS[q.personne];
  return estSubjonctif(q.temps) ? (VOYELLE.test(texte) ? `qu’${texte}` : `que ${texte}`) : texte;
}

/** Normalisation d'une réponse : minuscules, apostrophes, espaces, ponctuation finale, « œ » = « oe ». */
export function normaliserSaisie(s) {
  return String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’ʼ‘`´]/g, "'")
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[.!?;,…«»"()]+/g, ' ')
    .replace(/[\s  ]+/g, ' ')
    .replace(/ ?' ?/g, "'")
    .trim();
}
const sansAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Réponses acceptées : groupe verbal seul, ou précédé du sujet (ou du pronom qui le remplace), avec ou sans
 * « que » au subjonctif. → { attendue (réponse complète affichée), autres (autres graphies affichées), acceptees (Set normalisé) }
 */
export function reponsesAcceptees(tables, q, options = {}) {
  const v = indexer(tables).get(q.verbe);
  const groupes = groupesVerbaux(tables, q, options);
  const acceptees = new Set();
  const affichees = [];
  const s = SUJETS[q.personne]?.[q.sujet ?? 0];
  for (const g of groupes) {
    acceptees.add(normaliserSaisie(g));
    if (q.temps === 'imperatif') { affichees.push(g); continue; }
    for (const st of sujetsEcrits(q.personne, s)) {
      const p = phrase(st, g, q.temps, v?.hAspire);
      acceptees.add(normaliserSaisie(p));
      if (estSubjonctif(q.temps)) {
        // Sans « que » aussi : « je chante » pour « que je chante ».
        acceptees.add(normaliserSaisie(st === 'je' ? lier('je', g, v?.hAspire) : `${st} ${g}`));
      }
    }
    affichees.push(phrase(s?.texte ?? PRONOMS[q.personne], g, q.temps, v?.hAspire).replace(/'/g, '’'));
  }
  // Autre auxiliaire admis (ex. « il a apparu », vieilli mais correct) : accepté sans être affiché.
  if (v?.auxiliaireAdmis && !options.auxiliaire && TEMPS_PAR_ID[q.temps]?.compose) {
    for (const a of reponsesAcceptees(tables, q, { ...options, auxiliaire: v.auxiliaireAdmis }).acceptees) acceptees.add(a);
  }
  return { attendue: affichees[0] ?? '', autres: affichees.slice(1), acceptees };
}

/** Conjugaison complète d'un verbe à un temps (pour la correction) : [{ personne, texte }]. */
export function tableauDuTemps(tables, verbe, temps) {
  const out = [];
  const v = indexer(tables).get(verbe);
  if (!v) return out;
  for (let p = 0; p < 6; p++) {
    const r = reponsesAcceptees(tables, { verbe, temps, personne: p, sujet: 0 });
    if (!r.attendue) continue;
    out.push({ personne: p, texte: [r.attendue, ...r.autres].join(' / ') });
  }
  return out;
}

/** Question au programme ? (temps de la classe, personne permise, forme existante) */
export function questionValide(tables, q, niveau) {
  const v = indexer(tables).get(q?.verbe);
  const etape = etapeDuTemps(q?.temps, niveau);
  if (!v || !etape || rangNiveau(v.niveau) > rangNiveau(niveau)) return false;
  if (!verbeAutorise(v, etape)) return false;
  if (!personnesPossibles(tables, v, q.temps, etape).includes(q.personne)) return false;
  return sujetsPossibles(v, q.temps, q.personne).includes(q.sujet ?? 0);
}

/**
 * Correction d'une réponse. → { juste, attendue, autres, indice } ; `indice` (si faux) explique l'erreur probable :
 * accents, élision, accord du participe, auxiliaire, autre temps, autre personne, pronom réfléchi oublié.
 */
export function corriger(tables, q, saisie) {
  const r = reponsesAcceptees(tables, q);
  const n = normaliserSaisie(saisie);
  const base = { attendue: r.attendue, autres: r.autres };
  if (!n) return { ...base, juste: false, indice: 'Tu n’as rien écrit.' };
  if (r.acceptees.has(n)) return { ...base, juste: true, indice: null };
  return { ...base, juste: false, indice: indiceErreur(tables, q, n, r.acceptees) };
}

/** « le passé simple », « l’imparfait ». */
export const avecArticle = (libelle) => (VOYELLE.test(libelle) ? `l’${libelle}` : `le ${libelle}`);

function indiceErreur(tables, q, n, acceptees) {
  const v = indexer(tables).get(q.verbe);
  const t = TEMPS_PAR_ID[q.temps];
  const sa = sansAccents(n);
  if ([...acceptees].some((a) => sansAccents(a) === sa)) return 'Attention aux accents : relis bien la bonne réponse.';
  const elide = n.replace(/^je ([aeiouyàâäéèêëîïôöûùüh])/, "j'$1").replace(/^que (il|elle|on|ils|elles) /, "qu'$1 ").replace(/^que je ([aeiouyàâäéèêëîïôöûùüh])/, "que j'$1");
  if (elide !== n && acceptees.has(elide)) return 'Devant une voyelle ou un h muet, « je » devient « j’ » (et « que » devient « qu’ » devant « il », « elle »…).';
  if (t.compose && avecEtre(v)) {
    if (reponsesAcceptees(tables, q, { accordLibre: true }).acceptees.has(n)) {
      return 'Avec l’auxiliaire « être », le participe passé s’accorde avec le sujet (masculin ou féminin, singulier ou pluriel).';
    }
    if (reponsesAcceptees(tables, q, { auxiliaire: 'avoir' }).acceptees.has(n)) {
      return v.avoirPossible
        ? `Sans complément d’objet, « ${v.infinitif} » se conjugue avec l’auxiliaire « être » (on écrit « elle a ${v.participe} la valise », mais « elle est ${accorderParticipe(v.participe, 'f', false)} »).`
        : `« ${v.infinitif} » se conjugue avec l’auxiliaire « être » aux temps composés.`;
    }
  }
  if (t.compose && !avecEtre(v) && reponsesAcceptees(tables, q, { auxiliaire: 'etre', accordLibre: true }).acceptees.has(n)) {
    return `« ${v.infinitif} » se conjugue avec l’auxiliaire « avoir » aux temps composés.`;
  }
  if (v.pronominal) {
    const sansRefl = n.replace(/\b(me|te|se|nous|vous) (?=\S)/, '').replace(/\b[mts]'/, '');
    if (sansRefl === n) return 'N’oublie pas le pronom réfléchi (me, te, se, nous, vous) : c’est un verbe pronominal.';
  }
  for (const autre of TEMPS) {
    if (autre.id === q.temps) continue;
    const qa = { ...q, temps: autre.id };
    if (autre.id === 'imperatif' && ![1, 3, 4].includes(q.personne)) continue;
    if (reponsesAcceptees(tables, qa).acceptees.has(n)) return `Tu as écrit ${avecArticle(autre.libelle)} ; on demandait ${avecArticle(t.libelle)}.`;
  }
  for (let p = 0; p < 6; p++) {
    if (p === q.personne) continue;
    if (groupesVerbaux(tables, { ...q, personne: p, sujet: 0 }, { accordLibre: true }).some((g) => normaliserSaisie(g) === n)) {
      return `C’est la forme de « ${PRONOMS[p]} » : le verbe doit s’accorder avec son sujet.`;
    }
  }
  return null;
}

// ─── Programme : temps, verbes, personnes, sujets ────────────────────────────────

/** Étape du programme pour ce temps dans cette classe (la plus récente atteinte), ou null si pas encore au programme. */
export function etapeDuTemps(temps, niveau) {
  const t = TEMPS_PAR_ID[temps];
  if (!t) return null;
  const r = rangNiveau(niveau);
  let e = null;
  for (const x of t.etapes) if (rangNiveau(x.niveau) <= r) e = x;
  return e;
}

/** Temps au programme de la classe (dans l'ordre), éventuellement filtrés par le niveau de difficulté. */
export function tempsDuNiveau(niveau, difficulte = null) {
  const max = difficulte ? FILTRES[difficulte]?.temps ?? 3 : 3;
  return TEMPS.filter((t) => etapeDuTemps(t.id, niveau) && t.rang <= max);
}

function verbeAutorise(v, etape) {
  return !etape.groupes || etape.groupes.includes(v.groupe);
}

/** Verbes de la classe (et des classes d'avant), filtrés par la difficulté. */
export function verbesDuNiveau(tables, niveau, difficulte = null) {
  const max = difficulte ? FILTRES[difficulte]?.verbe ?? 3 : 3;
  const r = rangNiveau(niveau);
  return (tables?.verbes ?? []).filter((v) => rangNiveau(v.niveau) <= r && (v.difficulte ?? 1) <= max);
}

/** Personnes possibles pour ce verbe à ce temps (et à cette étape du programme). */
export function personnesPossibles(tables, v, temps, etape = null) {
  let ps = temps === 'imperatif' ? [1, 3, 4] : [0, 1, 2, 3, 4, 5];
  if (etape?.personnes) ps = ps.filter((p) => etape.personnes.includes(p));
  if (v.personnes) ps = ps.filter((p) => v.personnes.includes(p));
  return ps.filter((p) => groupesVerbaux(tables, { verbe: v.infinitif, temps, personne: p, sujet: 0 }).length > 0);
}

/** Sujets possibles (indices dans SUJETS[personne]) : « il » seul pour un verbe impersonnel ; pas « on » avec « être » au temps composé. */
export function sujetsPossibles(v, temps, personne) {
  if (temps === 'imperatif') return [0];
  if (v.personnes) return [0];
  const t = TEMPS_PAR_ID[temps];
  return SUJETS[personne]
    .map((s, i) => [s, i])
    .filter(([s]) => !(t?.compose && avecEtre(v) && s.texte === 'on'))
    .map(([, i]) => i);
}

export const cleQuestion = (q) => `${q.verbe}|${q.temps}|${q.personne}|${q.sujet ?? 0}`;
export function questionDeCle(cle) {
  const [verbe, temps, p, s] = String(cle).split('|');
  return { verbe, temps, personne: Number(p), sujet: Number(s) || 0, cle };
}

const tirerDans = (l, alea) => l[Math.floor(alea() * l.length)];
function tirerPondere(l, poids, alea) {
  const total = poids.reduce((a, b) => a + b, 0);
  let x = alea() * total;
  for (let i = 0; i < l.length; i++) { x -= poids[i]; if (x < 0) return l[i]; }
  return l[l.length - 1];
}

/**
 * Prochaine question. `tempsId` : temps imposé (entraînement) ; `exclure` : clés déjà posées dans la série.
 * 25 % de chances de reposer une question ratée (`etat.revoir`) encore au programme. Sinon : un temps (les temps
 * nouveaux de la classe et les temps les moins réussis reviennent plus souvent), un verbe pas encore vu dans la série,
 * une personne et un sujet au hasard.
 */
export function tirerQuestion({ tables, niveau, difficulte = 'debutant', etat = null, tempsId = null, exclure = [], alea = Math.random }) {
  const exclues = new Set(exclure);
  const verbesVus = new Set(exclure.map((c) => String(c).split('|')[0]));
  const tempsListe = tempsId ? TEMPS.filter((t) => t.id === tempsId && etapeDuTemps(t.id, niveau)) : tempsDuNiveau(niveau, difficulte);
  if (!tempsListe.length) return null;
  const maxVerbe = FILTRES[difficulte]?.verbe ?? 3;

  // Révision des questions ratées.
  const aRevoir = Object.entries(etat?.revoir ?? {})
    .filter(([cle, e]) => e && !e.ok && !exclues.has(cle))
    .map(([cle]) => questionDeCle(cle))
    .filter((q) => tempsListe.some((t) => t.id === q.temps) && questionValide(tables, q, niveau)
      && (indexer(tables).get(q.verbe)?.difficulte ?? 1) <= maxVerbe);
  if (aRevoir.length && alea() < 0.25) return { ...tirerDans(aRevoir, alea), revision: true };

  const verbes = verbesDuNiveau(tables, niveau, difficulte);
  const classe = rangNiveau(niveau);
  for (let essai = 0; essai < 40; essai++) {
    const poids = tempsListe.map((t) => {
      const etape = etapeDuTemps(t.id, niveau);
      let w = 1;
      if (rangNiveau(etape.niveau) === classe || rangNiveau(t.etapes[0].niveau) === classe) w *= 2;
      const st = etat?.temps?.[t.id];
      if (st && st.essais >= 3 && st.justes / st.essais < 0.7) w *= 1.5;
      if (difficulte === 'expert' && t.rang === 3) w *= 1.5;
      return w;
    });
    const t = tirerPondere(tempsListe, poids, alea);
    const etape = etapeDuTemps(t.id, niveau);
    let candidats = verbes.filter((v) => verbeAutorise(v, etape) && personnesPossibles(tables, v, t.id, etape).length);
    if (!candidats.length) continue;
    const neufs = candidats.filter((v) => !verbesVus.has(v.infinitif));
    if (neufs.length) candidats = neufs;
    const v = tirerPondere(candidats, candidats.map((x) => (difficulte === 'expert' && x.difficulte === 3 ? 2 : 1)), alea);
    const personne = tirerDans(personnesPossibles(tables, v, t.id, etape), alea);
    const sujet = tirerDans(sujetsPossibles(v, t.id, personne), alea);
    const q = { verbe: v.infinitif, temps: t.id, personne, sujet };
    q.cle = cleQuestion(q);
    if (exclues.has(q.cle) && essai < 39) continue;
    return q;
  }
  return null;
}

// ─── Progression (profil.conjugaison) ────────────────────────────────────────────

/** Un temps est maîtrisé après SERIE_MAITRISE bonnes réponses d'affilée (et au moins MIN_ESSAIS essais). */
export const SERIE_MAITRISE = 5;
export const MIN_ESSAIS = 8;
export const MAX_RECENTES = 200;
export const MAX_REVOIR = 80;

export function etatVide() {
  return { temps: {}, revoir: {}, recentes: [], series: 0, reponses: 0, justes: 0, chronos: {}, maj: 0 };
}

function listeRecentes(etat) {
  return (Array.isArray(etat?.recentes) ? etat.recentes : [])
    .map((x) => (Array.isArray(x) ? [String(x[0]), Number(x[1]) || 0] : [String(x), 0]))
    .filter((x) => x[0]);
}
export const clesRecentes = (etat) => listeRecentes(etat).map((x) => x[0]);

const cleTri = (x) => JSON.stringify(x ?? null);
/** Les `max` entrées les plus récentes d'un objet { clé: { maj } } (puis par clé). */
function garderRecentes(obj, max) {
  const l = Object.entries(obj).sort((a, b) => (Number(b[1]?.maj) || 0) - (Number(a[1]?.maj) || 0) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return Object.fromEntries(l.slice(0, max));
}

/** Nouvel état après une réponse (`maintenant` en ms). */
export function noter(etat, { cle, temps, juste, maintenant = Date.now() }) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  const avant = e.temps?.[temps] ?? { essais: 0, justes: 0, serie: 0 };
  const st = {
    essais: (avant.essais ?? 0) + 1,
    justes: (avant.justes ?? 0) + (juste ? 1 : 0),
    serie: juste ? (avant.serie ?? 0) + 1 : 0,
    maj: maintenant,
  };
  let revoir = { ...(e.revoir ?? {}) };
  const r = revoir[cle];
  if (!juste) revoir[cle] = { ok: false, echecs: (r?.echecs ?? 0) + 1, maj: maintenant };
  else if (r && !r.ok) revoir[cle] = { ok: true, echecs: r.echecs ?? 1, maj: maintenant };
  revoir = garderRecentes(revoir, MAX_REVOIR);
  const recentes = [[cle, maintenant], ...listeRecentes(e).filter((x) => x[0] !== cle)].slice(0, MAX_RECENTES);
  return {
    ...e,
    temps: { ...(e.temps ?? {}), [temps]: st },
    revoir,
    recentes,
    reponses: (e.reponses ?? 0) + 1,
    justes: (e.justes ?? 0) + (juste ? 1 : 0),
    maj: maintenant,
  };
}

/** Fin d'une série : compteur ; en mode chrono, meilleur temps (série sans faute) par niveau. */
export function terminerSerie(etat, { justes = 0, total = 0, difficulte = 'debutant', chronoMs = null, maintenant = Date.now() } = {}) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  const chronos = { ...(e.chronos ?? {}) };
  let record = false;
  if (chronoMs > 0 && total > 0 && justes === total && DIFFICULTES.includes(difficulte)) {
    const avant = Number(chronos[difficulte]) || 0;
    if (!avant || chronoMs < avant) { chronos[difficulte] = Math.round(chronoMs); record = true; }
  }
  return { etat: { ...e, chronos, series: (e.series ?? 0) + 1, maj: maintenant }, record };
}

export function difficulteDe(etat) {
  return DIFFICULTES.includes(etat?.difficulte) ? etat.difficulte : 'debutant';
}
export function choisirDifficulte(etat, difficulte, maintenant = Date.now()) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  if (!DIFFICULTES.includes(difficulte)) return e;
  return { ...e, difficulte, difficulteMaj: maintenant, maj: Math.max(Number(e.maj) || 0, maintenant) };
}

/** Statut d'un temps : 'nouveau' | 'en_cours' | 'maitrise'. */
export function statutTemps(etat, temps) {
  const s = etat?.temps?.[temps];
  if (!s || !s.essais) return 'nouveau';
  return s.serie >= SERIE_MAITRISE && s.essais >= MIN_ESSAIS ? 'maitrise' : 'en_cours';
}

/** Questions ratées pas encore réussies depuis. */
export function nombreARevoir(etat) {
  return Object.values(etat?.revoir ?? {}).filter((e) => e && !e.ok).length;
}

/** Résumé pour l'écran : temps maîtrisés / au programme, questions à revoir, réponses. */
export function resume(etat, niveau) {
  const liste = tempsDuNiveau(niveau);
  return {
    maitrises: liste.filter((t) => statutTemps(etat, t.id) === 'maitrise').length,
    total: liste.length,
    aRevoir: nombreARevoir(etat),
    reponses: etat?.reponses ?? 0,
    justes: etat?.justes ?? 0,
  };
}

/** Résumé pour la carte d'accueil, sans charger les verbes. */
export function resumeAccueil(etat) {
  return {
    maitrises: Object.keys(etat?.temps ?? {}).filter((id) => statutTemps(etat, id) === 'maitrise').length,
    aRevoir: nombreARevoir(etat),
    reponses: etat?.reponses ?? 0,
  };
}

/** « 1 min 05 s » */
export function formaterDuree(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`;
}

/**
 * Synchronisation (commutative et associative) : par temps et par question à revoir, la fiche la plus récente
 * (`maj`, puis un choix fixe) ; compteurs au maximum ; meilleurs temps au minimum ; questions récentes réunies.
 */
export function fusionnerConjugaison(a, b) {
  const ea = a && typeof a === 'object' && !Array.isArray(a) ? a : null;
  const eb = b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  if (!ea) return eb ?? undefined;
  if (!eb) return ea;
  const plusRecent = (champ) => {
    const out = {};
    for (const src of [ea[champ], eb[champ]]) {
      if (!src || typeof src !== 'object') continue;
      for (const [id, s] of Object.entries(src)) {
        const t = out[id];
        const ms = Number(s?.maj) || 0;
        const mt = Number(t?.maj) || 0;
        if (!t || ms > mt || (ms === mt && cleTri(s) > cleTri(t))) out[id] = s;
      }
    }
    return out;
  };
  const dates = new Map();
  for (const [id, t] of [...listeRecentes(ea), ...listeRecentes(eb)]) dates.set(id, Math.max(dates.get(id) ?? 0, t));
  const recentes = [...dates.entries()]
    .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0))
    .slice(0, MAX_RECENTES);
  const n = (x) => Number(x) || 0;
  const chronos = {};
  for (const d of DIFFICULTES) {
    const l = [ea.chronos?.[d], eb.chronos?.[d]].map(n).filter((x) => x > 0);
    if (l.length) chronos[d] = Math.min(...l);
  }
  const choix = [ea, eb]
    .filter((e) => DIFFICULTES.includes(e.difficulte))
    .sort((x, y) => n(y.difficulteMaj) - n(x.difficulteMaj) || (x.difficulte < y.difficulte ? -1 : x.difficulte > y.difficulte ? 1 : 0))[0];
  return {
    ...(choix ? { difficulte: choix.difficulte, difficulteMaj: n(choix.difficulteMaj) } : {}),
    temps: plusRecent('temps'),
    revoir: garderRecentes(plusRecent('revoir'), MAX_REVOIR),
    recentes,
    series: Math.max(n(ea.series), n(eb.series)),
    reponses: Math.max(n(ea.reponses), n(eb.reponses)),
    justes: Math.max(n(ea.justes), n(eb.justes)),
    chronos,
    maj: Math.max(n(ea.maj), n(eb.maj)),
  };
}

// ─── Vérificateur des tables ─────────────────────────────────────────────────────

const LETTRES = /^[a-zàâäçéèêëîïôöùûüœæ'-]+$/;
/** Verbes en -eler / -eter qui prennent « è » dans l'orthographe traditionnelle (pas de doublement). */
const E_GRAVE_TRADITIONNEL = new Set(['acheter', 'racheter', 'geler', 'congeler', 'dégeler', 'surgeler', 'peler', 'modeler',
  'ciseler', 'démanteler', 'écarteler', 'harceler', 'marteler', 'crocheter', 'fureter', 'haleter', 'corseter']);
/** Verbes qui doublent la consonne, même après 1990. */
const DOUBLEMENT_GARDE = new Set(['appeler', 'rappeler', 'jeter', 'rejeter', 'projeter', 'interpeller']);

const TERMINAISONS_1 = {
  present: ['e', 'es', 'e', 'ons', 'ez', 'ent'],
  imparfait: ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'],
  futur: ['erai', 'eras', 'era', 'erons', 'erez', 'eront'],
  'passe-simple': ['ai', 'as', 'a', 'âmes', 'âtes', 'èrent'],
  conditionnel: ['erais', 'erais', 'erait', 'erions', 'eriez', 'eraient'],
  subjonctif: ['e', 'es', 'e', 'ions', 'iez', 'ent'],
  imperatif: [null, 'e', null, 'ons', 'ez', null],
};

/** Radicaux possibles d'un verbe du 1er groupe devant une terminaison (règles d'orthographe, rectifications de 1990). */
function radicauxPremierGroupe(inf, temps, term) {
  const r = inf.slice(0, -2);
  const muet = ['e', 'es', 'ent'].includes(term) || temps === 'futur' || temps === 'conditionnel';
  const devantAO = /^[aoâ]/.test(term);
  let l = [r];
  if (muet) {
    if (/[ou]y$/.test(r)) l = [r.slice(0, -1) + 'i'];
    else if (/ay$/.test(r)) l = [r.slice(0, -1) + 'i', r];
    else if (/e[lt]$/.test(r) && /(el|et)er$/.test(inf)) {
      const doublee = r + r.slice(-1);
      const grave = r.slice(0, -2) + 'è' + r.slice(-1);
      if (DOUBLEMENT_GARDE.has(inf)) l = [doublee];
      else if (E_GRAVE_TRADITIONNEL.has(inf)) l = [grave];
      else l = [doublee, grave];
    } else if (/e[bcdfgjkmnpqsvz]$/.test(r)) l = [r.slice(0, -2) + 'è' + r.slice(-1)];
    else {
      const m = /é(ch|gl|gn|[bcdfgptv][rl]|[bcdfgjklmnpqrstvz])$/.exec(r);
      if (m) {
        const grave = r.slice(0, m.index) + 'è' + m[1];
        l = temps === 'futur' || temps === 'conditionnel' ? [r, grave] : [grave];
      }
    }
  }
  if (devantAO) l = l.map((x) => x.replace(/c$/, 'ç').replace(/g$/, 'ge'));
  return l;
}

/** Formes recalculées d'un verbe du 1er groupe : { temps: [[graphies] × 6] }. */
export function conjuguerPremierGroupe(inf) {
  const out = {};
  for (const [temps, terms] of Object.entries(TERMINAISONS_1)) {
    out[temps] = terms.map((term) => {
      if (term == null) return [];
      if (inf === 'envoyer' && (temps === 'futur' || temps === 'conditionnel')) return [`enverr${term.slice(2)}`];
      return radicauxPremierGroupe(inf, temps, term).map((rad) => rad + term);
    });
  }
  return { formes: out, participe: inf.slice(0, -2) + 'é' };
}

/** Formes recalculées d'un verbe du 2e groupe (type finir ; « haïr » garde son tréma). */
export function conjuguerDeuxiemeGroupe(inf) {
  const r = inf.slice(0, -2);
  const T = {
    present: ['is', 'is', 'it', 'issons', 'issez', 'issent'],
    imparfait: ['issais', 'issais', 'issait', 'issions', 'issiez', 'issaient'],
    futur: ['irai', 'iras', 'ira', 'irons', 'irez', 'iront'],
    'passe-simple': ['is', 'is', 'it', 'îmes', 'îtes', 'irent'],
    conditionnel: ['irais', 'irais', 'irait', 'irions', 'iriez', 'iraient'],
    subjonctif: ['isse', 'isses', 'isse', 'issions', 'issiez', 'issent'],
    imperatif: [null, 'is', null, 'issons', 'issez', null],
  };
  const out = {};
  for (const [temps, terms] of Object.entries(T)) {
    out[temps] = terms.map((term) => {
      if (term == null) return [];
      if (inf !== 'haïr') return [r + term];
      // « haïr » garde son tréma (qui remplace aussi l'accent circonflexe : nous haïmes), sauf au singulier
      // du présent et de l'impératif : je hais, tu hais, il hait, hais.
      if ((temps === 'present' || temps === 'imperatif') && ['is', 'it'].includes(term)) return [`ha${term}`];
      return [`haï${term.slice(1)}`];
    });
  }
  return { formes: out, participe: inf === 'haïr' ? 'haï' : r + 'i' };
}

const memeEnsemble = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

/** Problèmes des tables (liste vide = tables valides). */
export function verifierTables(tables) {
  const pb = [];
  const verbes = tables?.verbes;
  if (!Array.isArray(verbes) || !verbes.length) return ['liste « verbes » absente ou vide'];
  const vus = new Set();
  for (const v of verbes) {
    const lieu = v?.infinitif ?? '?';
    const sig = (m) => pb.push(`${lieu} — ${m}`);
    if (!v || typeof v !== 'object') { pb.push('verbe absent'); continue; }
    if (vus.has(v.infinitif)) sig('infinitif en double');
    vus.add(v.infinitif);
    if (!NIVEAUX.includes(v.niveau) || v.niveau === 'cp') sig(`niveau invalide « ${v.niveau} »`);
    if (![1, 2, 3].includes(v.difficulte)) sig('difficulte : 1, 2 ou 3 attendu');
    if (![0, 1, 2, 3].includes(v.groupe)) sig('groupe : 0, 1, 2 ou 3 attendu');
    if (!['avoir', 'etre'].includes(v.auxiliaire)) sig('auxiliaire : « avoir » ou « etre » attendu');
    if (!v.participe || !LETTRES.test(v.participe)) sig('participe passé absent ou invalide');
    if (v.pronominal && !/^(se |s')/.test(v.infinitif)) sig('verbe pronominal : l’infinitif doit commencer par « se » ou « s’ »');
    if (!v.pronominal && /^(se |s')/.test(v.infinitif)) sig('« pronominal: true » manquant');
    if (v.pronominal && v.auxiliaire !== 'etre') sig('un verbe pronominal se conjugue avec « être »');
    if (v.auxiliaireAdmis != null && (!['avoir', 'etre'].includes(v.auxiliaireAdmis) || v.auxiliaireAdmis === v.auxiliaire || v.pronominal)) {
      sig('auxiliaireAdmis : l’autre auxiliaire (« avoir » ou « etre »), pas pour un verbe pronominal');
    }
    if (v.groupe === 0 && !['être', 'avoir'].includes(v.infinitif)) sig('groupe 0 réservé à être et avoir');
    for (const temps of TEMPS_SIMPLES) {
      const row = v.formes?.[temps];
      if (!Array.isArray(row) || row.length !== 6) { sig(`${temps} : 6 cases attendues`); continue; }
      row.forEach((x, p) => {
        const gs = graphies(x);
        if (x != null && !gs.length) sig(`${temps}[${p}] : forme vide`);
        if (Array.isArray(x) && (x.length < 2 || new Set(x).size !== x.length)) sig(`${temps}[${p}] : liste de graphies : au moins 2, sans doublon`);
        for (const g of gs) if (!LETTRES.test(g)) sig(`${temps}[${p}] : caractère inattendu dans « ${g} »`);
        const attendue = temps === 'imperatif'
          ? [1, 3, 4].includes(p) && !v.pronominal && !(v.personnes && !v.personnes.includes(p))
          : !v.personnes || v.personnes.includes(p);
        if (temps === 'imperatif') {
          if (!attendue && gs.length) sig(`imperatif[${p}] : case qui doit rester vide`);
          if ([0, 2, 5].includes(p) && gs.length) sig(`imperatif[${p}] : l’impératif n’a que tu, nous, vous`);
        } else if (attendue && !gs.length) sig(`${temps}[${p}] : forme manquante`);
        else if (!attendue && gs.length) sig(`${temps}[${p}] : forme en trop (verbe impersonnel)`);
      });
    }
    if (pb.some((m) => m.startsWith(`${lieu} — `))) continue;

    // 1er et 2e groupes : tout est recalculé et comparé.
    const inf = infinitifSimple(v.infinitif);
    const calc = v.groupe === 1 ? conjuguerPremierGroupe(inf) : v.groupe === 2 ? conjuguerDeuxiemeGroupe(inf) : null;
    if (v.groupe === 1 && !/er$/.test(inf)) sig('1er groupe : infinitif en -er attendu');
    if (v.groupe === 2 && !/[iï]r$/.test(inf)) sig('2e groupe : infinitif en -ir attendu');
    if (calc) {
      if (calc.participe !== v.participe) sig(`participe : « ${v.participe} » au lieu de « ${calc.participe} »`);
      for (const temps of TEMPS_SIMPLES) {
        v.formes[temps].forEach((x, p) => {
          const gs = graphies(x);
          if (!gs.length) return;
          const attendu = calc.formes[temps][p];
          if (!memeEnsemble(gs, attendu)) sig(`${temps}[${p}] : « ${gs.join(' / ')} » au lieu de « ${attendu.join(' / ')} »`);
        });
      }
    }
    pb.push(...coherenceInterne(v).map((m) => `${lieu} — ${m}`));
  }
  for (const aux of ['être', 'avoir']) if (!vus.has(aux)) pb.push(`verbe « ${aux} » absent (auxiliaire)`);
  return pb;
}

/** Contrôles valables pour tous les groupes (repèrent une faute de frappe dans les verbes irréguliers). */
function coherenceInterne(v) {
  const pb = [];
  const F = v.formes;
  const inf = infinitifSimple(v.infinitif);
  const g = (t, p) => graphies(F[t][p]);
  // Conditionnel = radical du futur + -ais, -ais, -ait, -ions, -iez, -aient.
  const TF = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
  const TC = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
  for (let p = 0; p < 6; p++) {
    const fut = g('futur', p);
    const cond = g('conditionnel', p);
    if (!fut.length) continue;
    const attendu = fut.map((f) => (f.endsWith(TF[p]) ? f.slice(0, -TF[p].length) + TC[p] : null));
    if (attendu.includes(null)) pb.push(`futur[${p}] : terminaison inattendue (« ${fut.join(' / ')} »)`);
    else if (!memeEnsemble(attendu, cond)) pb.push(`conditionnel[${p}] : « ${cond.join(' / ')} » ne suit pas le futur (« ${attendu.join(' / ')} »)`);
  }
  // Imparfait = radical de « nous » au présent + -ais… (sauf être).
  if (v.infinitif !== 'être' && g('present', 3).length) {
    const rad = g('present', 3).map((f) => f.replace(/ons$/, ''));
    TC.forEach((t, p) => {
      const imp = g('imparfait', p);
      // « nous mangeons » → « mangions », « nous commençons » → « commencions » (ge / ç inutiles devant i).
      const att = rad.map((r) => (r + t).replace(/ç(?=i)/, 'c').replace(/ge(?=i)/, 'g'));
      if (!memeEnsemble(imp, att)) pb.push(`imparfait[${p}] : « ${imp.join(' / ')} » ne suit pas « nous ${g('present', 3).join(' / ')} »`);
    });
  }
  // Passé simple : un seul type de terminaisons sur un radical commun.
  const TYPES_PS = [['ai', 'as', 'a', 'âmes', 'âtes', 'èrent'], ['is', 'is', 'it', 'îmes', 'îtes', 'irent'],
    ['us', 'us', 'ut', 'ûmes', 'ûtes', 'urent'], ['ins', 'ins', 'int', 'înmes', 'întes', 'inrent'],
    ['ïs', 'ïs', 'ït', 'ïmes', 'ïtes', 'ïrent']];
  const ps = [0, 1, 2, 3, 4, 5].map((p) => g('passe-simple', p)).filter((x) => x.length);
  if (ps.length === 6) {
    const ok = TYPES_PS.some((T) => {
      const r0 = ps[0][0].endsWith(T[0]) ? ps[0][0].slice(0, -T[0].length) : null;
      if (r0 == null) return false;
      // Après c / g : « ç » ou « ge » devant a (je commençai, nous mangeâmes) — rien de tel aux autres types.
      return ps.every((l, p) => l.length === 1 && l[0].endsWith(T[p]) && [r0, r0.replace(/ç$/, 'c'), r0.replace(/ge$/, 'g')].includes(l[0].slice(0, -T[p].length).replace(/ç$/, 'c').replace(/ge$/, 'g')));
    });
    if (!ok) pb.push(`passé simple : terminaisons ou radical incohérents (${ps.map((l) => l.join('/')).join(', ')})`);
  }
  // Impératif = présent (tu : sans -s pour les verbes en -es et « va »), sauf être, avoir, savoir, vouloir.
  if (!['être', 'avoir', 'savoir', 'vouloir'].includes(inf)) {
    for (const p of [1, 3, 4]) {
      const imp = g('imperatif', p);
      if (!imp.length) continue;
      const pres = g('present', p).map((f) => (p === 1 && (/es$/.test(f) || f === 'vas') ? f.slice(0, -1) : f));
      if (!memeEnsemble(imp, pres)) pb.push(`imperatif[${p}] : « ${imp.join(' / ')} » au lieu de « ${pres.join(' / ')} »`);
    }
  }
  // Subjonctif nous / vous = imparfait (sauf être, avoir, faire, pouvoir, savoir) ; je, tu, il, ils sur une même base.
  if (!['être', 'avoir', 'faire', 'pouvoir', 'savoir'].includes(inf)) {
    for (const p of [3, 4]) {
      if (!g('subjonctif', p).length) continue;
      if (!memeEnsemble(g('subjonctif', p), g('imparfait', p))) pb.push(`subjonctif[${p}] : « ${g('subjonctif', p).join(' / ')} » différent de l’imparfait`);
    }
  }
  if (g('subjonctif', 0).length && g('subjonctif', 5).length) {
    const base = g('subjonctif', 0).map((f) => f.replace(/e$/, ''));
    const S = ['e', 'es', 'e', null, null, 'ent'];
    for (const p of [0, 1, 2, 5]) {
      if (['être', 'avoir'].includes(inf)) break;
      if (!memeEnsemble(g('subjonctif', p), base.map((b) => b + S[p]))) pb.push(`subjonctif[${p}] : « ${g('subjonctif', p).join(' / ')} » ne suit pas « que je ${g('subjonctif', 0).join(' / ')} »`);
    }
  }
  // Rectifications de 1990 : « î » des verbes en -aître et de « plaire » facultatif (sauf au passé simple).
  for (const t of TEMPS_SIMPLES) {
    if (t === 'passe-simple') continue;
    F[t].forEach((x, p) => {
      const gs = graphies(x);
      for (const f of gs) if (/î/.test(f) && !gs.includes(f.replace(/î/g, 'i'))) pb.push(`${t}[${p}] : graphie de 1990 « ${f.replace(/î/g, 'i')} » à ajouter`);
    });
  }
  return pb;
}
