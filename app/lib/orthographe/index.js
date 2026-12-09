/**
 * Chasse aux fautes — logique pure (testable, sans React).
 *
 * Données : orthographe/regles.json (55 règles, du CP à la Terminale) et
 * orthographe/phrases/<regle>.json : { regle, phrases: [{ id, texte, faute, explication }] }
 *   - faute = null : la phrase est juste (l'élève doit répondre « Pas de faute ») ;
 *   - faute = { mot, correction, rang? } : `mot` (un ou plusieurs mots, séparés par une espace)
 *     est écrit dans `texte` à la place de `correction` ; `rang` = position (0, 1, 2…) du premier
 *     mot dans la phrase découpée, facultatif si `mot` n'y apparaît qu'une fois ; `correction`
 *     peut être vide (mot à supprimer : « pallier à un manque »).
 *
 * Fonctions :
 *   decouper(texte)            → mots touchables { texte, coeur } (ponctuation collée au mot voisin)
 *   localiserFaute(phrase)     → { debut, fin } (indices de mots) ou null
 *   corriger(phrase)           → texte juste
 *   juger(phrase, choix)       → true / false (choix = indice du mot touché, ou PAS_DE_FAUTE)
 *   verifierPhrase(phrase)     → liste des problèmes (vérificateur, tests)
 *   choisirPhrase(...)         → prochaine phrase du parcours adaptatif
 *   noter(etat, ...)           → nouvel état de progression après une réponse
 *   fusionnerOrthographe(a, b) → synchronisation de deux appareils
 */

export const PAS_DE_FAUTE = -1;

/** Classes dans l'ordre (les voies technologiques suivent les mêmes règles que la voie générale). */
export const NIVEAUX = ['cp', 'ce1', 'ce2', 'cm1', 'cm2', 'sixieme', 'cinquieme', 'quatrieme', 'troisieme', 'seconde', 'premiere', 'terminale'];
const ALIAS = { 'premiere-techno': 'premiere', 'terminale-techno': 'terminale' };

export function rangNiveau(niveau) {
  const i = NIVEAUX.indexOf(ALIAS[niveau] ?? niveau);
  return i < 0 ? NIVEAUX.length - 1 : i;
}

// ─── Découpage ───────────────────────────────────────────────────────────────────

