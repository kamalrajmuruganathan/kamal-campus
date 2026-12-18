#!/usr/bin/env node
/**
 * Vitrine : une page « Réviser la 3e gratuitement » par classe, + sitemap.xml et robots.txt.
 *
 *   node outils/generer-vitrine-classes.mjs <dossier-du-site>
 *
 * Lancé par .github/workflows/pages.yml (dossier « site », après `npm run preparer`)
 * et par app/e2e/construire-site.mjs (tests d'écran). Les pages ne sont PAS dans git :
 * elles sont recalculées à chaque publication à partir du contenu réel :
 *   - contenu/<niveau>/<parcours>/<chapitre>/fiche.md (titre, nombres de questions, cartes, exercices) ;
 *   - contenu/<niveau>/<parcours>/ordre.json (ordre de l'année) ;
 *   - app/src/contenu-index.js (libellés des classes et des matières, écrits par generer-index.mjs) ;
 *   - dictees/, sujets/, orthographe/regles.json (fonctions de l'appli propres à chaque classe).
 *
 * Interdits (CLAUDE.md § 25) : ne jamais promettre d'agrément de l'Éducation nationale,
 * de contenus « validés par des professeurs » ni d'appli dans les magasins d'applications.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { reglesDuNiveau } from '../app/lib/orthographe/index.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
export const URL_SITE = 'https://kamalrajmuruganathan.github.io/kamal-campus/';
const CONTACT = 'kamalcampus.contact@gmail.com';

/**
 * Les classes, dans l'ordre de la scolarité. `html` : nom avec exposant ; `avec` : « Réviser … » ;
 * `en` : « … en 3e ». Les noms de fichier restent courts (ce sont aussi les adresses des pages).
 */
export const CLASSES = [
  { niveau: 'cp', fichier: 'reviser-cp.html', texte: 'CP', html: 'CP', avec: 'le CP', en: 'au CP', groupe: 'Primaire', cycle: 'Primaire · cycle 2' },
  { niveau: 'ce1', fichier: 'reviser-ce1.html', texte: 'CE1', html: 'CE1', avec: 'le CE1', en: 'au CE1', groupe: 'Primaire', cycle: 'Primaire · cycle 2' },
  { niveau: 'ce2', fichier: 'reviser-ce2.html', texte: 'CE2', html: 'CE2', avec: 'le CE2', en: 'au CE2', groupe: 'Primaire', cycle: 'Primaire · cycle 2' },
  { niveau: 'cm1', fichier: 'reviser-cm1.html', texte: 'CM1', html: 'CM1', avec: 'le CM1', en: 'au CM1', groupe: 'Primaire', cycle: 'Primaire · cycle 3' },
  { niveau: 'cm2', fichier: 'reviser-cm2.html', texte: 'CM2', html: 'CM2', avec: 'le CM2', en: 'au CM2', groupe: 'Primaire', cycle: 'Primaire · cycle 3' },
  { niveau: 'sixieme', fichier: 'reviser-6e.html', texte: '6e', html: '6<sup>e</sup>', avec: 'la 6e', en: 'en 6e', groupe: 'Collège', cycle: 'Collège · cycle 3' },
  { niveau: 'cinquieme', fichier: 'reviser-5e.html', texte: '5e', html: '5<sup>e</sup>', avec: 'la 5e', en: 'en 5e', groupe: 'Collège', cycle: 'Collège · cycle 4' },
  { niveau: 'quatrieme', fichier: 'reviser-4e.html', texte: '4e', html: '4<sup>e</sup>', avec: 'la 4e', en: 'en 4e', groupe: 'Collège', cycle: 'Collège · cycle 4' },
  { niveau: 'troisieme', fichier: 'reviser-3e.html', texte: '3e', html: '3<sup>e</sup>', avec: 'la 3e', en: 'en 3e', groupe: 'Collège', cycle: 'Collège · cycle 4 · brevet', examen: 'brevet' },
  { niveau: 'seconde', fichier: 'reviser-seconde.html', texte: 'Seconde', html: 'Seconde', avec: 'la Seconde', en: 'en Seconde', groupe: 'Lycée', cycle: 'Lycée · Seconde générale et technologique' },
  { niveau: 'premiere', fichier: 'reviser-premiere.html', texte: 'Première générale', html: 'Première générale', avec: 'la Première générale', en: 'en Première générale', groupe: 'Lycée', cycle: 'Lycée · voie générale', examen: 'bac' },
  { niveau: 'terminale', fichier: 'reviser-terminale.html', texte: 'Terminale générale', html: 'Terminale générale', avec: 'la Terminale générale', en: 'en Terminale générale', groupe: 'Lycée', cycle: 'Lycée · voie générale · bac', examen: 'bac' },
  { niveau: 'premiere-techno', fichier: 'reviser-premiere-techno.html', texte: 'Première technologique', html: 'Première technologique', avec: 'la Première technologique', en: 'en Première technologique', groupe: 'Lycée', cycle: 'Lycée · voie technologique', examen: 'bac' },
  { niveau: 'terminale-techno', fichier: 'reviser-terminale-techno.html', texte: 'Terminale technologique', html: 'Terminale technologique', avec: 'la Terminale technologique', en: 'en Terminale technologique', groupe: 'Lycée', cycle: 'Lycée · voie technologique · bac', examen: 'bac' },
];

