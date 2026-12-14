/**
 * Tests de bout en bout (Playwright) : on parcourt les écrans de l'appli web
 * comme un élève, sur un téléphone simulé (390 × 844), Supabase simulé.
 *
 *   npm run e2e            (construit le site si besoin, puis lance les tests)
 *   E2E_RECONSTRUIRE=1 npm run e2e   (force la reconstruction du site)
 *
 * Le site est construit comme pour GitHub Pages (app/e2e-site/, ignoré par git), ou comme pour
 * Cloudflare Pages avec E2E_CIBLE=cloudflare ; E2E_URL=https://…/ vise le site EN LIGNE (voir e2e/cible.mjs).
 * En local seulement : CHROMIUM_CHEMIN=/chemin/vers/chromium pour utiliser un Chromium déjà installé.
 */
import { defineConfig, devices } from '@playwright/test';
import { APPLI, CIBLE, EN_LIGNE, RACINE_SERVEUR } from './e2e/cible.mjs';

// Un port par cible : un serveur GitHub resté ouvert n'est jamais réutilisé pour Cloudflare.
const PORT = Number(process.env.E2E_PORT ?? (CIBLE === 'cloudflare' ? 4174 : 4173));
const chromium = process.env.CHROMIUM_CHEMIN;
const LOCAL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.js$/,
  globalSetup: './e2e/construire-site.mjs',
  outputDir: `./e2e-resultats${EN_LIGNE ? '-en-ligne' : ''}${CIBLE === 'cloudflare' ? '-cloudflare' : ''}`,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: EN_LIGNE ? 1 : 0, // site en ligne : une nouvelle tentative si le réseau flanche
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI
    ? [['list'], ['html', { outputFolder: 'e2e-rapport', open: 'never' }]]
    : [['list']],
  use: {
    baseURL: EN_LIGNE ? new URL(EN_LIGNE).origin : LOCAL,
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: false,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: chromium ? { executablePath: chromium } : {},
  },
  webServer: EN_LIGNE ? undefined : {
    command: `node e2e/serveur.mjs ${JSON.stringify(RACINE_SERVEUR)} ${PORT} ${CIBLE}`,
    url: `${LOCAL}${APPLI}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
