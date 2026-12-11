/**
 * Calcul mental chronométré : questions adaptées à la classe (CP → Terminale) et au
 * niveau choisi (Débutant, Intermédiaire, Expert), deux modes (série de 10, 60 secondes),
 * records personnels, historique et fusion entre appareils.
 *
 * Suivi dans `profil.calculMental` :
 *   {
 *     difficulte, majDifficulte,          // dernier niveau choisi (ms)
 *     parties,                            // nombre de parties terminées
 *     records: { '<classe>|<niveau>|<mode>': { justes, total, temps, date, id } },
 *     historique: [{ id, date, classe, difficulte, mode, justes, total, temps, points }]  // 30 max
 *   }
 * Remarque : `enigmes` contient aussi une famille « calcul mental » (une seule forme : calcul
 * avec priorités, sans niveau scolaire) : ce module, lui, suit la progression du CP à la Terminale.
 */

import { GENERATEURS, choisir } from './generateurs.js';
import { PROGRAMME } from './programme.js';
import { lireNombre, egal, ecrire, estDecimal } from './nombres.js';

export { lireNombre, ecrire } from './nombres.js';
export { PROGRAMME } from './programme.js';

export const CLASSES = ['cp', 'ce1', 'ce2', 'cm1', 'cm2', 'sixieme', 'cinquieme', 'quatrieme', 'troisieme',
  'seconde', 'premiere', 'premiere-techno', 'terminale', 'terminale-techno'];
export const DIFFICULTES = ['debutant', 'intermediaire', 'expert'];
export const LIBELLES_DIFFICULTE = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert' };
export const DESCRIPTIONS_DIFFICULTE = {
  debutant: 'Les calculs de base de ta classe.',
  intermediaire: 'Des calculs un peu plus longs.',
  expert: 'Les calculs les plus difficiles de ta classe.',
};
export const MODES = ['serie', 'chrono'];
export const LIBELLES_MODE = { serie: 'Série de 10', chrono: '60 secondes' };
export const TAILLE_SERIE = 10;
export const DUREE_CHRONO = 60; // secondes
export const XP_PAR_BONNE = { debutant: 1, intermediaire: 2, expert: 3 };
export const BONUS_SANS_FAUTE = 5;
export const MAX_XP_CHRONO = 30; // bonnes réponses comptées au plus en 60 s
export const MAX_HISTORIQUE = 30;

const rang = (c) => CLASSES.indexOf(c);

/** Classe utilisable par le module (null si inconnue). */
export function classeValide(c) {
  return CLASSES.includes(c) ? c : null;
}

/**
 * Touches utiles du clavier pour une classe : signe moins dès la 5e, virgule dès le CM1,
 * barre de fraction dès la 6e.
 */
export function clavierDe(classe) {
  const r = rang(classe);
  return { virgule: r >= rang('cm1'), moins: r >= rang('cinquieme'), fraction: r >= rang('sixieme') };
}