/** Ordre des matières sur une page de classe (les autres suivent, par ordre alphabétique). */
const ORDRE_MATIERES = [
  'francais', 'maths', 'maths-specialite', 'maths-enseignement-scientifique', 'maths-complementaires', 'maths-expertes',
  'physique-chimie', 'pc-maths-sti2d-stl', 'pc-sante-st2s', 'spcl-stl', 'svt', 'sciences', 'enseignement-scientifique',
  'techno', 'snt', 'nsi', 'si', 'hist-geo', 'hggsp', 'ses', 'philosophie',
  'anglais', 'espagnol', 'allemand', 'italien', 'langues-anciennes', 'arts', 'grand-oral',
];

// ─────────────────────────────── lecture des données ───────────────────────────────

/** Libellés écrits par app/scripts/generer-index.mjs dans app/src/contenu-index.js (JSON.stringify). */
function lireLibelles() {
  const src = readFileSync(join(RACINE, 'app', 'src', 'contenu-index.js'), 'utf8');
  const bloc = (nom) => {
    const m = new RegExp(`export const ${nom} = (\\{[\\s\\S]*?\\n\\});`).exec(src);
    if (!m) throw new Error(`${nom} introuvable dans app/src/contenu-index.js (lancer « cd app && npm run preparer »)`);
    return JSON.parse(m[1]);
  };
  return { niveaux: bloc('LIBELLES_NIVEAU'), parcours: bloc('LIBELLES_PARCOURS') };
}

const dossiers = (chemin) => {
  try {
    return readdirSync(chemin).filter((n) => !n.startsWith('.') && statSync(join(chemin, n)).isDirectory()).sort();
  } catch {
    return [];
  }
};

const lireJson = (chemin, defaut) => {
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch {
    return defaut;
  }
};

