// Contrôle « site en ligne = site construit » (outils/verifier-site-en-ligne.mjs), avec un petit serveur local
// qui imite un hébergeur : un fichier manquant, un fichier ancien, un dossier node_modules non envoyé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fichiersDuSite, adresseDe, verifierSiteEnLigne, attenteApres429 } from '../../outils/verifier-site-en-ligne.mjs';

function creerSite() {
  const d = mkdtempSync(join(tmpdir(), 'kc-site-'));
  const ecrire = (rel, texte) => {
    mkdirSync(join(d, rel, '..'), { recursive: true });
    writeFileSync(join(d, rel), texte);
  };
  ecrire('index.html', '<title>Vitrine</title>');
  ecrire('.nojekyll', '');
  ecrire('app/index.html', '<title>Appli</title>');
  ecrire('app/sw.js', 'cache v1');
  ecrire('app/donnees/a b.json', '{"x":1}');
  ecrire('app/assets/node_modules/fleche.png', 'PNG');
  return d;
}

/** Hébergeur simulé : sert `fichiers` (chemin d'URL → contenu), 404 sinon. */
async function hebergeur(fichiers) {
  const serveur = createServer((req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (chemin in fichiers) res.writeHead(200).end(fichiers[chemin]);
    else res.writeHead(404).end('introuvable');
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  return { serveur, base: `http://127.0.0.1:${serveur.address().port}/` };
}

test('fichiersDuSite : sans les fichiers cachés ; adresseDe : « dossier/ » pour index.html, encodage', () => {
  const d = creerSite();
  assert.deepEqual(fichiersDuSite(d), ['app/assets/node_modules/fleche.png', 'app/donnees/a b.json', 'app/index.html', 'app/sw.js', 'index.html']);
  assert.equal(adresseDe('https://h/s/', 'index.html'), 'https://h/s/');
  assert.equal(adresseDe('https://h/s/', 'app/index.html'), 'https://h/s/app/');
  assert.equal(adresseDe('https://h/s/', 'app/donnees/a b.json'), 'https://h/s/app/donnees/a%20b.json');
});

test('site identique en ligne : aucun problème ; pour Cloudflare, le dossier node_modules est signalé', async () => {
  const d = creerSite();
  const { serveur, base } = await hebergeur({
    '/': '<title>Vitrine</title>', '/app/': '<title>Appli</title>', '/app/sw.js': 'cache v1',
    '/app/donnees/a b.json': '{"x":1}', '/app/assets/node_modules/fleche.png': 'PNG',
  });
  try {
    assert.deepEqual((await verifierSiteEnLigne(d, base, { attendre: 0, journal: () => {} })).problemes, []);
    const r = await verifierSiteEnLigne(d, base, { attendre: 0, cloudflare: true, journal: () => {} });
    assert.equal(r.verifies, 5);
    assert.deepEqual(r.problemes.map((p) => p.rel), ['app/assets/node_modules/fleche.png']);
  } finally {
    serveur.close();
  }
});

test('fichier manquant en ligne ou contenu ancien : signalés', async () => {
  const d = creerSite();
  const { serveur, base } = await hebergeur({ '/': '<title>Vitrine</title>', '/app/': '<title>Appli</title>', '/app/sw.js': 'cache v0' });
  try {
    const r = await verifierSiteEnLigne(d, base, { attendre: 0, seulement: 'app/', cloudflare: true, journal: () => {} });
    const motifs = {};
    for (const p of r.problemes) motifs[p.rel] = `${motifs[p.rel] ?? ''} ${p.motif}`;
    assert.match(motifs['app/sw.js'], /contenu différent/);
    assert.match(motifs['app/donnees/a b.json'], /HTTP 404/);
    assert.match(motifs['app/assets/node_modules/fleche.png'], /HTTP 404.*node_modules/);
    assert.equal(motifs['app/index.html'], undefined);
  } finally {
    serveur.close();
  }
});

test('hébergeur qui limite (HTTP 429) : on patiente puis on redemande, sans signaler de problème', async () => {
  assert.equal(attenteApres429('3', 1), 3000);
  assert.equal(attenteApres429('0', 1), 0);
  assert.equal(attenteApres429(null, 2), 10000);
  assert.equal(attenteApres429('9999', 1), 120000);
  const d = creerSite();
  const fichiers = { '/': '<title>Vitrine</title>', '/app/': '<title>Appli</title>', '/app/sw.js': 'cache v1', '/app/donnees/a b.json': '{"x":1}' };
  const dejaLimite = new Set();
  const serveur = createServer((req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!dejaLimite.has(chemin)) {
      dejaLimite.add(chemin);
      return res.writeHead(429, { 'retry-after': '0' }).end('trop de requêtes');
    }
    if (chemin in fichiers) res.writeHead(200).end(fichiers[chemin]);
    else res.writeHead(404).end('introuvable');
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  try {
    const base = `http://127.0.0.1:${serveur.address().port}/`;
    const r = await verifierSiteEnLigne(d, base, { attendre: 0, seulement: 'app/d', journal: () => {} });
    assert.deepEqual(r.problemes, []);
    assert.equal(r.verifies, 1);
  } finally {
    serveur.close();
  }
});
