/**
 * Captures d'écran pour l'App Store et Google Play (lancé à la demande, pas dans le CI) :
 *
 *   E2E_CAPTURES_STORES=1 CHROMIUM_CHEMIN=/opt/pw-browsers/chromium npx playwright test e2e/captures-stores --trace off
 *
 * Appli web en mode téléphone / tablette, Supabase simulé, horloge fixe (mercredi 4 novembre 2026).
 * Images JPEG (sans transparence, comme l'exigent les deux magasins) dans docs/captures-stores/<appareil>/,
 * plus l'image de présentation de Google Play (1024 × 500).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, visible, profilTest, APPLI } from './outils.js';
import { decouper, localiserFautes, fautesDe } from '../lib/orthographe/index.js';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SORTIE = path.resolve(ICI, '../../docs/captures-stores');
const ACTIF = !!process.env.E2E_CAPTURES_STORES;

/** Tailles demandées (pixels = fenêtre × densité). */
const APPAREILS = [
  // App Store : iPhone 6,9 pouces (1320 × 2868), obligatoire.
  { nom: 'iphone-6.9', viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 },
  // App Store : iPad 13 pouces (2048 × 2732), obligatoire car l'appli accepte l'iPad (supportsTablet).
  { nom: 'ipad-13', viewport: { width: 1024, height: 1366 }, deviceScaleFactor: 2 },
  // Google Play : téléphone 1080 × 1920 (format 9:16).
  { nom: 'android-telephone', viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 },
  // Google Play : tablette 10 pouces 1600 × 2560 (facultatif, mais l'appli est mieux mise en avant sur tablette).
  { nom: 'android-tablette', viewport: { width: 800, height: 1280 }, deviceScaleFactor: 2 },
];

/** Profil d'un élève de 3e qui utilise l'appli depuis quelques semaines (rien d'invraisemblable). */
const PROFIL = profilTest('troisieme', {
  xp: 1840,
  xpParMatiere: { mathematiques: 760, 'physique-chimie': 310, svt: 280, francais: 290, 'histoire-geo': 200 },
  qcmTermines: 46,
  reponsesJustes: 702,
  reponsesTotal: 920,
  sansFautes: 7,
  meilleureSerie: 14,
  objectifQuotidien: 50,
  jourCourant: '2026-11-04',
  xpDuJour: 35,
  serieJours: 9,
  meilleureSerieJours: 12,
  dernierJourValide: '2026-11-03',
  niveauParDefaut: 'troisieme',
});

const DONNEES = new URL('../e2e-site/kamal-campus/app/donnees/', import.meta.url);

/** Premier exercice de 3e « Puissances » dont la réponse est un simple nombre. */
function exerciceNumerique() {
  const { exercices } = JSON.parse(readFileSync(new URL('troisieme/maths/puissances/exercice.json', DONNEES), 'utf8'));
  for (let i = 0; i < exercices.length; i++) {
    const v = /^\$(-?\d+(?:\{,\}\d+)?)\$$/.exec(exercices[i].reponse)?.[1];
    if (v) return { numero: i + 1, valeur: v.replace('{,}', ',') };
  }
  return null;
}

function phrasesOrthographe() {
  const dossier = new URL('orthographe/', DONNEES);
  const m = new Map();
  for (const f of readdirSync(dossier)) {
    if (!/\.(debutant|intermediaire|expert)\.json$/.test(f)) continue;
    for (const p of JSON.parse(readFileSync(new URL(f, dossier), 'utf8'))) m.set(p.id, p);
  }
  return m;
}

async function aller(page, nom, params = {}) {
  await page.evaluate(({ nom, params }) => {
    window.__kcNav.reset({ index: 1, routes: [{ name: 'Accueil' }, { name: nom, params }] });
  }, { nom, params });
  await page.waitForTimeout(800);
}