/** Titre d'une fiche (en-tête YAML), sans guillemets ni formule. */
function titreFiche(chemin) {
  const texte = readFileSync(chemin, 'utf8');
  const m = /^---\r?\n[\s\S]*?^titre:\s*(.+)$/m.exec(texte);
  if (!m) return null;
  return m[1].trim().replace(/^["'](.*)["']$/, '$1').replace(/\$/g, '').trim();
}

/** Matières et chapitres d'une classe, dans l'ordre de l'année. */
export function chapitresDeClasse(niveau, libellesParcours) {
  const base = join(RACINE, 'contenu', niveau);
  const rangMatiere = (p) => {
    const i = ORDRE_MATIERES.indexOf(p);
    return i < 0 ? ORDRE_MATIERES.length : i;
  };
  const matieres = [];
  for (const parcours of dossiers(base).sort((a, b) => rangMatiere(a) - rangMatiere(b) || a.localeCompare(b))) {
    const ordre = lireJson(join(base, parcours, 'ordre.json'), []);
    const rang = (d) => {
      const i = ordre.indexOf(d);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    const chapitres = [];
    for (const dossier of dossiers(join(base, parcours)).sort((a, b) => rang(a) - rang(b) || a.localeCompare(b))) {
      const d = join(base, parcours, dossier);
      if (!existsSync(join(d, 'fiche.md'))) continue;
      chapitres.push({
        dossier,
        titre: titreFiche(join(d, 'fiche.md')) ?? dossier,
        nbQuestions: lireJson(join(d, 'qcm.json'), { questions: [] }).questions.length,
        nbCartes: lireJson(join(d, 'flashcards.json'), { cartes: [] }).cartes.length,
        nbExercices: lireJson(join(d, 'exercice.json'), { exercices: [] }).exercices.length,
      });
    }
    if (chapitres.length) matieres.push({ parcours, libelle: libellesParcours[parcours] ?? parcours, chapitres });
  }
  return matieres;
}

/** Dictées de la classe : français (dictees/<niveau>.json) et langues (champ niveau de chaque dictée). */
function dicteesDe(niveau) {
  let francais = 0;
  let langues = 0;
  for (const f of existsSync(join(RACINE, 'dictees')) ? readdirSync(join(RACINE, 'dictees')) : []) {
    if (!f.endsWith('.json')) continue;
    const d = lireJson(join(RACINE, 'dictees', f), { dictees: [] });
    const n = (d.dictees ?? []).filter((x) => x.niveau === niveau).length;
    if (d.groupe === niveau) francais += n;
    else langues += n;
  }
  return { francais, langues };
}

/** Sujets d'entraînement de la classe (en-tête « niveau: » de sujets/*.md). */
function sujetsDe(niveau) {
  const dir = join(RACINE, 'sujets');
  if (!existsSync(dir)) return 0;
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => new RegExp(`^niveau:\\s*${niveau}\\s*$`, 'm').test(readFileSync(join(dir, f), 'utf8').slice(0, 800)))
    .length;
}

/** Règles de la chasse aux fautes proposées à cette classe (celles de la classe et des classes d'avant). */
function reglesOrthographe(niveau) {
  const r = lireJson(join(RACINE, 'orthographe', 'regles.json'), []);
  const regles = Array.isArray(r) ? r : (r.regles ?? []);
  return reglesDuNiveau(regles, niveau).length;
}

/** Toutes les données d'une classe, prêtes pour la page. */
export function donneesClasse(classe, libelles = lireLibelles()) {
  const matieres = chapitresDeClasse(classe.niveau, libelles.parcours);
  const chapitres = matieres.flatMap((m) => m.chapitres);
  const somme = (k) => chapitres.reduce((s, c) => s + c[k], 0);
  const uniques = (k) => [...new Set(chapitres.map((c) => c[k]))];
  return {
    ...classe,
    libelle: libelles.niveaux[classe.niveau] ?? classe.texte,
    matieres,
    nbChapitres: chapitres.length,
    nbQuestions: somme('nbQuestions'),
    nbCartes: somme('nbCartes'),
    nbExercices: somme('nbExercices'),
    // Valeur commune à tous les chapitres (sinon null : on n'annonce pas de nombre fixe).
    parChapitre: {
      questions: uniques('nbQuestions').length === 1 ? chapitres[0]?.nbQuestions : null,
      cartes: uniques('nbCartes').length === 1 ? chapitres[0]?.nbCartes : null,
      exercices: uniques('nbExercices').length === 1 ? chapitres[0]?.nbExercices : null,
    },
    dictees: dicteesDe(classe.niveau),
    sujets: sujetsDe(classe.niveau),
    regles: reglesOrthographe(classe.niveau),
  };
}

// ─────────────────────────────────── rendu HTML ────────────────────────────────────

const echapper = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 1234 → « 1 234 » (espace insécable fine, comme dans l'appli). */
export const nombre = (n) => n.toLocaleString('fr-FR').replace(/[  \s]/g, ' ');

const pluriel = (n, un, plusieurs) => `${nombre(n)} ${n > 1 ? plusieurs : un}`;

/** « A, B et C » */
const liste = (mots) => (mots.length <= 1 ? mots.join('') : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`);

/** Nom de matière en minuscules dans une phrase (« les maths » plutôt que « Mathématiques »). */
const MATIERE_DANS_PHRASE = {
  francais: 'français', maths: 'maths', 'maths-specialite': 'spécialité maths', 'physique-chimie': 'physique-chimie',
  svt: 'SVT', sciences: 'sciences', 'hist-geo': 'histoire-géo', anglais: 'anglais', espagnol: 'espagnol',
  allemand: 'allemand', italien: 'italien', techno: 'technologie', ses: 'SES', philosophie: 'philosophie',
  'pc-maths-sti2d-stl': 'physique-chimie STI2D/STL', 'pc-sante-st2s': 'physique-chimie ST2S', 'spcl-stl': 'SPCL',
  snt: 'SNT', nsi: 'NSI', 'enseignement-scientifique': 'enseignement scientifique',
};

/** « du CP », « de 3e » (avec exposant si html). */
const deClasse = (d, html = true) => (d.avec.startsWith('le ') ? 'du ' : 'de ') + (html ? d.html : d.texte);
/** « le CP », « la 3<sup>e</sup> ». */
const avecHtml = (d) => d.avec.replace(d.texte, d.html);
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function titrePage(d) {
  return `Réviser ${d.avec} gratuitement : cours, QCM et exercices corrigés | Kamal Campus`;
}

export function descriptionPage(d) {
  // Trois matières représentatives (celles que l'on cherche le plus), puis les autres.
  const vedettes = ['francais', 'philosophie', 'maths', 'maths-specialite', 'physique-chimie', 'pc-maths-sti2d-stl', 'pc-sante-st2s', 'svt', 'sciences', 'hist-geo'];
  const rangV = (p) => (vedettes.includes(p) ? vedettes.indexOf(p) : vedettes.length);
  const choix = [...d.matieres].sort((a, b) => rangV(a.parcours) - rangV(b.parcours)).slice(0, 3);
  const principales = choix.map((m) => MATIERE_DANS_PHRASE[m.parcours] ?? m.libelle.toLowerCase());
  const suite = d.matieres.length > 3 ? '…' : '';
  const ex = d.parChapitre.exercices ? `${d.parChapitre.exercices} exercices corrigés` : 'des exercices corrigés';
  return `Révise ${d.avec} avec Kamal Campus : ${pluriel(d.nbChapitres, 'chapitre', 'chapitres')} (${liste(principales)}${suite}), `
    + `chacun avec sa fiche de cours, un QCM et ${ex}. Gratuit et sans publicité.`;
}

/** Fonctions de l'appli utiles à cette classe (seulement ce qui existe vraiment pour elle). */
export function fonctionsDe(d) {
  const f = [];
  const q = d.parChapitre;
  f.push({
    icone: '📖', titre: 'Le cours, chapitre par chapitre',
    texte: `Pour chaque chapitre : une fiche de cours claire${q.questions ? `, un QCM de ${q.questions} questions` : ', un QCM'}`
      + `${q.cartes ? `, ${q.cartes} cartes de révision` : ', des cartes de révision'}`
      + ` et ${q.exercices ? `${q.exercices} exercices` : 'des exercices'} avec leur corrigé détaillé.`,
  });
  f.push({
    icone: '✅', titre: 'Exercices vérifiés tout de suite',
    texte: 'Pour la plupart des exercices, tu tapes ta réponse et l’appli te dit aussitôt si elle est juste. Le corrigé reste toujours disponible.',
  });
  f.push({
    icone: '📒', titre: 'Carnet d’erreurs',
    texte: 'Les questions et les exercices ratés reviennent après 1, 3 puis 7 jours, jusqu’à ce que tu les maîtrises.',
  });
  f.push({
    icone: '🗓️', titre: 'Je révise mon contrôle',
    texte: 'Tu choisis tes chapitres et la date du contrôle : l’appli te prépare un programme jour par jour.',
  });
  f.push({
    icone: '🧭', titre: 'Test de positionnement',
    texte: `Une quinzaine de questions sur toute l’année ${deClasse(d)} pour savoir par quels chapitres commencer.`,
  });
  f.push({
    icone: '🎓', titre: 'Examen sur mesure',
    texte: `QCM et exercices sur les chapitres de ton choix, notés sur 20, avec la liste des chapitres à revoir${d.examen === 'brevet' ? ' : idéal pour préparer le brevet' : d.examen === 'bac' ? ' : idéal pour préparer le bac' : ''}.`,
  });
  if (d.sujets > 0) {
    f.push({
      icone: '📝', titre: d.examen === 'brevet' ? 'Sujets type brevet' : d.examen === 'bac' ? 'Sujets d’entraînement' : 'Sujets d’évaluation',
      texte: `${pluriel(d.sujets, 'sujet', 'sujets')} à faire en temps limité, chrono en main, puis à corriger question par question.`,
    });
  }
  if (d.dictees.francais > 0 || d.dictees.langues > 0) {
    const parts = [];
    if (d.dictees.francais) parts.push(`${pluriel(d.dictees.francais, 'dictée', 'dictées')} de français`);
    if (d.dictees.langues) parts.push(`${pluriel(d.dictees.langues, 'dictée', 'dictées')} en langues vivantes`);
    f.push({ icone: '✍️', titre: 'Dictées', texte: `${liste(parts)} : tu écoutes, tu écris, l’appli corrige et note sur 10.` });
  }
  if (d.regles > 0) {
    f.push({
      icone: '🔎', titre: 'Chasse aux fautes',
      texte: `Trouve la faute dans la phrase : ${pluriel(d.regles, 'règle', 'règles')} d’orthographe à maîtriser, en trois niveaux de difficulté.`,
    });
  }
  const langues = d.matieres.some((m) => ['anglais', 'espagnol', 'allemand', 'italien'].includes(m.parcours));
  if (['cp', 'ce1'].includes(d.niveau) || langues) f.push({
    icone: '🔊', titre: 'Écouter le cours',
    texte: ['cp', 'ce1'].includes(d.niveau)
      ? 'Le bouton « Écouter » lit la fiche et les questions à voix haute : pratique pour les lecteurs débutants.'
      : 'En langues vivantes, le bouton « Écouter » lit la fiche et les questions dans la langue étudiée.',
  });
  f.push({
    icone: '📥', titre: 'Réviser sans internet',
    texte: 'Télécharge les chapitres de ta classe en un bouton : les fiches et les exercices restent lisibles sans réseau.',
  });
  f.push({
    icone: '👥', titre: 'Défis entre amis',
    texte: 'Défie un ami sur un chapitre : vous répondez aux mêmes questions et vous comparez vos scores.',
  });
  return f;
}

function jsonLd(d, url) {
  const graphe = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Course',
        '@id': `${url}#cours`,
        name: `Réviser ${d.avec}`,
        description: descriptionPage(d),
        url,
        inLanguage: 'fr',
        educationalLevel: d.libelle,
        isAccessibleForFree: true,
        teaches: d.matieres.map((m) => m.libelle),
        numberOfLessons: d.nbChapitres,
        provider: { '@type': 'Organization', name: 'Kamal Campus', url: URL_SITE, email: CONTACT },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Kamal Campus', item: URL_SITE },
          { '@type': 'ListItem', position: 2, name: `Réviser ${d.avec}`, item: url },
        ],
      },
    ],
  };
  // « </ » interdit dans un <script> : on l'échappe.
  return JSON.stringify(graphe, null, 2).replace(/<\//g, '<\\/');
}

