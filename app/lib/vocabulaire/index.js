/**
 * Vocabulaire — logique pure (testable, sans React).
 *
 * Données : vocabulaire/<langue>/<theme>.json
 *   { langue, theme, titre, classe, mots: [{ id, niveau, type, fr, frAccepte?, mot, accepte?, genre?, exemple? }] }
 *   - langue : 'anglais' | 'espagnol' | 'allemand' | 'italien' ;
 *   - classe : première classe où le thème est proposé (cp … terminale) ;
 *   - niveau : 'debutant' | 'intermediaire' | 'expert' (niveau choisi par l'élève) ;
 *   - type : 'nom' | 'verbe' | 'mot' | 'expression' ;
 *   - fr : traduction française (une précision entre parenthèses n'est pas exigée dans la réponse) ;
 *     frAccepte : autres réponses françaises acceptées ;
 *   - mot : forme principale (anglais : orthographe britannique ; espagnol, allemand, italien : avec l'article
 *     pour un nom) ; accepte : variantes acceptées (synonymes courants, orthographe américaine…) ;
 *   - genre (noms, sauf en anglais) : 'm' | 'f' | 'n' | 'mpl' | 'fpl' | 'pl' ;
 *   - exemple : phrase dans la langue, le mot à trouver entre astérisques (« My *mother* is a nurse. »).
 *
 * Correction (comparerLangue, comparerFrancais) :
 *   - majuscules, ponctuation (¿ ¡ ? ! . , …), apostrophes et tirets/espaces ignorés ;
 *   - accents exigés en espagnol, en allemand et en italien (ä, ö, ü aussi) ; « ss » est accepté pour « ß »
 *     (orthographe suisse), avec un rappel ; en français, une réponse sans accents est acceptée avec un rappel ;
 *   - article exigé pour un nom espagnol, allemand ou italien quand l'énoncé le demande (niveaux Intermédiaire
 *     et Expert) ; un article faux est toujours compté faux (erreur de genre) ;
 *   - anglais : « to » devant un verbe, « the / a / an » devant un nom facultatifs ; formes contractées
 *     (I'm = I am, don't = do not…) équivalentes ;
 *   - mots qui se traduisent pareil dans le même lot (homonymes) : toutes leurs traductions sont acceptées.
 */

export const LANGUES = ['anglais', 'espagnol', 'allemand', 'italien'];
export const LIBELLES_LANGUE = { anglais: 'Anglais', espagnol: 'Espagnol', allemand: 'Allemand', italien: 'Italien' };
export const NOMS_LANGUE = { anglais: 'anglais', espagnol: 'espagnol', allemand: 'allemand', italien: 'italien' };
export const DRAPEAUX = { anglais: '🇬🇧', espagnol: '🇪🇸', allemand: '🇩🇪', italien: '🇮🇹' };

export const DIFFICULTES = ['debutant', 'intermediaire', 'expert'];
export const LIBELLES_DIFFICULTE = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert' };
export const DESCRIPTIONS_DIFFICULTE = {
  debutant: 'Mots courants, beaucoup de QCM. L’article est facultatif.',
  intermediaire: 'Plus de mots à écrire. L’article est exigé quand la consigne le demande.',
  expert: 'Mots plus rares, presque tout à écrire, article exigé.',
};
export const XP_PAR_REPONSE = { debutant: 2, intermediaire: 3, expert: 4 };
export const TAILLE_SERIE = 10;
/** Intervalles de révision (jours) selon la boîte ; un mot est maîtrisé à partir de la boîte MAITRISE. */
export const INTERVALLES = [1, 3, 7, 15, 30];
export const MAITRISE = 4;
export const MAX_HISTORIQUE = 30;

export const TYPES_QUESTION = ['qcm', 'langue-vers-fr', 'fr-vers-langue', 'trous'];
export const LIBELLES_GENRE = {
  m: 'nom masculin', f: 'nom féminin', n: 'nom neutre', mpl: 'nom masculin pluriel', fpl: 'nom féminin pluriel', pl: 'nom pluriel',
};

/** Classes dans l'ordre (les voies technologiques suivent la voie générale). */
export const NIVEAUX = ['cp', 'ce1', 'ce2', 'cm1', 'cm2', 'sixieme', 'cinquieme', 'quatrieme', 'troisieme', 'seconde', 'premiere', 'terminale'];
const ALIAS = { 'premiere-techno': 'premiere', 'terminale-techno': 'terminale' };
export function rangNiveau(niveau) {
  const i = NIVEAUX.indexOf(ALIAS[niveau] ?? niveau);
  return i < 0 ? NIVEAUX.length - 1 : i;
}

// ─── Normalisation ───────────────────────────────────────────────────────────

