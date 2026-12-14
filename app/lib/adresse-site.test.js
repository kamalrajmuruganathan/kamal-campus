// Changement d'adresse du site (Cloudflare Pages) : outils/adapter-adresse.mjs et outils/site-redirection.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adapterTexte, ANCIENNE } from '../../outils/adapter-adresse.mjs';
import { creerSiteRedirection, pageRedirection } from '../../outils/site-redirection.mjs';

const NOUVELLE = 'https://kamal-campus.pages.dev/';

test('adapterTexte : adresse complète, adresse affichée et liens absolus des pages', () => {
  const html = `<link rel="canonical" href="${ANCIENNE}reviser-3e.html"><a href="/kamal-campus/app/">x</a>`
    + '<p>kamalrajmuruganathan.github.io/kamal-campus/app</p>'
    + '<div>kamalrajmuruganathan.github.io/<wbr><span style="white-space:nowrap">kamal-campus</span></div>';
  const t = adapterTexte(html, NOUVELLE, { html: true });
  assert.ok(!t.includes('github.io'));
  assert.ok(t.includes('href="https://kamal-campus.pages.dev/reviser-3e.html"'));
  assert.ok(t.includes('<a href="/app/">'));
  assert.ok(t.includes('<p>kamal-campus.pages.dev/app</p>'));
  assert.ok(t.includes('<div>kamal-campus.pages.dev</div>'));
});

test('adapterTexte : un bundle JS ne voit changer que l\'adresse', () => {
  const js = `const c='${ANCIENNE}',s=\`\${c}politique-confidentialite.html\`;fetch("/kamal-campus/x")`;
  assert.equal(adapterTexte(js, NOUVELLE), `const c='${NOUVELLE}',s=\`\${c}politique-confidentialite.html\`;fetch("/kamal-campus/x")`);
});

test('adapterTexte : nom de domaine avec un sous-dossier', () => {
  assert.equal(adapterTexte('<a href="/kamal-campus/app/">', 'https://exemple.fr/kc/', { html: true }), '<a href="/kc/app/">');
});

test('site de redirection : pages, 404 et service worker d\'adieu', () => {
  const d = join(mkdtempSync(join(tmpdir(), 'kc-redir-')), 'site');
  creerSiteRedirection(d, NOUVELLE);
  for (const f of ['index.html', '404.html', 'app/index.html', 'app/sw.js', '.nojekyll']) assert.ok(existsSync(join(d, f)), f);
  const page = readFileSync(join(d, '404.html'), 'utf8');
  assert.ok(page.includes('var base = "https://kamal-campus.pages.dev/"'));
  assert.ok(page.includes('a déménagé'));
  assert.ok(readFileSync(join(d, 'app/sw.js'), 'utf8').includes('unregister'));
  assert.ok(pageRedirection(NOUVELLE, `${NOUVELLE}app/`).includes('url=https://kamal-campus.pages.dev/app/'));
  assert.throws(() => creerSiteRedirection(d, 'http://sans-https.fr'), /https/);
});

test('adapterTexte : images rangées dans node_modules (ignoré par Cloudflare) → dossier nm', () => {
  const js = 'uri:"/app/assets/node_modules/@react-navigation/elements/lib/module/assets/back-icon.35ba.png"';
  assert.equal(adapterTexte(js, NOUVELLE), 'uri:"/app/assets/nm/@react-navigation/elements/lib/module/assets/back-icon.35ba.png"');
});
