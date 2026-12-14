/**
 * Petit serveur statique (sans dépendance) pour les tests de bout en bout.
 *
 *   node e2e/serveur.mjs [dossier] [port] [github|cloudflare]
 *
 * github     : comme GitHub Pages (site rangé sous /kamal-campus/, 404.html du site pour les pages absentes).
 * cloudflare : imite Cloudflare Pages, pour que les différences d'hébergement cassent les tests en local :
 *   - les dossiers « node_modules » et les fichiers / dossiers cachés (« .xxx ») ne sont jamais envoyés
 *     par Cloudflare : ils répondent 404 ici aussi ;
 *   - « /page.html » est redirigé (308) vers « /page », « /dossier/index.html » vers « /dossier/ »,
 *     et « /page » sert page.html ;
 *   - page absente : 404.html le plus proche (dossier courant, puis parents), sinon index.html (mode « appli »).
 */
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';

const racine = resolve(process.argv[2] ?? new URL('../e2e-site', import.meta.url).pathname);
const port = Number(process.argv[3] ?? process.env.PORT ?? 4173);
const mode = process.argv[4] ?? 'github';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/** Fichier normal (pas un dossier) ou null. */
function fichierSeul(chemin) {
  try {
    const s = statSync(chemin);
    return s.isFile() ? { chemin, taille: s.size } : null;
  } catch {
    return null;
  }
}

function fichier(chemin) {
  try {
    const s = statSync(chemin);
    if (s.isDirectory()) return fichier(join(chemin, 'index.html'));
    return { chemin, taille: s.size };
  } catch {
    return null;
  }
}

/** Ce que Cloudflare n'envoie jamais (wrangler pages deploy). */
const jamaisEnvoye = (rel) => rel.split(/[/\\]/).some((p) => p === 'node_modules' || (p.startsWith('.') && p.length > 1));

function envoyer(res, req, f, status = 200) {
  res.writeHead(status, {
    'Content-Type': TYPES[extname(f.chemin).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': f.taille,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(f.chemin).pipe(res);
}

function introuvable(res, req, f404) {
  if (f404) return envoyer(res, req, f404, 404);
  res.writeHead(404, { 'Content-Type': TYPES['.html'] }).end('Introuvable');
}

function servirGithub(req, res, rel, url) {
  const f = fichier(join(racine, rel));
  if (!f) return introuvable(res, req, fichier(join(racine, 'kamal-campus', '404.html')));
  // Dossier demandé sans barre finale : GitHub Pages redirige vers « dossier/ ».
  if (f.chemin.endsWith(`${sep}index.html`) && !rel.endsWith('index.html') && !url.pathname.endsWith('/') && rel) {
    res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
    return;
  }
  envoyer(res, req, f);
}

function servirCloudflare(req, res, rel, url) {
  const absolu = join(racine, rel);
  if (jamaisEnvoye(rel)) return introuvable(res, req, page404(absolu));
  const redirection = (cible) => res.writeHead(308, { Location: cible + url.search }).end();
  if (/(^|\/)index\.html$/.test(url.pathname)) return redirection(url.pathname.replace(/index\.html$/, ''));
  if (url.pathname.endsWith('.html')) return redirection(url.pathname.slice(0, -5));
  let f = fichierSeul(absolu);
  if (!f) {
    let dossier = null;
    try { dossier = statSync(absolu).isDirectory() ? absolu : null; } catch { /* absent */ }
    if (dossier) {
      if (!url.pathname.endsWith('/')) return redirection(`${url.pathname}/`);
      f = fichierSeul(join(dossier, 'index.html'));
    } else {
      f = fichierSeul(`${absolu}.html`);
    }
  }
  if (!f) {
    const p = page404(absolu);
    if (p) return introuvable(res, req, p);
    return envoyer(res, req, fichierSeul(join(racine, 'index.html')));
  }
  envoyer(res, req, f);
}

/** 404.html le plus proche, en remontant jusqu'à la racine. */
function page404(absolu) {
  let d = dirname(absolu);
  while (d.startsWith(racine)) {
    const f = fichierSeul(join(d, '404.html'));
    if (f) return f;
    if (d === racine) break;
    d = dirname(d);
  }
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let rel;
  try {
    rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (!join(racine, rel).startsWith(racine)) {
    res.writeHead(403).end();
    return;
  }
  if (mode === 'cloudflare') servirCloudflare(req, res, rel, url);
  else servirGithub(req, res, rel, url);
}).listen(port, '127.0.0.1', () => {
  console.log(`Site de test (${mode}) : http://127.0.0.1:${port}/ (dossier ${racine})`);
});