const STYLE = `
  :root {
    --paper: #f6f4ec; --paper-card: #fffdf8; --ink: #16243a; --ink-soft: #4a5a70; --line: #dcd8c9;
    --grid: rgba(31,111,235,.055); --blue: #1d67db; --blue-deep: #0b3f9e; --blue-tint: #e7f0ff;
    --craie: #ff6b45; --good: #157f56; --radius: 18px;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper: #0d1725; --paper-card: #14243a; --ink: #eaf1fb; --ink-soft: #9fb2cc; --line: #22344e;
      --grid: rgba(84,150,255,.07); --blue: #4f95ff; --blue-deep: #9cc2ff; --blue-tint: #14294a; --craie: #ff7d5c; --good: #3fce97;
    }
  }
  :root[data-theme="dark"] {
    --paper: #0d1725; --paper-card: #14243a; --ink: #eaf1fb; --ink-soft: #9fb2cc; --line: #22344e;
    --grid: rgba(84,150,255,.07); --blue: #4f95ff; --blue-deep: #9cc2ff; --blue-tint: #14294a; --craie: #ff7d5c; --good: #3fce97;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: "Figtree", system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink);
    background-color: var(--paper);
    background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px);
    background-size: 26px 26px; line-height: 1.6; -webkit-font-smoothing: antialiased; overflow-x: hidden;
  }
  .wrap { max-width: 1080px; margin: 0 auto; padding-inline: 18px; }
  h1, h2, h3 { font-family: "Fraunces", Georgia, serif; text-wrap: balance; line-height: 1.1; margin: 0; }
  p { margin: 0; }
  a { color: inherit; }
  :focus-visible { outline: 3px solid var(--craie); outline-offset: 2px; border-radius: 6px; }
  .eyebrow { font-size: .74rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--blue-deep); font-family: "Space Mono", monospace; }
  header.bar { position: sticky; top: 0; z-index: 40; backdrop-filter: blur(10px); background: color-mix(in srgb, var(--paper) 85%, transparent); border-bottom: 1px solid var(--line); }
  .bar-in { display: flex; align-items: center; gap: 12px; padding-block: 10px; }
  .brand { white-space: nowrap; display: flex; align-items: center; gap: 10px; font-family: "Fraunces", serif; font-weight: 900; font-size: 1.12rem; text-decoration: none; }
  .logo { width: 36px; height: 36px; border-radius: 11px; flex: none; background: linear-gradient(145deg, #1d67db, #0b3f9e); display: grid; place-items: center; color: #fff; font-weight: 900; }
  .bar-nav { margin-left: auto; display: flex; gap: 18px; align-items: center; }
  .bar-nav a.navlink { text-decoration: none; font-weight: 600; font-size: .93rem; color: var(--ink-soft); display: inline-block; padding-block: 11px; }
  .bar-nav a.navlink:hover { color: var(--blue); }
  @media (max-width: 720px) { .bar-nav a.navlink { display: none; } }
  @media (max-width: 400px) { .brand { font-size: 1rem; } .bar-nav { gap: 10px; } }
  .btn { display: inline-flex; align-items: center; gap: 8px; justify-content: center; font-weight: 700; font-size: .97rem; padding: 12px 20px; border-radius: 12px; text-decoration: none; border: 1.5px solid transparent; min-height: 44px; }
  .btn-primary { background: #1d67db; color: #fff; box-shadow: 0 10px 24px -12px #1d67db; }
  .btn-ghost { color: var(--ink); border-color: var(--line); background: transparent; }
  .btn-ghost:hover { border-color: var(--blue); color: var(--blue); }
  .btn-sm { padding: 9px 14px; font-size: .9rem; }
  .fil { font-size: .86rem; color: var(--ink-soft); padding-top: 18px; }
  .fil a { color: var(--ink-soft); }
  .hero { padding-block: 26px 30px; }
  .hero h1 { font-size: clamp(2.1rem, 6.5vw, 3.6rem); font-weight: 900; letter-spacing: -.02em; margin-top: 10px; }
  .hero h1 sup { font-size: .5em; }
  .lede { font-size: 1.12rem; color: var(--ink-soft); margin-top: 16px; max-width: 60ch; }
  .cta { display: flex; gap: 12px; margin-top: 24px; flex-wrap: wrap; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
  .chip { font-size: .84rem; font-weight: 600; padding: 6px 12px; border-radius: 999px; background: var(--paper-card); border: 1px solid var(--line); color: var(--ink-soft); }
  .chip b { color: var(--good); }
  section { padding-block: 30px; }
  h2 { font-size: clamp(1.6rem, 4.2vw, 2.3rem); font-weight: 900; letter-spacing: -.01em; }
  .sous { color: var(--ink-soft); margin-top: 10px; max-width: 62ch; }
  .band { background: #16243a; color: #f6f4ec; border-radius: 20px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 26px 18px; }
  @media (max-width: 680px) { .band { grid-template-columns: repeat(2, 1fr); gap: 20px 4px; } }
  .stat { text-align: center; }
  .stat .n { font-family: "Fraunces", serif; font-weight: 900; font-size: clamp(1.8rem, 5vw, 2.6rem); color: #fff; line-height: 1; font-variant-numeric: tabular-nums; }
  .stat .l { font-size: .82rem; color: #b9c6db; margin-top: 6px; }
  .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 22px; }
  @media (max-width: 860px) { .grille { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 560px) { .grille { grid-template-columns: 1fr; } }
  .carte { background: var(--paper-card); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; }
  .carte .ic { font-size: 1.3rem; }
  .carte h3 { font-size: 1.15rem; font-weight: 600; margin-top: 6px; }
  .carte p { color: var(--ink-soft); margin-top: 6px; font-size: .95rem; }
  .matieres { display: grid; gap: 10px; margin-top: 22px; }
  details.mat { background: var(--paper-card); border: 1px solid var(--line); border-radius: 14px; padding: 0 16px; }
  details.mat summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 0; font-weight: 700; font-size: 1.05rem; min-height: 44px; }
  details.mat summary::-webkit-details-marker { display: none; }
  details.mat summary > span:first-child { flex: 1; }
  details.mat summary .nb { font-weight: 600; font-size: .85rem; color: var(--ink-soft); white-space: nowrap; }
  details.mat summary::after { content: "+"; font-family: "Space Mono", monospace; font-size: 1.3rem; color: var(--blue); flex: none; }
  details.mat[open] summary::after { content: "−"; }
  details.mat ol { margin: 0 0 16px; padding-left: 1.6em; columns: 2 300px; column-gap: 32px; }
  details.mat li { padding: 3px 0; break-inside: avoid; overflow-wrap: anywhere; }
  .note { margin-top: 18px; padding: 14px 16px; border-left: 4px solid var(--craie); background: var(--paper-card); border-radius: 10px; color: var(--ink-soft); font-size: .93rem; }
  .classes { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
  .classes a { text-decoration: none; font-weight: 600; font-size: .9rem; padding: 10px 14px; border-radius: 999px; background: var(--blue-tint); color: var(--blue-deep); }
  .classes a[aria-current="page"] { background: #1d67db; color: #fff; }
  .classes .groupe { width: 100%; font-size: .78rem; font-weight: 700; color: var(--ink-soft); text-transform: uppercase; letter-spacing: .1em; margin-top: 8px; }
  .final { text-align: center; background: linear-gradient(150deg, #1f6feb, #0b3f9e); border-radius: 24px; padding: 40px 20px; color: #fff; }
  .final h2 { color: #fff; }
  .final p { color: #dbe8ff; margin: 12px auto 0; max-width: 46ch; }
  .final .cta { justify-content: center; }
  .final .btn-primary { background: #fff; color: #0b3f9e; }
  .final .btn-ghost { color: #fff; border-color: rgba(255,255,255,.55); }
  footer { padding-block: 30px 40px; border-top: 1px solid var(--line); margin-top: 40px; }
  .foot { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: center; }
  .foot-links { display: flex; gap: 4px 18px; flex-wrap: wrap; }
  .foot-links a { color: var(--ink-soft); text-decoration: none; font-size: .9rem; font-weight: 600; display: inline-block; padding-block: 11px; }
  .muted { color: var(--ink-soft); font-size: .87rem; }
  .theme-toggle { width: 40px; height: 40px; border-radius: 11px; border: 1.5px solid var(--line); background: var(--paper-card); color: var(--ink); cursor: pointer; flex: none; font-size: 1.05rem; }
  @media print { header.bar, .theme-toggle, .final .cta { display: none; } details.mat { break-inside: avoid; } }
`;