/** Ordre de passage des familles : mélangé, puis parcouru en boucle (variété dans une série). */
function ordre(liste, rand) {
  const l = liste.map((_, i) => i);
  for (let i = l.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Une question de la famille n° `k` de la liste (classe, niveau). */
export function questionDeFamille(classe, difficulte, k, rand = Math.random) {
  const [nom, params] = PROGRAMME[classe][difficulte][k];
  return { ...GENERATEURS[nom](rand, params), famille: nom };
}

/**
 * Fabrique un générateur de questions sans doublon d'énoncé (série de 10 ou 60 secondes).
 * @returns {() => object} chaque appel donne la question suivante ({ id, enonce, valeur, … })
 */
export function creerTirage(classe, difficulte, rand = Math.random) {
  const c = classeValide(classe) ?? 'sixieme';
  const d = DIFFICULTES.includes(difficulte) ? difficulte : 'debutant';
  const familles = PROGRAMME[c][d];
  let tour = ordre(familles, rand);
  let pos = 0;
  const vus = new Set();
  let numero = 0;
  return () => {
    if (pos >= tour.length) { tour = ordre(familles, rand); pos = 0; }
    const k = tour[pos];
    pos += 1;
    let qn = questionDeFamille(c, d, k, rand);
    for (let i = 0; i < 30 && vus.has(qn.enonce); i += 1) qn = questionDeFamille(c, d, Math.floor(rand() * familles.length), rand);
    vus.add(qn.enonce);
    numero += 1;
    return { ...qn, id: numero, classe: c, difficulte: d };
  };
}

/** Série de `n` questions. */
export function genererSerie(classe, difficulte, n = TAILLE_SERIE, rand = Math.random) {
  const suivante = creerTirage(classe, difficulte, rand);
  return Array.from({ length: n }, () => suivante());
}

/**
 * Juge la réponse tapée.
 * @returns {{ lisible: boolean, juste: boolean }} lisible = c'est bien un nombre
 */
export function juger(question, texte) {
  const v = lireNombre(texte);
  if (!v) return { lisible: false, juste: false };
  return { lisible: true, juste: egal(v, question.valeur) };
}

/** La bonne réponse écrite en français (« 3,5 », « −2 », « 2/3 »). */
export function reponseAttendue(question) {
  return ecrire(question.valeur);
}

/** La réponse peut-elle être tapée avec le clavier de la classe ? */
export function tapable(question, classe) {
  const k = clavierDe(classe);
  const v = question.valeur;
  if (v.n < 0 && !k.moins) return false;
  if (v.d !== 1 && !(estDecimal(v) ? k.virgule || k.fraction : k.fraction)) return false;
  return true;
}

/** XP d'une partie. */
export function xpPartie({ mode, difficulte, justes, total }) {
  const parBonne = XP_PAR_BONNE[difficulte] ?? 1;
  const n = Math.max(0, Number(justes) || 0);
  if (mode === 'chrono') return parBonne * Math.min(n, MAX_XP_CHRONO);
  return parBonne * n + (n > 0 && n === total && total >= TAILLE_SERIE ? BONUS_SANS_FAUTE : 0);
}

export const cleRecord = (classe, difficulte, mode) => `${classe}|${difficulte}|${mode}`;

/** Texte stable (clés triées) : sert à départager deux valeurs de façon fixe. */
function stable(x) {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`;
  return JSON.stringify(x) ?? 'null';
}

/**
 * Le meilleur de deux résultats : plus de bonnes réponses, puis moins de temps,
 * puis le plus ancien (le record a été atteint en premier), puis un choix fixe.
 */
export function meilleur(a, b) {
  const ok = (r) => r && typeof r === 'object' && Number.isFinite(Number(r.justes));
  if (!ok(a)) return ok(b) ? b : undefined;
  if (!ok(b)) return a;
  const ja = Number(a.justes); const jb = Number(b.justes);
  if (ja !== jb) return ja > jb ? a : b;
  const ta = Number(a.temps) || 0; const tb = Number(b.temps) || 0;
  if (ta !== tb) return ta < tb ? a : b;
  const da = String(a.date ?? ''); const db = String(b.date ?? '');
  if (da !== db) return da < db ? a : b;
  return stable(a) <= stable(b) ? a : b;
}

export function etatVide() {
  return { difficulte: 'debutant', majDifficulte: 0, parties: 0, records: {}, historique: [] };
}

const objet = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

/** Niveau mémorisé (débutant par défaut). */
export function difficulteDe(etat) {
  const d = objet(etat).difficulte;
  return DIFFICULTES.includes(d) ? d : 'debutant';
}

export function choisirDifficulte(etat, difficulte, maintenant = Date.now()) {
  const e = { ...etatVide(), ...objet(etat) };
  if (!DIFFICULTES.includes(difficulte)) return e;
  return { ...e, difficulte, majDifficulte: Math.max(maintenant, (Number(e.majDifficulte) || 0) + 1) };
}

/** Record d'une classe, d'un niveau et d'un mode (undefined s'il n'y en a pas). */
export function recordDe(etat, classe, difficulte, mode) {
  return objet(objet(etat).records)[cleRecord(classe, difficulte, mode)];
}

/**
 * Enregistre une partie terminée.
 * @param {object} partie { id, date (ISO), classe, difficulte, mode, justes, total, temps (ms), points }
 * @returns {{ etat, nouveauRecord: boolean, ancien }}
 */
export function enregistrerPartie(etat, partie) {
  const e = { ...etatVide(), ...objet(etat) };
  const cle = cleRecord(partie.classe, partie.difficulte, partie.mode);
  const records = { ...objet(e.records) };
  const ancien = records[cle];
  const candidat = { id: partie.id, justes: partie.justes, total: partie.total, temps: partie.temps, date: partie.date };
  const garde = meilleur(ancien, candidat);
  const nouveauRecord = partie.justes > 0 && garde === candidat;
  records[cle] = garde;
  const historique = [partie, ...(Array.isArray(e.historique) ? e.historique : [])].slice(0, MAX_HISTORIQUE);
  return { etat: { ...e, records, historique, parties: (Number(e.parties) || 0) + 1 }, nouveauRecord, ancien };
}

/**
 * Fusion de deux appareils : records par clé (le meilleur), historique réuni (par id,
 * 30 plus récents), nombre de parties (max), niveau choisi le plus récemment.
 * Commutative, associative, idempotente.
 */
export function fusionnerCalculMental(a, b) {
  const okA = a && typeof a === 'object' && !Array.isArray(a);
  const okB = b && typeof b === 'object' && !Array.isArray(b);
  if (!okA) return okB ? b : undefined;
  if (!okB) return a;
  const records = {};
  for (const src of [objet(a.records), objet(b.records)]) {
    for (const [k, r] of Object.entries(src)) {
      const m = meilleur(records[k], r);
      if (m !== undefined) records[k] = m;
    }
  }
  const parId = new Map();
  for (const h of [...(Array.isArray(a.historique) ? a.historique : []), ...(Array.isArray(b.historique) ? b.historique : [])]) {
    if (!h || typeof h !== 'object' || h.id == null) continue;
    const deja = parId.get(String(h.id));
    parId.set(String(h.id), deja && stable(deja) > stable(h) ? deja : h);
  }
  const historique = [...parId.values()]
    .sort((x, y) => String(y.date ?? '').localeCompare(String(x.date ?? '')) || String(y.id).localeCompare(String(x.id)))
    .slice(0, MAX_HISTORIQUE);
  const ma = Number(a.majDifficulte) || 0;
  const mb = Number(b.majDifficulte) || 0;
  const da = difficulteDe(a);
  const db = difficulteDe(b);
  const prend = ma !== mb ? (ma > mb ? a : b) : (da >= db ? a : b);
  return {
    difficulte: difficulteDe(prend),
    majDifficulte: Math.max(ma, mb),
    parties: Math.max(Number(a.parties) || 0, Number(b.parties) || 0),
    records,
    historique,
  };
}

export { resumeAccueil } from './resume.js';

/** Temps lisible : 43 200 ms → « 43,2 s », 75 000 ms → « 1 min 15 s ». */
export function formaterTemps(ms) {
  const dixiemes = Math.round(Math.max(0, Number(ms) || 0) / 100);
  if (dixiemes < 600) return `${Math.floor(dixiemes / 10)}${dixiemes % 10 ? `,${dixiemes % 10}` : ''} s`;
  const s = Math.round(dixiemes / 10);
  const m = Math.floor(s / 60);
  const r = s - 60 * m;
  return r ? `${m} min ${r} s` : `${m} min`;
}

export { choisir };