for (const appareil of APPAREILS) {
  test.describe(`captures ${appareil.nom}`, () => {
    test.skip(!ACTIF, 'captures des magasins : E2E_CAPTURES_STORES=1');
    test.use({ viewport: appareil.viewport, deviceScaleFactor: appareil.deviceScaleFactor, profil: PROFIL });
    test.setTimeout(180_000);

    test(`écrans représentatifs (${appareil.nom})`, async ({ page }) => {
      const dossier = path.join(SORTIE, appareil.nom);
      fs.mkdirSync(dossier, { recursive: true });
      const capture = async (nom) => {
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(dossier, `${nom}.jpg`), type: 'jpeg', quality: 88 });
      };
      await page.addInitScript(() => { window.__KC_E2E__ = true; });
      // « Quitter la série ? » (useConfirmerSortie) : on accepte, pour passer à l'écran suivant.
      page.on('dialog', (d) => d.accept());
      await page.goto(APPLI);
      await expect(visible(page.getByText('Salut Léa', { exact: false })).first()).toBeVisible({ timeout: 30_000 });

      // 1. Accueil.
      await capture('01-accueil');

      // 2. Fiche de cours avec formules et schéma (4e, triangles rectangles et Pythagore).
      await aller(page, 'Chapitre', { id: '4e-math-triangles', titre: 'Triangles' });
      const fiche = page.frameLocator('iframe').first();
      await expect(fiche.locator('.katex').first()).toBeVisible({ timeout: 20_000 });
      await capture('02-fiche');

      // 3. QCM : une question corrigée, avec l'explication.
      await aller(page, 'Qcm', { id: '3e-svt-genetique-et-heredite', titre: 'Génétique et hérédité' });
      await expect(visible(page.getByText(/^Question 1 \/ \d+$/)).first()).toBeVisible({ timeout: 20_000 });
      await visible(page.getByRole('button').filter({ hasText: /^A$/ })).first().click();
      await expect(visible(page.getByText(/^(Correct|Réponse : [A-F])$/)).first()).toBeVisible();
      await capture('03-qcm');

      // 4. Exercice auto-corrigé : bonne réponse tapée, ✅.
      const exo = exerciceNumerique();
      await aller(page, 'Exercices', { id: '3e-math-puissances', titre: 'Puissances' });
      const champ = visible(page.getByLabel(`Réponse à l'exercice ${exo.numero}`, { exact: true }));
      await champ.scrollIntoViewIfNeeded();
      await champ.fill(exo.valeur);
      await champ.locator('xpath=following::*[normalize-space(text())="Vérifier"][1]').click();
      await expect(visible(page.getByText(/^✅ Bonne réponse !/)).first()).toBeVisible();
      await page.evaluate(() => window.scrollBy(0, 0));
      await capture('04-exercice');

      // 5. Chasse aux fautes : la faute trouvée, avec la règle.
      const phrases = phrasesOrthographe();
      await aller(page, 'Orthographe');
      await visible(page.getByTestId('difficulte-debutant')).first().click();
      await visible(page.getByTestId('commencer-serie')).first().click();
      const bloc = visible(page.locator('[data-testid^="phrase-"]')).first();
      await expect(bloc).toBeVisible({ timeout: 20_000 });
      const phrase = phrases.get((await bloc.getAttribute('data-testid')).slice('phrase-'.length));
      const zones = fautesDe(phrase).length ? localiserFautes(phrase, decouper(phrase.texte)) : [];
      if (zones.length) await bloc.getByRole('button').nth(zones[0].debut).click();
      else await visible(page.getByTestId('pas-de-faute')).first().click();
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
      await capture('05-chasse-aux-fautes');

      // 6. Dictées.
      await aller(page, 'Dictees');
      await expect(visible(page.getByText('3e', { exact: true })).first()).toBeVisible({ timeout: 20_000 });
      await capture('06-dictees');

      // 7. Examen sur mesure.
      await aller(page, 'ExamenSurMesure');
      await capture('07-examen-sur-mesure');

      // 8. Ma progression.
      await aller(page, 'Profil');
      await capture('08-progression');
    });
  });
}

test.describe('image de présentation Google Play', () => {
  test.skip(!ACTIF, 'captures des magasins : E2E_CAPTURES_STORES=1');
  test.use({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });

  test('1024 × 500', async ({ page }) => {
    const base64 = (f) => readFileSync(new URL(f, import.meta.url)).toString('base64');
    const icone = base64('../assets/icon.png');
    const police = (graisse) => `data:font/woff2;base64,${base64(`../public/polices/atkinson-hyperlegible-latin-${graisse}-normal.woff2`)}`;
    await page.setContent(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
      @font-face{font-family:A;src:url(${police(400)}) format('woff2');font-weight:400}
      @font-face{font-family:A;src:url(${police(700)}) format('woff2');font-weight:700}
      html,body{margin:0;width:1024px;height:500px;overflow:hidden}
      body{font-family:A,sans-serif;color:#fff;display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;
        background:linear-gradient(135deg,#1f6feb 0%,#4d57e0 50%,#7a3fd4 100%)}
      img{width:220px;height:220px;border-radius:48px;box-shadow:0 18px 50px rgba(0,0,0,.25)}
      h1{font-size:64px;margin:0 0 12px;font-weight:700;letter-spacing:-.5px}
      p{font-size:30px;margin:0 0 22px;line-height:1.25}
      .l{font-size:22px;opacity:.92;line-height:1.5}
    </style></head><body>
      <img src="data:image/png;base64,${icone}" alt="">
      <div><h1>Kamal Campus</h1><p>Réviser du CP à la Terminale</p>
      <div class="l">Fiches · QCM · Exercices corrigés<br>Dictées · Chasse aux fautes</div></div>
    </body></html>`);
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.join(SORTIE, 'google-play'), { recursive: true });
    await page.screenshot({ path: path.join(SORTIE, 'google-play', 'image-presentation-1024x500.jpg'), type: 'jpeg', quality: 92 });
  });
});