/** Liens vers toutes les classes (maillage interne). */
function navClasses(courante) {
  let html = '';
  let groupe = null;
  for (const c of CLASSES) {
    if (c.groupe !== groupe) {
      groupe = c.groupe;
      html += `<span class="groupe">${groupe}</span>`;
    }
    const actuelle = c.niveau === courante;
    html += `<a href="./${c.fichier}"${actuelle ? ' aria-current="page"' : ''}>${c.html}</a>`;
  }
  return html;
}

export function pageClasse(d) {
  const url = URL_SITE + d.fichier;
  const titre = titrePage(d);
  const description = descriptionPage(d);
  const image = `${URL_SITE}app/icone-512.png`;
  const fonctions = fonctionsDe(d);
  const premiereMatiere = d.matieres[0]?.parcours;
  const blocsMatieres = d.matieres.map((m) => `
        <details class="mat"${m.parcours === premiereMatiere ? ' open' : ''}>
          <summary><span>${echapper(m.libelle)}</span><span class="nb">${pluriel(m.chapitres.length, 'chapitre', 'chapitres')}</span></summary>
          <ol>
${m.chapitres.map((c) => `            <li>${echapper(c.titre)}</li>`).join('\n')}
          </ol>
        </details>`).join('');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(titre)}</title>
