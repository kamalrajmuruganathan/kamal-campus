/**
 * Non-régression entre hébergeurs (GitHub Pages / Cloudflare Pages, voir e2e/cible.mjs) :
 * ce qui marche sur l'un doit marcher sur l'autre.
 *  - chaque fichier du site construit est servi à l'identique (Cloudflare n'envoie pas les dossiers
 *    node_modules : c'est ainsi que la flèche « retour » avait disparu) ;
 *  - la flèche « retour » s'affiche et ramène à l'accueil ;
 *  - service worker, manifeste, page 404, appli ouverte à l'adresse sans barre finale.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, ouvrirAppli, toucher, visible, APPLI, VITRINE, EN_LIGNE, CIBLE } from './outils.js';
import { SITE } from './cible.mjs';
import { fichiersDuSite, adresseDe } from '../../outils/verifier-site-en-ligne.mjs';

const empreinte = (octets) => createHash('sha256').update(octets).digest('hex');

test('chaque fichier du site est servi à l’identique (hors données : tous ; données : 1 sur 25)', async ({ request, baseURL }) => {
  test.setTimeout(EN_LIGNE ? 300_000 : 120_000);
  const base = new URL(VITRINE, baseURL).href;
  const tous = fichiersDuSite(SITE);
  const liste = tous.filter((f, i) => !f.startsWith('app/donnees/') || i % 25 === 0);
  expect(liste.length).toBeGreaterThan(80);
  // Cloudflare n'envoie jamais les dossiers node_modules (outils/adapter-adresse.mjs les renomme).
  if (CIBLE === 'cloudflare') expect(tous.filter((f) => f.split('/').includes('node_modules')), 'aucun dossier node_modules dans le site').toEqual([]);
  const problemes = [];
  for (let i = 0; i < liste.length; i += 12) {
    await Promise.all(liste.slice(i, i + 12).map(async (rel) => {
      const r = await request.get(adresseDe(base, rel));
      if (r.status() !== 200) problemes.push(`${rel} : HTTP ${r.status()}`);
      else if (empreinte(await r.body()) !== empreinte(readFileSync(join(SITE, rel)))) problemes.push(`${rel} : contenu différent`);
    }));
  }
  expect(problemes, 'fichiers manquants ou différents').toEqual([]);
});

test('flèche « retour » visible (image chargée) et qui ramène à l’accueil', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, 'Outils de calcul');
  const fleche = visible(page.locator('img[src*="back-icon"]')).first();
  await expect(fleche).toBeVisible();
  await expect.poll(() => fleche.evaluate((img) => img.complete && img.naturalWidth > 0), { message: 'image de la flèche chargée' }).toBe(true);
  await fleche.click();
  await expect(visible(page.getByRole('tablist')).first()).toBeVisible();
});

test('service worker, manifeste et icônes servis avec le bon type', async ({ request }) => {
  const sw = await request.get(`${APPLI}sw.js`);
  expect(sw.status()).toBe(200);
  expect(sw.headers()['content-type']).toMatch(/javascript/);
  expect(await sw.text()).toContain('kamal-campus-v1'); // nom du cache à ne jamais changer
  const manifeste = await request.get(`${APPLI}manifest.json`);
  expect(manifeste.status()).toBe(200);
  const m = await manifeste.json();
  // Adresse de départ de l'appli installée : relative, elle doit retomber dans l'appli.
  expect(new URL(m.start_url ?? '', new URL(`${APPLI}manifest.json`, 'http://x')).pathname).toBe(APPLI);
  for (const icone of m.icons ?? []) {
    const r = await request.get(new URL(icone.src, new URL(`${APPLI}manifest.json`, 'http://x')).pathname);
    expect(r.status(), `icône ${icone.src}`).toBe(200);
    expect(r.headers()['content-type']).toMatch(/^image\//);
  }
});

test('page absente → page « introuvable » du site, avec le code 404', async ({ request }) => {
  for (const chemin of [`${VITRINE}page-qui-n-existe-pas`, `${APPLI}dossier/inexistant.png`]) {
    const r = await request.get(chemin);
    expect(r.status(), chemin).toBe(404);
  }
  const r = await request.get(`${VITRINE}page-qui-n-existe-pas`);
  expect(await r.text()).toContain('Page introuvable');
});

test('l’appli s’ouvre aussi à l’adresse sans barre finale', async ({ page }) => {
  await page.goto(APPLI.replace(/\/$/, ''));
  await expect(page.getByText('Choisis ton niveau', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
  expect(new URL(page.url()).pathname).toBe(APPLI);
});