const LETTRE = /[\p{L}\p{N}]/u;
const BORDS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** Apostrophes et espaces unifiées (comparaisons). */
export function normaliser(s) {
  return String(s ?? '')
    .replace(/[’ʼ‘`]/g, "'")
    .replace(/[  ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Découpe une phrase en mots touchables. Une ponctuation isolée (« ! », « ? », « : », « » »…)
 * est collée au mot précédent (ou au suivant s'il n'y en a pas), pour qu'un signe seul ne soit
 * jamais une case à toucher.
 */
export function decouper(texte) {
  const bruts = String(texte ?? '').split(/[ \t\n]+/).filter(Boolean);
  const mots = [];
  let enAttente = '';
  for (const b of bruts) {
    if (!LETTRE.test(b)) {
      if (mots.length) mots[mots.length - 1].texte += ` ${b}`;
      else enAttente += `${b} `;
      continue;
    }
    mots.push({ texte: enAttente + b });
    enAttente = '';
  }
  if (enAttente && mots.length) mots[mots.length - 1].texte += ` ${enAttente.trim()}`;
  for (const m of mots) m.coeur = coeur(m.texte);
  return mots;
}

/** Le mot sans la ponctuation qui l'entoure (« l'école, » → « l'école »). */
export function coeur(mot) {
  return normaliser(mot).replace(/ [^\p{L}\p{N}]+$/u, '').replace(/^[^\p{L}\p{N}]+ /u, '').replace(BORDS, '');
}

const nbMots = (s) => normaliser(s).split(' ').filter(Boolean).length;

/** Position de la faute dans la phrase découpée : { debut, fin } (fin incluse), ou null. */
export function localiserFaute(phrase, mots = decouper(phrase.texte)) {
  const f = phrase.faute;
  if (!f) return null;
  const cible = normaliser(f.mot);
  const n = nbMots(cible);
  const egal = (i) => mots.slice(i, i + n).map((m) => m.coeur).join(' ') === cible;
  if (Number.isInteger(f.rang)) return egal(f.rang) ? { debut: f.rang, fin: f.rang + n - 1 } : null;
  const trouves = [];
  for (let i = 0; i + n <= mots.length; i++) if (egal(i)) trouves.push(i);
  return trouves.length === 1 ? { debut: trouves[0], fin: trouves[0] + n - 1 } : null;
}

/** Texte juste (la faute remplacée par sa correction, ponctuation conservée). */
export function corriger(phrase) {
  const mots = decouper(phrase.texte);
  const pos = localiserFaute(phrase, mots);
  if (!pos) return phrase.texte;
  const premier = mots[pos.debut].texte;
  const dernier = mots[pos.fin].texte;
  const avant = premier.slice(0, premier.search(LETTRE));
  const finLettres = dernier.length - [...dernier].reverse().join('').search(LETTRE);
  const apres = dernier.slice(finLettres);
  const correction = String(phrase.faute.correction ?? '');
  const remplacement = correction ? `${avant}${correction}${apres}` : `${avant}${apres}`.trim();
  const res = [...mots.slice(0, pos.debut).map((m) => m.texte), remplacement, ...mots.slice(pos.fin + 1).map((m) => m.texte)];
  return res.filter(Boolean).join(' ').replace(/ ([,.])/g, '$1');
}

/** Bonne réponse ? `choix` = indice du mot touché, ou PAS_DE_FAUTE. */
export function juger(phrase, choix) {
  const pos = localiserFaute(phrase);
  if (!pos) return choix === PAS_DE_FAUTE;
  return Number.isInteger(choix) && choix >= pos.debut && choix <= pos.fin;
}

// ─── Vérificateur (données) ──────────────────────────────────────────────────────

/** Problèmes d'une phrase (liste vide = phrase valide). */
export function verifierPhrase(p, regleId = null) {
  const pb = [];
  if (!p || typeof p !== 'object') return ['phrase absente'];
  if (!/^[a-z0-9-]+-\d{2,3}$/.test(String(p.id ?? ''))) pb.push(`identifiant invalide : « ${p.id} »`);
  if (regleId && !String(p.id ?? '').startsWith(`${regleId}-`)) pb.push(`identifiant « ${p.id} » sans le préfixe « ${regleId}- »`);
  const t = String(p.texte ?? '');
  if (!t.trim()) pb.push('texte vide');
  if (t !== t.trim() || / {2}/.test(t)) pb.push('espaces en trop');
  if (!/[.!?…»]$/.test(t.trim())) pb.push('la phrase doit finir par . ! ? … ou »');
  if (/\$|\\|\*|_/.test(t)) pb.push('caractère interdit ($, \\, *, _)');
  if (!String(p.explication ?? '').trim()) pb.push('explication vide');
  const mots = decouper(t);
  if (mots.length < 2) pb.push('phrase trop courte');
  if (mots.length > 30) pb.push('phrase trop longue (plus de 30 mots)');
  if (p.faute !== null) {
    const f = p.faute;
    if (!f || typeof f !== 'object') pb.push('faute : objet attendu (ou null)');
    else {
      if (!normaliser(f.mot)) pb.push('faute.mot vide');
      if (typeof f.correction !== 'string') pb.push('faute.correction : texte attendu');
      if (normaliser(f.mot) === normaliser(f.correction)) pb.push('faute.mot identique à la correction');
      const pos = localiserFaute(p, mots);
      if (!pos) pb.push(Number.isInteger(f.rang)
        ? `faute.mot « ${f.mot} » absent au rang ${f.rang} (mots : ${mots.map((m, i) => `${i}:${m.coeur}`).join(' ')})`
        : `faute.mot « ${f.mot} » introuvable ou présent plusieurs fois (préciser rang)`);
      else {
        const juste = corriger(p);
        if (normaliser(juste) === normaliser(t)) pb.push('la correction ne change pas la phrase');
      }
    }
  }
  return pb;
}

// ─── Progression et parcours adaptatif ───────────────────────────────────────────

/** Une règle est maîtrisée après SERIE_MAITRISE bonnes réponses d'affilée (et au moins MIN_ESSAIS essais). */
export const SERIE_MAITRISE = 4;
export const MIN_ESSAIS = 5;
/** Règle d'une classe précédente (`rapide`) : maîtrisée dès 2 bonnes réponses sans erreur (l'élève la connaît déjà). */
export const SERIE_RAPIDE = 2;
/** Révisions d'une règle maîtrisée : 3, 7, 15 puis 30 jours. */
export const RAPPELS = [3, 7, 15, 30];
/** Nombre de phrases d'une série. */
export const TAILLE_SERIE = 10;
/** Règles travaillées en même temps (les premières non maîtrisées, dans l'ordre du programme). */
export const REGLES_EN_COURS = 3;
/** Phrases vues récemment (gardées pour ne pas les reproposer tout de suite). */
export const MAX_RECENTES = 400;

/** Phrases vues récemment : liste de [id, instant en ms], la plus récente d'abord. */
function listeRecentes(etat) {
  return (Array.isArray(etat?.recentes) ? etat.recentes : [])
    .map((x) => (Array.isArray(x) ? [String(x[0]), Number(x[1]) || 0] : [String(x), 0]))
    .filter((x) => x[0]);
}
export const idsRecents = (etat) => listeRecentes(etat).map((x) => x[0]);

export function etatVide() {
  return { regles: {}, recentes: [], series: 0, reponses: 0, justes: 0, maj: 0 };
}

function ajouterJours(jour, n) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Règles proposées à un élève de cette classe : celles de sa classe et des classes d'avant. */
export function reglesDuNiveau(regles, niveau) {
  const r = rangNiveau(niveau);
  return regles.filter((x) => rangNiveau(x.niveau) <= r);
}

/** Statut d'une règle : 'nouvelle' | 'en_cours' | 'maitrisee' | 'a_revoir'. */
export function statutRegle(etat, id, jour) {
  const s = etat?.regles?.[id];
  if (!s || !s.essais) return 'nouvelle';
  if (!s.maitrisee) return 'en_cours';
  return s.prochaine && s.prochaine <= jour ? 'a_revoir' : 'maitrisee';
}

/** Règles que l'élève travaille maintenant, et règles maîtrisées à revoir aujourd'hui. */
export function planDuJour(etat, regles, niveau, jour) {
  const dispo = reglesDuNiveau(regles, niveau)
    .slice()
    .sort((a, b) => rangNiveau(a.niveau) - rangNiveau(b.niveau));
  const enCours = dispo.filter((r) => !etat?.regles?.[r.id]?.maitrisee).slice(0, REGLES_EN_COURS);
  const aRevoir = dispo.filter((r) => statutRegle(etat, r.id, jour) === 'a_revoir');
  return { enCours, aRevoir, dispo };
}

/**
 * Prochaine phrase : 70 % sur les règles en cours, 30 % en révision (s'il y en a), ou sur la
 * règle imposée (`regleId`). Dans la règle : une phrase pas vue récemment, au hasard.
 * `alea` : fonction () => nombre dans [0, 1[ (Math.random par défaut, graine fixe dans les tests).
 */
export function choisirPhrase({ etat, regles, phrasesParRegle, niveau, jour, regleId = null, exclure = [], alea = Math.random }) {
  let candidates;
  if (regleId) candidates = [regleId];
  else {
    const { enCours, aRevoir, dispo } = planDuJour(etat, regles, niveau, jour);
    const revoir = aRevoir.map((r) => r.id);
    const cours = enCours.map((r) => r.id);
    if (revoir.length && (!cours.length || alea() < 0.3)) candidates = revoir;
    else if (cours.length) candidates = cours;
    else candidates = dispo.map((r) => r.id); // tout est maîtrisé : entretien sur toutes les règles
  }
  candidates = candidates.filter((id) => (phrasesParRegle[id] ?? []).length);
  if (!candidates.length) return null;
  // Une règle dont toutes les phrases sont déjà dans la série n'est choisie qu'en dernier recours.
  const dejaVues = new Set(exclure);
  const libres = candidates.filter((id) => phrasesParRegle[id].some((p) => !dejaVues.has(p.id)));
  if (libres.length) candidates = libres;
  const id = candidates[Math.floor(alea() * candidates.length)];
  const liste = phrasesParRegle[id];
  const recentes = new Set([...idsRecents(etat), ...exclure]);
  const neuves = liste.filter((p) => !recentes.has(p.id));
  let pool = neuves;
  if (!pool.length) {
    // Toutes vues : la plus anciennement vue d'abord (ordre de `recentes`), sauf celles de la série.
    const ordre = new Map(idsRecents(etat).map((x, i) => [x, i]));
    const exclues = new Set(exclure);
    // `ordre` : 0 = vue le plus récemment → on garde les 3 vues il y a le plus longtemps.
    pool = liste.filter((p) => !exclues.has(p.id)).sort((a, b) => (ordre.get(b.id) ?? -1) - (ordre.get(a.id) ?? -1)).slice(0, 3);
    if (!pool.length) pool = liste;
  }
  return pool[Math.floor(alea() * pool.length)];
}

/** Nouvel état après une réponse (`maintenant` en ms, pour la synchronisation). */
export function noter(etat, { regleId, phraseId, juste, jour, maintenant = Date.now(), rapide = false }) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  const avant = e.regles?.[regleId] ?? { essais: 0, justes: 0, serie: 0, maitrisee: false, rappel: 0, prochaine: null };
  const s = { ...avant, essais: avant.essais + 1, justes: avant.justes + (juste ? 1 : 0), maj: maintenant };
  if (juste) {
    s.serie = avant.serie + 1;
    const sansFaute = rapide && s.serie >= SERIE_RAPIDE && s.justes === s.essais;
    if (!avant.maitrisee && ((s.serie >= SERIE_MAITRISE && s.essais >= MIN_ESSAIS) || sansFaute)) {
      s.maitrisee = true;
      s.rappel = 0;
      s.prochaine = ajouterJours(jour, RAPPELS[0]);
      s.maitriseeLe = jour;
    } else if (avant.maitrisee && avant.prochaine && avant.prochaine <= jour) {
      s.rappel = Math.min((avant.rappel ?? 0) + 1, RAPPELS.length - 1);
      s.prochaine = ajouterJours(jour, RAPPELS[s.rappel]);
    }
  } else {
    s.serie = 0;
    if (avant.maitrisee) { s.maitrisee = false; s.rappel = 0; s.prochaine = null; }
  }
  const recentes = [[phraseId, maintenant], ...listeRecentes(e).filter((x) => x[0] !== phraseId)].slice(0, MAX_RECENTES);
  return {
    ...e,
    regles: { ...(e.regles ?? {}), [regleId]: s },
    recentes,
    reponses: (e.reponses ?? 0) + 1,
    justes: (e.justes ?? 0) + (juste ? 1 : 0),
    maj: maintenant,
  };
}

/** Fin d'une série : compteur de séries. */
export function terminerSerie(etat, maintenant = Date.now()) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  return { ...e, series: (e.series ?? 0) + 1, maj: maintenant };
}

/** XP d'une série : 2 par bonne réponse, +5 si la série est sans faute. */
export function xpSerie(justes, total) {
  if (!total) return 0;
  return 2 * justes + (justes === total ? 5 : 0);
}

/** Résumé pour l'accueil et l'écran : règles maîtrisées / disponibles, à revoir aujourd'hui. */
export function resume(etat, regles, niveau, jour) {
  const dispo = reglesDuNiveau(regles, niveau);
  let maitrisees = 0;
  let aRevoir = 0;
  for (const r of dispo) {
    const st = statutRegle(etat, r.id, jour);
    if (st === 'maitrisee') maitrisees++;
    if (st === 'a_revoir') { aRevoir++; maitrisees++; }
  }
  return { maitrisees, total: dispo.length, aRevoir, reponses: etat?.reponses ?? 0, justes: etat?.justes ?? 0 };
}

/** Ordre total (pour départager deux fiches de même date sans dépendre de l'appareil). */
const cle = (x) => JSON.stringify(x ?? null);

/**
 * Synchronisation (commutative et associative) : pour chaque règle, la fiche la plus récente (`maj`,
 * puis un choix fixe) ; compteurs globaux au maximum ; phrases récentes : réunion, chaque phrase à
 * sa date la plus récente, les MAX_RECENTES plus récentes.
 */
export function fusionnerOrthographe(a, b) {
  const ea = a && typeof a === 'object' && !Array.isArray(a) ? a : null;
  const eb = b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  if (!ea) return eb ?? undefined;
  if (!eb) return ea;
  const regles = {};
  for (const src of [ea.regles, eb.regles]) {
    if (!src || typeof src !== 'object') continue;
    for (const [id, s] of Object.entries(src)) {
      const t = regles[id];
      const ms = Number(s?.maj) || 0;
      const mt = Number(t?.maj) || 0;
      if (!t || ms > mt || (ms === mt && cle(s) > cle(t))) regles[id] = s;
    }
  }
  const dates = new Map();
  for (const [id, t] of [...listeRecentes(ea), ...listeRecentes(eb)]) dates.set(id, Math.max(dates.get(id) ?? 0, t));
  const recentes = [...dates.entries()]
    .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0))
    .slice(0, MAX_RECENTES);
  const n = (x) => Number(x) || 0;
  return {
    regles,
    recentes,
    series: Math.max(n(ea.series), n(eb.series)),
    reponses: Math.max(n(ea.reponses), n(eb.reponses)),
    justes: Math.max(n(ea.justes), n(eb.justes)),
    maj: Math.max(n(ea.maj), n(eb.maj)),
  };
}

/** Résumé pour la carte d'accueil, sans charger les règles : { maitrisees, aRevoir }. */
export function resumeAccueil(etat, jour) {
  let maitrisees = 0;
  let aRevoir = 0;
  for (const s of Object.values(etat?.regles ?? {})) {
    if (!s?.maitrisee) continue;
    if (s.prochaine && s.prochaine <= jour) aRevoir++;
    else maitrisees++;
  }
  return { maitrisees, aRevoir };
}