<meta name="description" content="${echapper(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kamal Campus">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${echapper(`Réviser ${d.avec} gratuitement`)}">
<meta property="og:description" content="${echapper(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="512">
<meta property="og:image:height" content="512">
<meta property="og:image:alt" content="Logo de Kamal Campus">
<meta name="twitter:card" content="summary">
<link rel="icon" href="./app/icone-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,900&family=Figtree:wght@400;600;700&family=Space+Mono:wght@700&display=swap">
<script type="application/ld+json">
${jsonLd(d, url)}
</script>
<style>${STYLE}</style>
</head>
<body>
<header class="bar">
  <div class="wrap bar-in">
    <a class="brand" href="./"><span class="logo" aria-hidden="true">K</span> Kamal Campus</a>
    <nav class="bar-nav" aria-label="Menu principal">
      <a class="navlink" href="#chapitres">Chapitres</a>
      <a class="navlink" href="#classes">Autres classes</a>
      <a class="navlink" href="./parents-et-ecoles.html">Parents et écoles</a>
      <button class="theme-toggle" id="themeBtn" aria-label="Changer de thème" title="Changer de thème">◐</button>
      <a class="btn btn-primary btn-sm" href="./app/">Lancer l'appli</a>
    </nav>
  </div>
</header>

<main>
  <div class="wrap">
    <nav class="fil" aria-label="Fil d'Ariane"><a href="./">Kamal Campus</a> › Réviser ${avecHtml(d)}</nav>
  </div>

  <section class="hero">
    <div class="wrap">
      <span class="eyebrow">${echapper(d.cycle)}</span>
      <h1>Réviser ${avecHtml(d)} gratuitement</h1>
      <p class="lede">Cours, QCM, cartes de révision et exercices corrigés pour toute l'année ${deClasse(d)}, rangés dans l'ordre du programme : ${pluriel(d.nbChapitres, 'chapitre', 'chapitres')} dans ${pluriel(d.matieres.length, 'matière', 'matières')}. Sur téléphone, tablette ou ordinateur, sans rien installer.</p>
      <div class="cta">
        <a class="btn btn-primary" href="./app/"><span>▶ Réviser ${avecHtml(d)} dans l'appli</span></a>
        <a class="btn btn-ghost" href="#chapitres">Voir les chapitres</a>
      </div>
      <div class="chips">
        <span class="chip"><b>✓</b> Gratuit</span>
        <span class="chip"><b>✓</b> Sans publicité</span>
        <span class="chip"><b>✓</b> D'après les programmes officiels</span>
        <span class="chip"><b>✓</b> Révisable hors connexion</span>
      </div>
    </div>
  </section>

  <section style="padding-top:0">
    <div class="wrap">
      <div class="band" role="list" aria-label="${echapper(majuscule(d.avec))} en chiffres">
        <div class="stat" role="listitem"><div class="n">${nombre(d.nbChapitres)}</div><div class="l">chapitres de cours</div></div>
        <div class="stat" role="listitem"><div class="n">${nombre(d.matieres.length)}</div><div class="l">matières</div></div>
        <div class="stat" role="listitem"><div class="n">${nombre(d.nbQuestions)}</div><div class="l">questions de QCM</div></div>
        <div class="stat" role="listitem"><div class="n">${nombre(d.nbExercices)}</div><div class="l">exercices corrigés</div></div>
      </div>
    </div>
  </section>

  <section id="chapitres">
    <div class="wrap">
      <span class="eyebrow">Le programme</span>
      <h2>Tous les chapitres ${deClasse(d)}</h2>
      <p class="sous">Chaque matière suit l'ordre de l'année scolaire. Touche une matière pour voir ses chapitres.</p>
      <div class="matieres">${blocsMatieres}
      </div>
    </div>
  </section>

  <section id="fonctions">
    <div class="wrap">
      <span class="eyebrow">Dans l'appli</span>
      <h2>De quoi réviser toute l'année</h2>
      <div class="grille">
