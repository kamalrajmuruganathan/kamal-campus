#!/usr/bin/env node
/**
 * Site de redirection, publié sur GitHub Pages quand le vrai site a déménagé (Cloudflare Pages).
 *
 *   node outils/site-redirection.mjs <dossier> <nouvelle-adresse>
 *   ex. node outils/site-redirection.mjs site https://kamal-campus.pages.dev/
 *
 * Utilisé par .github/workflows/pages.yml quand la variable du dépôt KC_REDIRECTION contient la nouvelle adresse.
 * GitHub Pages ne sait pas faire de vraie redirection (301) : chaque page renvoie vers la même page à la
 * nouvelle adresse (…/kamal-campus/app/ → …/app/, …/kamal-campus/reviser-3e.html → …/reviser-3e.html),
 * par JavaScript et par <meta refresh> si JavaScript est coupé. 404.html couvre toutes les autres adresses.
 * app/sw.js remplace l'ancien service worker : il efface la copie hors connexion de l'ancienne adresse et se
 * désinstalle, pour que l'appli gardée en mémoire sur les téléphones mène aussi à la nouvelle adresse.
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export function pageRedirection(nouvelle, cible = nouvelle) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Kamal Campus a déménagé</title>
<link rel="canonical" href="${esc(cible)}">
<meta http-equiv="refresh" content="0; url=${esc(cible)}">
<script>
  (function () {
    var base = ${JSON.stringify(nouvelle)};
    var chemin = location.pathname.replace(/^\\/kamal-campus\\/?/, '');
    location.replace(base + chemin + location.search + location.hash);
  })();
</script>
<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5;color:#1b1f24;background:#fff}a{color:#1f6feb}</style>
</head>
<body>
<h1>Kamal Campus a déménagé</h1>
<p>La nouvelle adresse est <a href="${esc(nouvelle)}">${esc(nouvelle.replace(/^https:\/\//, '').replace(/\/$/, ''))}</a>.
Si la page ne s'ouvre pas toute seule, touche le lien.</p>
</body>
</html>
`;
}

export const SW_ADIEU = `// Ancienne adresse de Kamal Campus : on efface la copie hors connexion et on se désinstalle.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const cle of await caches.keys()) await caches.delete(cle);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
  })());
});
`;

export function creerSiteRedirection(dossier, nouvelle) {
  if (!/^https:\/\/[^/]+\/(?:[^?#]*\/)?$/.test(nouvelle)) throw new Error(`Adresse attendue en https://…/ (avec la barre finale) : ${nouvelle}`);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(join(dossier, 'app'), { recursive: true });
  writeFileSync(join(dossier, 'index.html'), pageRedirection(nouvelle));
  writeFileSync(join(dossier, '404.html'), pageRedirection(nouvelle));
  writeFileSync(join(dossier, 'app', 'index.html'), pageRedirection(nouvelle, `${nouvelle}app/`));
  writeFileSync(join(dossier, 'app', 'sw.js'), SW_ADIEU);
  writeFileSync(join(dossier, '.nojekyll'), '');
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [dossier, nouvelle] = process.argv.slice(2);
  if (!dossier || !nouvelle) {
    console.error('Usage : node outils/site-redirection.mjs <dossier> <nouvelle-adresse>');
    process.exit(2);
  }
  creerSiteRedirection(dossier, nouvelle);
  console.log(`Site de redirection vers ${nouvelle} écrit dans ${dossier}.`);
}
