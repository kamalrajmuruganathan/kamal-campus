/**
 * Grand balayage (long : lancé à la demande, pas à chaque push) :
 *
 *   E2E_BALAYAGE=1 npx playwright test e2e/balayage
 *   E2E_BALAYAGE=1 E2E_FILTRE=troisieme/maths npx playwright test e2e/balayage   (une partie seulement)
 *
 * Pour CHAQUE chapitre, le robot ouvre la fiche, le QCM (toutes les questions, réponse « A », explication),
 * les cartes et les exercices ; il tape la bonne réponse des exercices corrigés par l'appli et vérifie
 * qu'elle est acceptée. Relevé : erreurs JavaScript / console, formules KaTeX en erreur, LaTeX non rendu,
 * « undefined », « NaN », « [object Object] », contenus qui ne se chargent pas.
 * Rapport : e2e-resultats/balayage/<parcours>.json (un fichier par groupe de chapitres).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, APPLI } from '../outils.js';
import { comparerExercice, typeExercice } from '../../lib/autocorrection/index.js';
import { recopies } from '../../lib/autocorrection/outils-tests.js';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(ICI, '../..');
const DONNEES = path.join(APP, 'public/donnees');
const RAPPORTS = path.join(APP, 'e2e-resultats/balayage');

/** Chapitres lus dans l'index généré (id, niveau, parcours, dossier, titre). */
function lireChapitres() {
  const src = fs.readFileSync(path.join(APP, 'src/contenu-index.js'), 'utf8');
  const debut = src.indexOf('export const CHAPITRES = [');
  const bloc = src.slice(debut);
  const re = /\n  \{\n    id: "([^"]+)",\n    dossier: "([^"]+)",\n    niveau: "([^"]+)",\n    parcours: "([^"]+)",\n    titre: "((?:[^"\\]|\\.)*)",\n    matiere: "([^"]+)",/g;
  const liste = [];
  for (const m of bloc.matchAll(re)) liste.push({ id: m[1], dossier: m[2], niveau: m[3], parcours: m[4], titre: JSON.parse(`"${m[5]}"`), matiere: m[6] });
  return liste;
}

function lireJson(fichier) {
  try { return JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { return null; }
}

const ACTIF = !!process.env.E2E_BALAYAGE;
const FILTRES = (process.env.E2E_FILTRE ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const CHAPITRES = ACTIF ? lireChapitres() : [];
const GROUPES = new Map();
for (const c of CHAPITRES) {
  const cle = `${c.niveau}/${c.parcours}`;
  if (FILTRES.length && !FILTRES.some((f) => cle.startsWith(f) || c.id === f)) continue;
  if (!GROUPES.has(cle)) GROUPES.set(cle, []);
  GROUPES.get(cle).push(c);
}

/** Mots qui ne doivent jamais apparaître à l'écran. */
const MOTS_INTERDITS = /\bundefined\b|\bNaN\b|\[object Object\]/; // pas « null » : c’est « zéro » en allemand
/** Commandes LaTeX visibles en clair = formule non rendue. */
const LATEX_BRUT = /\\(frac|dfrac|times|sqrt|text|mathrm|cdot|left|right|vec|overrightarrow|approx|leqslant|geqslant|leq|geq|Delta|alpha|lambda|pi|infty|in|mathbb|begin|end)\b/;

/** Inspecte toutes les iframes (VisionneuseFiche) : formules en erreur, LaTeX brut, mots interdits. */
async function inspecterCadres(page, lieu, problemes) {
  for (const f of page.frames()) {
    if (f === page.mainFrame()) continue;
    let r;
    try {
      r = await f.evaluate(() => {
        const corps = document.body;
        if (!corps) return null;
        const erreurs = [...document.querySelectorAll('.katex-error')].map((e) => e.getAttribute('title') || e.textContent).slice(0, 3);
        const copie = corps.cloneNode(true);
        copie.querySelectorAll('.katex, script, style, svg').forEach((n) => n.remove());
        // Bloc de code : du code (NSI, SNT) peut contenir « None », « null »…
        copie.querySelectorAll('pre, code').forEach((n) => n.remove());
        return { erreurs, texte: copie.innerText || '' };
      });
    } catch { continue; } // cadre détaché entre-temps
    if (!r) continue;
    for (const e of r.erreurs) problemes.push({ lieu, type: 'katex', detail: e });
    const m1 = r.texte.match(MOTS_INTERDITS);
    if (m1) problemes.push({ lieu, type: 'texte', detail: extrait(r.texte, m1.index) });
    const m2 = r.texte.match(LATEX_BRUT);
    if (m2) problemes.push({ lieu, type: 'latex-brut', detail: extrait(r.texte, m2.index) });
    const dollars = (r.texte.match(/\$/g) || []).length;
    if (dollars >= 2 && /\$[^$\n]{1,80}\$/.test(r.texte)) {
      const i = r.texte.search(/\$[^$\n]{1,80}\$/);
      problemes.push({ lieu, type: 'latex-brut', detail: extrait(r.texte, i) });
    }
  }
}

/** Texte de l'écran principal (hors iframes) : mots interdits. */
async function inspecterEcran(page, lieu, problemes) {
  const t = await page.evaluate(() => document.body.innerText);
  const m = t.match(MOTS_INTERDITS);
  if (m) problemes.push({ lieu, type: 'texte-ecran', detail: extrait(t, m.index) });
}

const extrait = (t, i) => t.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ').trim();

/** Ouvre un écran directement (pile : Accueil → écran), sans repasser par les menus. */
async function ouvrir(page, nom, params) {
  await page.evaluate(
    ({ nom, params }) => window.__kcNav.reset({ index: 1, routes: [{ name: 'Accueil' }, { name: nom, params }] }),
    { nom, params },
  );
}

/** Attend que les iframes visibles aient fini leur rendu (contenu présent). */
async function attendreCadres(page, min = 1, delai = 20_000) {
  const fin = Date.now() + delai;
  for (;;) {
    const prets = await Promise.all(
      page.frames().filter((f) => f !== page.mainFrame()).map((f) =>
        f.evaluate(() => !!document.body && document.body.innerText.trim().length > 0).catch(() => false),
      ),
    );
    if (prets.filter(Boolean).length >= min) return true;
    if (Date.now() > fin) return false;
    await page.waitForTimeout(150);
  }
}

/** Première forme « tapée » jugée juste par la logique d'autocorrection, ou null. */
function saisieEleve(ex, matiere) {
  if (typeExercice(ex, matiere) !== 'auto') return null;
  const a = ex.attendu || {};
  const formes = [...(a.accepte || []), ...(a.exacte || []), ...(a.ensemble ? [a.ensemble.join(', ')] : []), ...recopies(ex.reponse)];
  for (const f of formes) {
    try { if (comparerExercice(f, ex, matiere) === true) return f; } catch {}
  }
  return null;
}

const vis = (loc) => loc.filter({ visible: true }).first();

for (const [cle, chapitres] of GROUPES) {
  test(`balayage ${cle} (${chapitres.length} chapitres)`, async ({ page, erreurs }) => {
    test.setTimeout(60_000 + chapitres.length * 90_000);
    await page.addInitScript(() => { window.__KC_E2E__ = true; });
    await page.goto(APPLI);
    await expect(page.getByText('Choisis ton niveau', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
    await page.waitForFunction(() => !!window.__kcNav?.isReady?.());

    const problemes = [];
    const noter = (lieu, type, detail) => problemes.push({ lieu, type, detail });

    for (const c of chapitres) {
      const base = path.join(DONNEES, c.niveau, c.parcours, c.dossier);
      const lieuC = (ecran) => `${c.id} · ${ecran}`;
      const avant = erreurs.length;

      // 1. Fiche
      await ouvrir(page, 'Chapitre', { id: c.id, titre: c.titre });
      if (!(await attendreCadres(page))) noter(lieuC('fiche'), 'chargement', 'la fiche ne s’affiche pas');
      await inspecterCadres(page, lieuC('fiche'), problemes);
      await inspecterEcran(page, lieuC('fiche'), problemes);

      // 2. QCM : toutes les questions, réponse « A », explication affichée.
      const qcm = lireJson(path.join(base, 'qcm.json'));
      if (qcm?.questions?.length) {
        await ouvrir(page, 'Qcm', { id: c.id, titre: c.titre });
        const entete = vis(page.getByText(/^Question 1 \/ \d+$/));
        try {
          await entete.waitFor({ timeout: 15_000 });
          const total = Number((await entete.innerText()).split('/')[1]);
          if (total !== 20) noter(lieuC('qcm'), 'qcm', `${total} questions au lieu de 20`);
          for (let i = 1; i <= total; i++) {
            await vis(page.getByText(`Question ${i} / ${total}`, { exact: true })).waitFor({ timeout: 10_000 });
            await attendreCadres(page, 1, 8000);
            await vis(page.getByRole('button').filter({ hasText: /^A$/ })).click();
            await vis(page.getByText(/^(Correct|Réponse : [A-F])$/)).waitFor({ timeout: 10_000 });
            await attendreCadres(page, 2, 8000);
            await inspecterCadres(page, lieuC(`qcm q${i}`), problemes);
            await vis(page.getByText(i < total ? 'Question suivante' : 'Voir mon résultat', { exact: true })).click();
          }
          await vis(page.getByText(/% de bonnes réponses$/)).waitFor({ timeout: 10_000 });
          await inspecterEcran(page, lieuC('qcm résultat'), problemes);
        } catch (e) {
          noter(lieuC('qcm'), 'qcm', `blocage : ${String(e.message).split('\n')[0]}`);
        }
      }

      // 3. Cartes
      const cartes = lireJson(path.join(base, 'flashcards.json'));
      if (cartes) {
        await ouvrir(page, 'Flashcards', { id: c.id, titre: c.titre });
        if (!(await attendreCadres(page, 1, 15_000))) noter(lieuC('cartes'), 'chargement', 'les cartes ne s’affichent pas');
        await inspecterCadres(page, lieuC('cartes'), problemes);
        await inspecterEcran(page, lieuC('cartes'), problemes);
      }

      // 4. Exercices : 50 énoncés ; les exercices à saisie reçoivent leur bonne réponse.
      const exo = lireJson(path.join(base, 'exercice.json'));
      if (exo?.exercices?.length) {
        await ouvrir(page, 'Exercices', { id: c.id, titre: c.titre });
        const n = exo.exercices.length;
        if (!(await attendreCadres(page, n, 30_000))) noter(lieuC('exercices'), 'chargement', 'tous les énoncés ne s’affichent pas');
        await inspecterCadres(page, lieuC('exercices'), problemes);
        await inspecterEcran(page, lieuC('exercices'), problemes);
        for (let i = 0; i < n; i++) {
          const ex = exo.exercices[i];
          const champ = page.getByLabel(`Réponse à l'exercice ${i + 1}`, { exact: true }).filter({ visible: true });
          if (!(await champ.count())) continue;
          // Ce qu'un élève taperait : une forme acceptée par la logique (déjà testée à part) ;
          // ici on vérifie que l'écran, lui aussi, l'accepte.
          const saisie = saisieEleve(ex, c.matiere);
          if (saisie == null) continue;
          await champ.first().fill(String(saisie));
          await champ.first().locator('xpath=following::*[normalize-space(text())="Vérifier"][1]').click();
          const verdict = champ.first().locator(
            'xpath=following::*[starts-with(normalize-space(text()),"✅") or starts-with(normalize-space(text()),"❌") or starts-with(normalize-space(text()),"🟠")][1]',
          );
          try {
            await verdict.waitFor({ timeout: 5000 });
            const v = await verdict.innerText();
            if (!v.startsWith('✅')) noter(lieuC(`exo ${ex.id}`), 'autocorrection', `bonne réponse refusée : « ${saisie} » → ${v}`);
          } catch {
            noter(lieuC(`exo ${ex.id}`), 'autocorrection', `pas de verdict pour « ${saisie} »`);
          }
        }
        await inspecterCadres(page, lieuC('exercices corrigés'), problemes);
      }

      for (const e of erreurs.slice(avant)) noter(lieuC('console'), 'js', e);
    }

    erreurs.length = 0; // déjà rangées dans le rapport, chapitre par chapitre
    // Un seul exemplaire de chaque problème (le même cadre peut être relu plusieurs fois).
    const vus = new Set();
    const uniques = problemes.filter((p) => { const k = `${p.lieu.split(' · ')[0]}|${p.type}|${p.detail}`; if (vus.has(k)) return false; vus.add(k); return true; });
    fs.mkdirSync(RAPPORTS, { recursive: true });
    fs.writeFileSync(path.join(RAPPORTS, `${cle.replace('/', '__')}.json`), JSON.stringify(uniques, null, 1));
    expect(uniques, `problèmes relevés dans ${cle}`).toEqual([]);
  });
}

test.skip(!ACTIF, 'Grand balayage : lancer avec E2E_BALAYAGE=1');