${fonctions.map((f) => `        <article class="carte"><div class="ic" aria-hidden="true">${f.icone}</div><h3>${f.titre}</h3><p>${f.texte}</p></article>`).join('\n')}
      </div>
      <p class="note">En toute transparence : les contenus ont été rédigés à partir des programmes officiels, relus et contrôlés automatiquement, mais ils n'ont pas encore été validés par des enseignants. Chaque fiche l'indique, et un bouton « Signaler une erreur » permet de nous prévenir. Kamal Campus est un projet indépendant, sans lien avec l'Éducation nationale.</p>
    </div>
  </section>

  <section id="commencer">
    <div class="wrap">
      <span class="eyebrow">Commencer</span>
      <h2>En trois étapes</h2>
      <div class="grille">
        <article class="carte"><div class="ic" aria-hidden="true">1️⃣</div><h3>Ouvrir l'appli</h3><p>Touche « Lancer l'appli » : elle s'ouvre dans le navigateur, sans rien installer.</p></article>
        <article class="carte"><div class="ic" aria-hidden="true">2️⃣</div><h3>Créer un compte gratuit</h3><p>Une adresse e-mail et un mot de passe suffisent. Avant 15 ans, avec l'accord d'un parent.</p></article>
        <article class="carte"><div class="ic" aria-hidden="true">3️⃣</div><h3>Choisir ${avecHtml(d)}</h3><p>Puis un chapitre : lis la fiche, fais le QCM et entraîne-toi avec les exercices.</p></article>
      </div>
    </div>
  </section>

  <section id="classes">
    <div class="wrap">
      <span class="eyebrow">Toutes les classes</span>
      <h2>Une autre classe ?</h2>
      <nav class="classes" aria-label="Réviser une autre classe">${navClasses(d.niveau)}</nav>
    </div>
  </section>

  <section>
    <div class="wrap">
      <div class="final">
        <h2>Prêt à réviser ?</h2>
        <p>Ouvre Kamal Campus dans ton navigateur et choisis ${avecHtml(d)} : c'est gratuit, sans publicité et sans achat.</p>
        <div class="cta">
          <a class="btn btn-primary" href="./app/">▶ Lancer l'appli</a>
          <a class="btn btn-ghost" href="./parents-et-ecoles.html">Parents et écoles</a>
        </div>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="wrap foot">
    <a class="brand" href="./" style="font-size:1rem"><span class="logo" aria-hidden="true" style="width:30px;height:30px">K</span> Kamal Campus</a>
    <nav class="foot-links" aria-label="Liens du pied de page">
      <a href="./">Accueil</a>
      <a href="./parents-et-ecoles.html">Parents et écoles</a>
      <a href="./politique-confidentialite.html">Confidentialité</a>
      <a href="./mentions-legales.html">Mentions légales</a>
      <a href="mailto:${CONTACT}">Nous écrire</a>
    </nav>
    <div class="muted">Kamal Campus · Révision du CP à la Terminale</div>
  </div>