const ARTICLES = {
  espagnol: ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'],
  italien: ['il', 'lo', 'la', 'i', 'gli', 'le', "l'", 'un', 'uno', 'una', "un'"],
  allemand: ['der', 'die', 'das', 'ein', 'eine'],
  anglais: ['the', 'a', 'an'],
  francais: ['le', 'la', 'les', "l'", 'un', 'une', 'des'],
};

const CONTRACTIONS = [
  [/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
  [/\bit's\b/g, 'it is'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'], [/\bthat's\b/g, 'that is'],
  [/\bwhat's\b/g, 'what is'], [/\bwhere's\b/g, 'where is'], [/\bthere's\b/g, 'there is'], [/\bhow's\b/g, 'how is'],
  [/\bi've\b/g, 'i have'], [/\byou've\b/g, 'you have'], [/\bwe've\b/g, 'we have'], [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'], [/\byou'll\b/g, 'you will'], [/\bi'd\b/g, 'i would'],
  [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'], [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'], [/\bwasn't\b/g, 'was not'], [/\bcan't\b/g, 'cannot'], [/\bcan not\b/g, 'cannot'],
  [/\bwon't\b/g, 'will not'], [/\bhaven't\b/g, 'have not'], [/\bhasn't\b/g, 'has not'], [/\blet's\b/g, 'let us'],
];

/** Texte comparable : minuscules, apostrophes unifiées, ponctuation enlevée, tirets = espaces. */
export function normaliser(s, langue = null) {
  let t = String(s ?? '')
    .normalize('NFC')
    .replace(/[’ʼ‘`´]/g, "'")
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[¿¡?!.,;:«»"“”…]/g, ' ')
    .replace(/[-‑–—]/g, ' ')
    .replace(/'\s+/g, "'")
    .replace(/[\s  ]+/g, ' ')
    .trim();
  if (langue === 'anglais') for (const [re, r] of CONTRACTIONS) t = t.replace(re, r);
  return t;
}

/** Sans accents ni trémas (pour repérer une erreur d'accent). ß → ss. */
export function sansAccents(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
}

/** Sépare l'article d'un nom : { article, nom } (article = '' si absent). Texte déjà normalisé. */
export function separerArticle(t, langue) {
  for (const a of ARTICLES[langue] ?? []) {
    if (a.endsWith("'")) {
      if (t.startsWith(a) && t.length > a.length) return { article: a, nom: t.slice(a.length) };
    } else if (t.startsWith(`${a} `)) return { article: a, nom: t.slice(a.length + 1) };
  }
  return { article: '', nom: t };
}

/** Le mot entre astérisques d'un exemple, et la phrase à trous. */
export function analyserExemple(exemple) {
  const m = /^(.*?)\*([^*]+)\*(.*)$/.exec(String(exemple ?? ''));
  if (!m) return null;
  return { avant: m[1], trou: m[2], apres: m[3], texte: `${m[1]}${m[2]}${m[3]}`, aTrous: `${m[1]}____${m[3]}` };
}

/** Toutes les formes acceptées (forme principale d'abord). */
export const formes = (mot) => [mot.mot, ...(mot.accepte ?? [])];
export const formesFr = (mot) => [mot.fr, ...(mot.frAccepte ?? [])];

/** La précision entre parenthèses n'est qu'une aide : « la fille (enfant de quelqu'un) » → « la fille ». */
export function sansPrecision(s) {
  return String(s ?? '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Comparaison ─────────────────────────────────────────────────────────────

const AVEC_ARTICLE = ['espagnol', 'allemand', 'italien'];

/**
 * Juge une réponse écrite dans la langue étudiée.
 * attendus : liste de formes acceptées (« la madre », « mamá »…) ; options : { articleExige, type }.
 * Résultat : { juste, message?, remarque?, forme } (forme = la forme attendue la plus proche, à afficher).
 */
export function comparerLangue(reponse, attendus, langue, { articleExige = false, type = 'mot' } = {}) {
  const r = normaliser(reponse, langue);
  const liste = attendus.filter(Boolean);
  const principal = liste[0] ?? '';
  if (!r) return { juste: false, message: 'Tu n’as rien écrit.', forme: principal };
  const enAnglais = langue === 'anglais';
  const prep = (t) => {
    let x = t;
    if (enAnglais) {
      if (type === 'verbe') x = x.replace(/^to /, '');
      if (type === 'nom') x = separerArticle(x, 'anglais').nom;
    }
    return x;
  };
  const rr = prep(r);
  const rSansArt = AVEC_ARTICLE.includes(langue) ? separerArticle(r, langue) : { article: '', nom: r };
  let presque = null; // { message, forme }
  for (const forme of liste) {
    const a = prep(normaliser(forme, langue));
    if (rr === a) {
      const remarque = langue === 'allemand' && type === 'nom' ? majusculeAllemande(reponse, forme) : null;
      return { juste: true, forme, ...(remarque ? { remarque } : {}) };
    }
    if (AVEC_ARTICLE.includes(langue)) {
      const sa = separerArticle(a, langue);
      // Réponse sans article alors que la forme attendue en a un.
      if (sa.article && !rSansArt.article && r === sa.nom) {
        if (!articleExige) return { juste: true, forme, remarque: `Avec l’article : « ${forme} ».` };
        presque = presque ?? { message: `Il manque l’article : « ${forme} ».`, forme };
        continue;
      }
      // Bon nom, mauvais article.
      if (sa.article && rSansArt.article && rSansArt.article !== sa.article && rSansArt.nom === sa.nom) {
        presque = presque ?? { message: `Attention à l’article (genre du nom) : « ${forme} ».`, forme };
        continue;
      }
      // ß écrit « ss » (accepté).
      if (langue === 'allemand' && r.includes('ss') && a.includes('ß') && r === a.replace(/ß/g, 'ss')) {
        return { juste: true, forme, remarque: `En Allemagne, on écrit « ß » : « ${forme} ».` };
      }
      if (langue === 'allemand' && sa.article && !rSansArt.article && r === sa.nom.replace(/ß/g, 'ss') && !articleExige) {
        return { juste: true, forme, remarque: `Avec l’article et le « ß » : « ${forme} ».` };
      }
    }
    // Accents oubliés ou faux.
    if (sansAccents(rr) === sansAccents(a) || (AVEC_ARTICLE.includes(langue) && !articleExige
      && separerArticle(a, langue).article && !rSansArt.article && sansAccents(r) === sansAccents(separerArticle(a, langue).nom))) {
      presque = presque ?? { message: `Attention aux accents : « ${forme} ».`, forme };
    }
  }
  if (presque) return { juste: false, ...presque };
  return { juste: false, message: `Réponse attendue : « ${principal} ».`, forme: principal };
}

/** En allemand, un nom commence par une majuscule : simple rappel (la réponse reste juste). */
function majusculeAllemande(reponse, forme) {
  const nomAttendu = String(forme).split(' ').pop();
  const nomDonne = String(reponse).trim().split(/\s+/).pop() ?? '';
  if (/^\p{Lu}/u.test(nomAttendu) && /^\p{Ll}/u.test(nomDonne)) return `En allemand, un nom prend une majuscule : « ${forme} ».`;
  return null;
}

/** Juge une réponse en français : articles facultatifs ; accents oubliés acceptés avec un rappel. */
export function comparerFrancais(reponse, attendus) {
  const r = normaliser(reponse);
  const liste = attendus.filter(Boolean);
  const principal = sansPrecision(liste[0] ?? '');
  if (!r) return { juste: false, message: 'Tu n’as rien écrit.', forme: principal };
  const sansArt = (t) => separerArticle(t, 'francais').nom.replace(/^(se |s')/, '');
  const rs = sansArt(r);
  let accents = null;
  for (const f of liste) {
    const a = normaliser(f);
    if (r === a || rs === sansArt(a)) return { juste: true, forme: sansPrecision(f) };
    if (sansAccents(rs) === sansAccents(sansArt(a))) accents = accents ?? sansPrecision(f);
  }
  if (accents) return { juste: true, forme: accents, remarque: `Attention aux accents : « ${accents} ».` };
  return { juste: false, message: `Réponse attendue : « ${principal} ».`, forme: principal };
}

/** Juge un mot à trouver dans une phrase à trous (mot exact, accents exigés sauf en anglais). */
export function comparerTrou(reponse, question) {
  return comparerLangue(reponse, question.attendus, question.langue, { articleExige: false, type: 'trou' });
}

// ─── Homonymes : mots qui se traduisent pareil ───────────────────────────────

/** Toutes les traductions françaises acceptées pour un mot de la langue (homonymes du lot compris). */
export function reponsesFrancaises(mot, lot, langue) {
  const cles = new Set(formes(mot).map((f) => normaliser(f, langue)));
  const out = [...formesFr(mot)];
  for (const m of lot ?? []) {
    if (m.id === mot.id) continue;
    if (formes(m).some((f) => cles.has(normaliser(f, langue)))) for (const f of formesFr(m)) if (!out.includes(f)) out.push(f);
  }
  return out;
}

/** Toutes les formes acceptées dans la langue pour un mot français (homonymes du lot compris). */
export function reponsesLangue(mot, lot) {
  const cles = new Set(formesFr(mot).map((f) => normaliser(f)));
  const out = [...formes(mot)];
  for (const m of lot ?? []) {
    if (m.id === mot.id) continue;
    if (formesFr(m).some((f) => cles.has(normaliser(f)))) for (const f of formes(m)) if (!out.includes(f)) out.push(f);
  }
  return out;
}

/** Deux mots ne peuvent pas servir de choix ensemble dans un QCM s'ils partagent une traduction. */
export function seRecoupent(a, b, langue) {
  const fa = new Set(formesFr(a).map((f) => normaliser(f)));
  if (formesFr(b).some((f) => fa.has(normaliser(f)))) return true;
  const la = new Set(formes(a).map((f) => normaliser(f, langue)));
  return formes(b).some((f) => la.has(normaliser(f, langue)));
}

// ─── Questions ───────────────────────────────────────────────────────────────

/** Article exigé dans « traduis en … » : nom (hors anglais) aux niveaux Intermédiaire et Expert. */
export function articleExige(mot, langue, difficulte) {
  return AVEC_ARTICLE.includes(langue) && mot.type === 'nom' && !!mot.genre && difficulte !== 'debutant';
}

const POIDS = {
  debutant: { qcm: 5, 'langue-vers-fr': 2.5, 'fr-vers-langue': 1.5, trous: 1 },
  intermediaire: { qcm: 3, 'langue-vers-fr': 2.5, 'fr-vers-langue': 3, trous: 1.5 },
  expert: { qcm: 1.5, 'langue-vers-fr': 2, 'fr-vers-langue': 4.5, trous: 2 },
};

/** Tire le type de question (une phrase à trous seulement si le mot a un exemple). */
export function tirerType(mot, difficulte, alea = Math.random) {
  const p = { ...(POIDS[difficulte] ?? POIDS.debutant) };
  if (!analyserExemple(mot.exemple)) delete p.trous;
  const total = Object.values(p).reduce((s, x) => s + x, 0);
  let x = alea() * total;
  for (const [k, v] of Object.entries(p)) { x -= v; if (x < 0) return k; }
  return 'qcm';
}

function melanger(liste, alea) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i -= 1) {
    const j = Math.floor(alea() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Trois intrus pour un QCM : même type de mot si possible, aucune traduction en commun. */
export function choisirIntrus(mot, lot, langue, alea = Math.random, n = 3) {
  const candidats = (lot ?? []).filter((m) => m.id !== mot.id && !seRecoupent(mot, m, langue));
  const memeType = melanger(candidats.filter((m) => m.type === mot.type), alea);
  const autres = melanger(candidats.filter((m) => m.type !== mot.type), alea);
  const choisis = [];
  for (const m of [...memeType, ...autres]) {
    if (choisis.length >= n) break;
    if (choisis.some((c) => seRecoupent(c, m, langue))) continue;
    choisis.push(m);
  }
  return choisis;
}

/**
 * Crée une question pour un mot.
 * { id, motId, type, langue, consigne, enonce, choix?, bonne?, attendus, francais?, articleExige, aide?, phrase? }
 *  - qcm : `sens` 'langue' (mot dans la langue → choix en français) ou 'fr' (l'inverse) ; `bonne` = indice ;
 *  - langue-vers-fr : réponse en français ; fr-vers-langue : réponse dans la langue ;
 *  - trous : phrase avec « ____ », aide = traduction française du mot.
 */
export function creerQuestion(mot, { langue, difficulte = 'debutant', lot = [], type = null, alea = Math.random }) {
  let ty = type ?? tirerType(mot, difficulte, alea);
  const nom = NOMS_LANGUE[langue];
  const base = { id: `${mot.id}:${ty}`, motId: mot.id, langue, difficulte, mot };
  if (ty === 'trous') {
    const ex = analyserExemple(mot.exemple);
    if (!ex) ty = 'fr-vers-langue';
    else {
      const trou = ex.trou;
      const nTrou = normaliser(trou, langue);
      const egal = formes(mot).some((f) => {
        const n = normaliser(f, langue);
        return n === nTrou || separerArticle(n, langue).nom === nTrou || (langue === 'anglais' && n.replace(/^to /, '') === nTrou);
      });
      // Une variante d'un autre genre ou nombre (autre article) ferait accepter une phrase fausse
      // (« eine Schnupfen », « la viso ») : dans une phrase à trous, seules les variantes au même article comptent.
      const articleDe = (f) => (AVEC_ARTICLE.includes(langue) ? separerArticle(normaliser(f, langue), langue).article : '');
      const articlePrincipal = articleDe(mot.mot);
      const attendus = egal
        ? [trou, ...formes(mot).filter((f) => articleDe(f) === articlePrincipal)
          .map((f) => (langue === 'anglais' ? f.replace(/^to /, '') : f)).filter((f) => normaliser(f, langue) !== nTrou)
          .map((f) => (AVEC_ARTICLE.includes(langue) ? separerArticle(f, langue).nom : f))]
        : [trou];
      return {
        ...base, id: `${mot.id}:trous`, type: 'trous',
        consigne: 'Complète la phrase avec le mot qui manque.',
        enonce: ex.aTrous, phrase: ex.texte, aide: sansPrecision(mot.fr),
        attendus: [...new Set(attendus.map((x) => x.trim()))].filter(Boolean),
        articleExige: false,
      };
    }
  }
  if (ty === 'qcm') {
    const intrus = choisirIntrus(mot, lot, langue, alea);
    if (intrus.length < 3) ty = 'langue-vers-fr';
    else {
      const sens = alea() < 0.5 ? 'langue' : 'fr';
      const tous = melanger([mot, ...intrus], alea);
      const choix = tous.map((m) => (sens === 'langue' ? sansPrecision(m.fr) : m.mot));
      return {
        ...base, id: `${mot.id}:qcm`, type: 'qcm', sens,
        consigne: sens === 'langue' ? 'Que veut dire ce mot ?' : `Comment dit-on en ${nom} ?`,
        enonce: sens === 'langue' ? mot.mot : mot.fr,
        choix, bonne: tous.indexOf(mot), articleExige: false,
        attendus: sens === 'langue' ? [mot.fr] : [mot.mot],
      };
    }
  }
  if (ty === 'langue-vers-fr') {
    return {
      ...base, id: `${mot.id}:langue-vers-fr`, type: 'langue-vers-fr',
      consigne: 'Traduis en français.', enonce: mot.mot,
      attendus: reponsesFrancaises(mot, lot, langue), articleExige: false,
    };
  }
  const exige = articleExige(mot, langue, difficulte);
  return {
    ...base, id: `${mot.id}:fr-vers-langue`, type: 'fr-vers-langue',
    consigne: `Traduis en ${nom}${exige ? ' (avec l’article)' : ''}.`, enonce: mot.fr,
    attendus: reponsesLangue(mot, lot), articleExige: exige,
  };
}

/** Juge la réponse à une question : texte (saisie) ou indice (QCM). */
export function jugerQuestion(question, reponse) {
  if (question.type === 'qcm') {
    const juste = Number(reponse) === question.bonne;
    return { juste, forme: question.choix[question.bonne], ...(juste ? {} : { message: `Réponse attendue : « ${question.choix[question.bonne]} ».` }) };
  }
  if (question.type === 'langue-vers-fr') return comparerFrancais(reponse, question.attendus);
  if (question.type === 'trous') return comparerTrou(reponse, question);
  return comparerLangue(reponse, question.attendus, question.langue, { articleExige: question.articleExige, type: question.mot?.type });
}

/** Texte à lire à voix haute (dans la langue) pour une question : le mot, ou la phrase complète après réponse. */
export function texteALire(question, repondu = false) {
  if (question.type === 'trous') return repondu ? question.phrase : null;
  return question.mot?.mot ?? null;
}

// ─── Thèmes et séries ────────────────────────────────────────────────────────

/** Thèmes proposés à un élève de cette classe : ceux de sa classe et des classes d'avant. */
export function themesDuNiveau(themes, niveau) {
  const r = rangNiveau(niveau);
  return (themes ?? []).filter((t) => rangNiveau(t.classe) <= r);
}

function ajouterJours(jour, n) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function etatVide() {
  return { mots: {}, series: 0, reponses: 0, justes: 0, historique: [], maj: 0 };
}

/** Fiche d'un mot : { b (boîte), p (prochaine révision), e (essais), j (justes), m (maj en ms) }. */
export const ficheMot = (etat, id) => (etat?.mots && typeof etat.mots === 'object' ? etat.mots[id] : undefined);
export const estMaitrise = (f) => !!f && (Number(f.b) || 0) >= MAITRISE;
export const estDu = (f, jour) => !!f && !!f.p && f.p <= jour;

/** Note une réponse : boîte +1 si juste (révision espacée), retour à la boîte 0 sinon. */
export function noter(etat, { motId, juste, jour, maintenant = Date.now() }) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  const f = ficheMot(e, motId) ?? { b: 0, e: 0, j: 0 };
  const b = juste ? Math.min((Number(f.b) || 0) + 1, INTERVALLES.length) : 0;
  const p = ajouterJours(jour, juste ? INTERVALLES[Math.max(0, b - 1)] : 1);
  return {
    ...e,
    mots: { ...(e.mots ?? {}), [motId]: { b, p, e: (Number(f.e) || 0) + 1, j: (Number(f.j) || 0) + (juste ? 1 : 0), m: maintenant } },
    reponses: (Number(e.reponses) || 0) + 1,
    justes: (Number(e.justes) || 0) + (juste ? 1 : 0),
    maj: maintenant,
  };
}

/** XP d'une série : 2, 3 ou 4 par bonne réponse selon le niveau, +5 si la série est sans faute. */
export function xpSerie(justes, total, difficulte = 'debutant') {
  if (!total) return 0;
  return (XP_PAR_REPONSE[difficulte] ?? 2) * justes + (justes === total ? 5 : 0);
}

/** Fin d'une série : compteur et historique (30 séries au plus). */
export function terminerSerie(etat, { langue, theme = null, difficulte, justes, total, points, maintenant = Date.now() }) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  const date = new Date(maintenant).toISOString();
  const ligne = { id: `${maintenant}-${langue}-${theme ?? 'melange'}`, date, langue, theme, difficulte, justes, total, points };
  return {
    ...e,
    series: (Number(e.series) || 0) + 1,
    historique: trierHistorique([ligne, ...(Array.isArray(e.historique) ? e.historique : [])]),
    maj: maintenant,
  };
}

function trierHistorique(l) {
  const vus = new Map();
  for (const h of l) {
    if (!h || typeof h !== 'object' || !h.id) continue;
    const id = String(h.id);
    const t = vus.get(id);
    if (!t || cle(h) > cle(t)) vus.set(id, h);
  }
  return [...vus.values()]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (String(a.id) < String(b.id) ? -1 : 1))
    .slice(0, MAX_HISTORIQUE);
}

/** Langue et niveau choisis par l'élève (anglais et débutant par défaut). */
export const langueDe = (etat) => (LANGUES.includes(etat?.langue) ? etat.langue : 'anglais');
export const difficulteDe = (etat) => (DIFFICULTES.includes(etat?.difficulte) ? etat.difficulte : 'debutant');
export function choisirLangue(etat, langue, maintenant = Date.now()) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  if (!LANGUES.includes(langue)) return e;
  return { ...e, langue, langueMaj: maintenant, maj: Math.max(Number(e.maj) || 0, maintenant) };
}
export function choisirDifficulte(etat, difficulte, maintenant = Date.now()) {
  const e = etat && typeof etat === 'object' ? etat : etatVide();
  if (!DIFFICULTES.includes(difficulte)) return e;
  return { ...e, difficulte, difficulteMaj: maintenant, maj: Math.max(Number(e.maj) || 0, maintenant) };
}

/** Mots d'un thème au niveau choisi. */
export const motsDuNiveau = (mots, difficulte) => (mots ?? []).filter((m) => m.niveau === difficulte);

/**
 * Thèmes à charger pour une série mélangée (au plus `max`) : d'abord ceux qui ont des mots à revoir,
 * puis des thèmes de la classe ou d'avant pas encore maîtrisés, au hasard.
 */
export function themesACharger({ etat, themes, niveau, jour, difficulte, alea = Math.random, max = 3 }) {
  const dispo = themesDuNiveau(themes, niveau).filter((t) => (t.compte?.[difficulte] ?? 1) > 0);
  const st = (t) => statutTheme(etat, t, difficulte, jour);
  const aRevoir = melanger(dispo.filter((t) => st(t).aRevoir > 0), alea);
  const enCours = melanger(dispo.filter((t) => !aRevoir.includes(t) && st(t).maitrises < st(t).total), alea);
  const reste = melanger(dispo.filter((t) => !aRevoir.includes(t) && !enCours.includes(t)), alea);
  return [...aRevoir, ...enCours, ...reste].slice(0, max).map((t) => t.id);
}

/** Bilan d'un thème au niveau choisi (à partir des ids de ses mots, donnés par l'index). */
export function statutTheme(etat, theme, difficulte, jour) {
  const ids = theme?.ids?.[difficulte] ?? [];
  let maitrises = 0;
  let aRevoir = 0;
  let vus = 0;
  for (const id of ids) {
    const f = ficheMot(etat, id);
    if (!f) continue;
    vus++;
    if (estMaitrise(f)) maitrises++;
    if (estDu(f, jour)) aRevoir++;
  }
  return { total: ids.length, vus, maitrises, aRevoir };
}

/**
 * Choisit les mots d'une série : jusqu'à 4 mots à revoir (les plus en retard), puis des mots jamais vus,
 * puis des mots pas encore maîtrisés, puis le reste ; ordre final mélangé.
 */
export function choisirMots({ etat, mots, jour, n = TAILLE_SERIE, alea = Math.random }) {
  const fiche = (m) => ficheMot(etat, m.id);
  const dus = (mots ?? []).filter((m) => estDu(fiche(m), jour)).sort((a, b) => String(fiche(a).p).localeCompare(String(fiche(b).p)));
  const choisis = dus.slice(0, Math.min(4, n));
  const pris = new Set(choisis.map((m) => m.id));
  const groupes = [
    (mots ?? []).filter((m) => !fiche(m)),
    (mots ?? []).filter((m) => fiche(m) && !estMaitrise(fiche(m)) && !estDu(fiche(m), jour)),
    (mots ?? []).filter((m) => fiche(m) && estMaitrise(fiche(m)) && !estDu(fiche(m), jour)),
    dus.slice(4),
  ];
  for (const g of groupes) {
    for (const m of melanger(g, alea)) {
      if (choisis.length >= n) break;
      if (pris.has(m.id)) continue;
      choisis.push(m);
      pris.add(m.id);
    }
  }
  return melanger(choisis, alea);
}

/** Résumé pour la carte d'accueil : { aRevoir, maitrises } (sans charger les mots). */
export function resumeAccueil(etat, jour) {
  let aRevoir = 0;
  let maitrises = 0;
  for (const f of Object.values(etat?.mots ?? {})) {
    if (!f || typeof f !== 'object') continue;
    if (estMaitrise(f)) maitrises++;
    if (estDu(f, jour)) aRevoir++;
  }
  return { aRevoir, maitrises };
}

// ─── Synchronisation ─────────────────────────────────────────────────────────

const cle = (x) => JSON.stringify(x ?? null);

/**
 * Fusion de deux appareils (commutative et associative) : par mot, la fiche la plus récente (`m`, puis un
 * choix fixe) ; compteurs au maximum ; langue et niveau les plus récents ; historique réuni (30 plus récents).
 */
export function fusionnerVocabulaire(a, b) {
  const ea = a && typeof a === 'object' && !Array.isArray(a) ? a : null;
  const eb = b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  if (!ea) return eb ?? undefined;
  if (!eb) return ea;
  const n = (x) => Number(x) || 0;
  const mots = {};
  for (const src of [ea.mots, eb.mots]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [id, f] of Object.entries(src)) {
      const t = mots[id];
      if (!t || n(f?.m) > n(t?.m) || (n(f?.m) === n(t?.m) && cle(f) > cle(t))) mots[id] = f;
    }
  }
  const choix = (champ, majChamp, valides) => [ea, eb]
    .filter((e) => valides.includes(e[champ]))
    .sort((x, y) => n(y[majChamp]) - n(x[majChamp]) || (x[champ] < y[champ] ? -1 : x[champ] > y[champ] ? 1 : 0))[0];
  const l = choix('langue', 'langueMaj', LANGUES);
  const d = choix('difficulte', 'difficulteMaj', DIFFICULTES);
  return {
    ...(l ? { langue: l.langue, langueMaj: n(l.langueMaj) } : {}),
    ...(d ? { difficulte: d.difficulte, difficulteMaj: n(d.difficulteMaj) } : {}),
    mots,
    historique: trierHistorique([...(Array.isArray(ea.historique) ? ea.historique : []), ...(Array.isArray(eb.historique) ? eb.historique : [])]),
    series: Math.max(n(ea.series), n(eb.series)),
    reponses: Math.max(n(ea.reponses), n(eb.reponses)),
    justes: Math.max(n(ea.justes), n(eb.justes)),
    maj: Math.max(n(ea.maj), n(eb.maj)),
  };
}

// ─── Vérification des données ────────────────────────────────────────────────

const GENRES = ['m', 'f', 'n', 'mpl', 'fpl', 'pl'];
const TYPES = ['nom', 'verbe', 'mot', 'expression'];
const GENRE_ARTICLE = {
  espagnol: { el: ['m', 'f'], la: ['f'], los: ['mpl'], las: ['fpl'] },
  italien: { il: ['m'], lo: ['m'], la: ['f'], i: ['mpl'], gli: ['mpl'], le: ['fpl'], "l'": ['m', 'f'] },
  allemand: { der: ['m'], die: ['f', 'pl'], das: ['n'] },
};
/** Orthographes américaines interdites comme forme principale (elles vont dans `accepte`). */
const AMERICAIN = /\b(color|colors|favorite|gray|center|theater|neighbor|neighborhood|organize|realize|traveling|apologize|catalog|defense|license|jewelry|pajamas|mom|math|pants|cell phone|apartment|sidewalk|subway|soccer|vacation|truck|candy|cookie|elevator|gas station|airplane|parking lot|movie|zipper|faucet|closet)\b/i;

/** Problèmes d'un fichier de thème (liste de textes ; vide = correct). */
export function verifierTheme(data, { langue = null, theme = null } = {}) {
  const pb = [];
  if (!data || typeof data !== 'object') return ['fichier illisible'];
  if (!LANGUES.includes(data.langue)) pb.push(`langue inconnue : ${data.langue}`);
  if (langue && data.langue !== langue) pb.push(`langue ${data.langue} au lieu de ${langue}`);
  if (theme && data.theme !== theme) pb.push(`thème ${data.theme} au lieu de ${theme}`);
  if (!data.titre || typeof data.titre !== 'string') pb.push('titre manquant');
  if (!NIVEAUX.includes(data.classe)) pb.push(`classe inconnue : ${data.classe}`);
  if (!Array.isArray(data.mots) || !data.mots.length) return [...pb, 'aucun mot'];
  const ids = new Set();
  const frs = new Map();
  const motsVus = new Map();
  const L = data.langue;
  const code = { anglais: 'en', espagnol: 'es', allemand: 'de', italien: 'it' }[L];
  for (const m of data.mots) {
    const ou = m?.id ?? '?';
    const dire = (x) => pb.push(`${ou} : ${x}`);
    if (!m || typeof m !== 'object') { pb.push('entrée illisible'); continue; }
    if (!new RegExp(`^${code}-${data.theme}-\\d{3}$`).test(String(m.id))) dire('identifiant mal formé');
    if (ids.has(m.id)) dire('identifiant en double');
    ids.add(m.id);
    if (!DIFFICULTES.includes(m.niveau)) dire(`niveau inconnu : ${m.niveau}`);
    if (!TYPES.includes(m.type)) dire(`type inconnu : ${m.type}`);
    for (const [champ, v] of [['fr', m.fr], ['mot', m.mot]]) {
      if (typeof v !== 'string' || !v.trim()) dire(`${champ} vide`);
      else if (v !== v.trim() || /\s{2}/.test(v)) dire(`${champ} : espaces en trop`);
    }
    for (const champ of ['accepte', 'frAccepte']) {
      if (m[champ] === undefined) continue;
      if (!Array.isArray(m[champ]) || !m[champ].length) { dire(`${champ} doit être une liste non vide`); continue; }
      for (const v of m[champ]) if (typeof v !== 'string' || !v.trim() || v !== v.trim()) dire(`${champ} : variante vide ou mal espacée`);
      const tous = champ === 'accepte' ? formes(m) : formesFr(m);
      const n = tous.map((x) => normaliser(x, champ === 'accepte' ? L : null));
      if (new Set(n).size !== n.length) dire(`${champ} : variante en double`);
    }
    if (typeof m.mot !== 'string' || typeof m.fr !== 'string') continue;
    if (/[*#|]/.test(m.mot) || formes(m).some((f) => /[*#|]/.test(f))) dire('caractère interdit dans le mot');
    // Genre et article.
    if (L === 'anglais') {
      if (m.genre !== undefined) dire('pas de genre en anglais');
      if (AMERICAIN.test(m.mot)) dire(`orthographe américaine en forme principale : « ${m.mot} » (mettre la forme britannique, l'américaine dans accepte)`);
      if (m.type === 'verbe' && !/^(to |can\b|must\b)/.test(m.mot)) dire('verbe anglais sans « to »');
    } else if (m.type === 'nom') {
      if (!GENRES.includes(m.genre)) dire('genre manquant ou inconnu');
      const { article } = separerArticle(normaliser(m.mot, L), L);
      const ok = GENRE_ARTICLE[L]?.[article];
      if (!ok) dire(`nom sans article : « ${m.mot} »`);
      else if (!ok.includes(m.genre)) dire(`genre ${m.genre} incohérent avec l'article « ${article} »`);
      if (L === 'espagnol' && article === 'el' && m.genre === 'f' && !/^(h?[aá])/i.test(separerArticle(normaliser(m.mot, L), L).nom)) dire('« el » + féminin seulement devant un a- tonique');
      if (L === 'allemand' && !m.mot.split(' ').slice(1).some((w) => /^[\p{N}-]*\p{Lu}/u.test(w))) dire('nom allemand sans majuscule');
    } else if (m.genre !== undefined) dire('genre donné pour un mot qui n’est pas un nom');
    // Exemple.
    if (m.exemple !== undefined) {
      const ex = analyserExemple(m.exemple);
      if (!ex) dire('exemple sans mot entre astérisques');
      else {
        if ((m.exemple.match(/\*/g) ?? []).length !== 2) dire('exemple : un seul mot entre astérisques');
        if (!ex.trou.trim() || ex.trou !== ex.trou.trim()) dire('exemple : trou vide ou mal espacé');
        if (!/[.!?]$/.test(m.exemple.trim())) dire('exemple sans ponctuation finale');
      }
    }
    // Doublons dans le thème.
    const f = normaliser(m.fr);
    if (frs.has(f) && m.fr === frs.get(f)) dire(`même français que ${frs.get(`${f}#id`)}`);
    frs.set(f, m.fr);
    frs.set(`${f}#id`, m.id);
    const k = normaliser(m.mot, L);
    if (motsVus.has(k)) dire(`même mot que ${motsVus.get(k)}`);
    motsVus.set(k, m.id);
    // La bonne réponse doit être acceptée par le correcteur.
    if (!comparerLangue(m.mot, formes(m), L, { articleExige: true, type: m.type }).juste) dire('forme principale refusée par le correcteur');
    for (const v of m.accepte ?? []) if (!comparerLangue(v, formes(m), L, { articleExige: true, type: m.type }).juste) dire(`variante refusée par le correcteur : ${v}`);
    if (!comparerFrancais(sansPrecision(m.fr), formesFr(m)).juste) dire('français refusé par le correcteur');
  }
  return pb;
}
