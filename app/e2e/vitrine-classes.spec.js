/**
 * Pages « Réviser la 3e gratuitement » (une par classe, outils/generer-vitrine-classes.mjs),
 * sitemap.xml, robots.txt et affiche à imprimer : lisibles sur téléphone et sur ordinateur,
 * balises de référencement uniques, liens internes valides.
 */
import { test, expect, VITRINE, ADRESSE, ADRESSE_AFFICHEE } from './outils.js';
import { CLASSES, donneesClasse } from '../../outils/generer-vitrine-classes.mjs';

const BASE = VITRINE;
// Adresse écrite dans le site : GitHub Pages, ou celle du site Cloudflare (outils/adapter-adresse.mjs).
const URL_SITE = ADRESSE;
const CAPTURES = process.env.E2E_CAPTURES || '';
const ECRANS = [
  { nom: 'téléphone', viewport: { width: 390, height: 844 } },
  { nom: 'ordinateur', viewport: { width: 1280, height: 800 } },
];

/** Aucun défilement horizontal, aucun élément qui dépasse à droite. */
async function verifierLargeur(page) {
  const { largeur, visible } = await page.evaluate(() => ({
    largeur: document.documentElement.scrollWidth,
    visible: document.documentElement.clientWidth,
  }));
  expect(largeur, 'aucun défilement horizontal').toBeLessThanOrEqual(visible);
  const debordants = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.right > w + 1 && s.position !== 'fixed' && s.visibility !== 'hidden';
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
  });
  expect(debordants, 'éléments qui dépassent à droite').toEqual([]);
}

for (const { nom, viewport } of ECRANS) {
  test.describe(`sur ${nom}`, () => {
    test.use({ viewport });

    for (const c of CLASSES) {
      test(`page ${c.fichier} : contenu réel, référencement, largeur, liens`, async ({ page, request }) => {
        const d = donneesClasse(c);
        const reponse = await page.goto(BASE + c.fichier);
        expect(reponse.status()).toBe(200);
        await page.waitForLoadState('load');

        // Titre, description, canonique, Open Graph.
        await expect(page).toHaveTitle(`Réviser ${c.avec} gratuitement : cours, QCM et exercices corrigés | Kamal Campus`);
        const meta = (sel) => page.locator(sel).first().getAttribute('content');
        expect((await meta('meta[name="description"]')).length).toBeGreaterThan(80);
        expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(URL_SITE + c.fichier);
        expect(await meta('meta[property="og:url"]')).toBe(URL_SITE + c.fichier);
        expect(await meta('meta[property="og:title"]')).toBe(`Réviser ${c.avec} gratuitement`);

        // Données structurées : JSON valide, un cours gratuit, sans promesse d'agrément.
        const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
        const cours = ld['@graph'].find((x) => x['@type'] === 'Course');
        expect(cours.isAccessibleForFree).toBe(true);
        expect(cours.numberOfLessons).toBe(d.nbChapitres);
        expect(cours.provider.name).toBe('Kamal Campus');

        // H1 et chapitres : tous ceux de contenu/, dans l'ordre de l'année.
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).toContainText('gratuitement');
        await expect(page.locator('details.mat')).toHaveCount(d.matieres.length);
        await expect(page.locator('details.mat li')).toHaveCount(d.nbChapitres);
        const premiere = d.matieres[0];
        await expect(page.locator('details.mat').first().locator('li')).toHaveText(premiere.chapitres.map((x) => x.titre));

        // Interdits de la page « Parents et écoles » (CLAUDE.md § 25).
        const corps = await page.locator('body').innerText();
        expect(corps).not.toMatch(/agréé|agrément|validé par des (professeurs|enseignants)|App Store|Google Play|sur les stores/i);
        expect(corps).not.toMatch(/undefined|NaN|\[object Object\]/);

        await verifierLargeur(page);
        // Toutes les matières ouvertes : la liste de chapitres ne déborde pas non plus.
        await page.evaluate(() => document.querySelectorAll('details.mat').forEach((x) => { x.open = true; }));
        await verifierLargeur(page);
        if (CAPTURES && c.niveau === 'troisieme') {
          await page.screenshot({ path: `${CAPTURES}/vitrine-3e-${viewport.width}.png`, fullPage: true });
        }

        // Liens internes : tous répondent ; le bouton principal mène à l'appli.
        await expect(page.locator('a.btn-primary[href="./app/"]').first()).toBeVisible();
        const liens = await page.evaluate(() =>
          [...document.querySelectorAll('a[href]')]
            .map((a) => a.href)
            .filter((h) => h.startsWith(location.origin))
            .map((h) => h.split('#')[0]),
        );
        for (const lien of [...new Set(liens)]) {
          const r = await request.get(lien);
          expect(r.status(), `lien ${lien}`).toBe(200);
        }
      });
    }

    test('accueil : section « Réviser par classe » avec un lien vers chaque classe', async ({ page }) => {
      await page.goto(BASE);
      await page.waitForLoadState('load');
      for (const c of CLASSES) await expect(page.locator(`#classes a[href="./${c.fichier}"]`)).toHaveCount(1);
      await verifierLargeur(page);
      await page.locator('#classes a[href="./reviser-3e.html"]').click();
      await expect(page).toHaveURL(/reviser-3e(\.html)?$/); // Cloudflare retire « .html »
      await expect(page.locator('h1')).toContainText('Réviser la 3e gratuitement');
    });

    test('affiche à imprimer : QR code local, lien et contact', async ({ page }) => {
      const reponse = await page.goto(`${BASE}affiche.html`);
      expect(reponse.status()).toBe(200);
      await page.waitForLoadState('load');
      await expect(page.locator('svg.qr')).toBeVisible();
      await expect(page.locator('body')).toContainText(ADRESSE_AFFICHEE);
      await expect(page.locator('body')).toContainText('kamalcampus.contact@gmail.com');
      // Aucune ressource externe pour le QR code.
      expect(await page.locator('img[src^="http"]').count()).toBe(0);
      await verifierLargeur(page);
      if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/affiche-${viewport.width}.png`, fullPage: true });
    });
  });
}

test('titres et descriptions uniques d’une page de classe à l’autre', async ({ request }) => {
  const titres = new Set();
  const descriptions = new Set();
  for (const c of CLASSES) {
    const html = await (await request.get(BASE + c.fichier)).text();
    titres.add(/<title>([^<]+)<\/title>/.exec(html)[1]);
    descriptions.add(/<meta name="description" content="([^"]+)"/.exec(html)[1]);
  }
  expect(titres.size).toBe(CLASSES.length);
  expect(descriptions.size).toBe(CLASSES.length);
});

test('sitemap.xml et robots.txt à la racine du site', async ({ request }) => {
  const sitemap = await request.get(`${BASE}sitemap.xml`);
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  const adresses = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const c of CLASSES) expect(adresses).toContain(URL_SITE + c.fichier);
  expect(adresses).toContain(URL_SITE);
  // Chaque adresse du sitemap existe dans le site construit.
  for (const a of adresses) {
    const r = await request.get(a.replace(URL_SITE, BASE));
    expect(r.status(), a).toBe(200);
  }
  const robots = await (await request.get(`${BASE}robots.txt`)).text();
  expect(robots).toContain('User-agent: *');
  expect(robots).toContain(`Sitemap: ${URL_SITE}sitemap.xml`);
});