</footer>

<script>
  (function () {
    var root = document.documentElement;
    var saved;
    try { saved = localStorage.getItem('kc-theme'); } catch (e) {}
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
    var btn = document.getElementById('themeBtn');
    btn.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = t === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('kc-theme', next); } catch (e) {}
    });
  })();
</script>
</body>
</html>
`;
}

/** Pages du sitemap (vitrine fixe + pages de classe). */
export function sitemap(date) {
  const pages = [
    { chemin: '', priorite: '1.0' },
    { chemin: 'parents-et-ecoles.html', priorite: '0.8' },
    ...CLASSES.map((c) => ({ chemin: c.fichier, priorite: '0.9' })),
    { chemin: 'app/', priorite: '0.7' },
    { chemin: 'politique-confidentialite.html', priorite: '0.3' },
    { chemin: 'mentions-legales.html', priorite: '0.3' },
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${URL_SITE}${p.chemin}</loc><lastmod>${date}</lastmod><priority>${p.priorite}</priority></url>`).join('\n')}
</urlset>
`;
}

export function robots() {
  return `# Kamal Campus : tout le site peut être exploré.
User-agent: *
Allow: /

Sitemap: ${URL_SITE}sitemap.xml
`;
}

/**
 * Date du plan du site : celle du dernier commit (et non le jour de la construction), pour que deux constructions du
 * même commit donnent le même sitemap.xml (le contrôle quotidien compare le site en ligne à une nouvelle construction).
 */
export function dateDuSite() {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  } catch { /* pas de git : date du jour */ }
  return new Date().toISOString().slice(0, 10);
}

export function generer(sortie, date = dateDuSite()) {
  mkdirSync(sortie, { recursive: true });
  const libelles = lireLibelles();
  const bilan = [];
  for (const c of CLASSES) {
    const d = donneesClasse(c, libelles);
    if (d.nbChapitres === 0) throw new Error(`Aucun chapitre pour ${c.niveau} : page non générée.`);
    writeFileSync(join(sortie, c.fichier), pageClasse(d));
    bilan.push(`${c.fichier} (${d.nbChapitres} chapitres)`);
  }
  writeFileSync(join(sortie, 'sitemap.xml'), sitemap(date));
  writeFileSync(join(sortie, 'robots.txt'), robots());
  return bilan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const sortie = process.argv[2];
  if (!sortie) {
    console.error('Usage : node outils/generer-vitrine-classes.mjs <dossier-du-site>');
    process.exit(1);
  }
  const bilan = generer(resolve(sortie));
  console.log(`Vitrine : ${bilan.length} pages de classe, sitemap.xml et robots.txt dans ${sortie}`);
  for (const b of bilan) console.log(`  ${b}`);
}
