#!/usr/bin/env node
/**
 * Change l'adresse du site dans un site déjà assemblé (scripts/assembler-site.sh).
 *
 *   node outils/adapter-adresse.mjs <dossier-du-site> <nouvelle-adresse>
 *   ex. node outils/adapter-adresse.mjs site https://kamal-campus.pages.dev/
 *
 * Le dépôt écrit partout l'adresse GitHub Pages (https://kamalrajmuruganathan.github.io/kamal-campus/) :
 * vitrine (liens, balises canonical / og), sitemap.xml, robots.txt, liens de l'appli (invitation,
 * confidentialité) compilés dans le bundle. Ce script les remplace par la nouvelle adresse, réécrit les
 * liens « /kamal-campus/… » des pages, et recalcule le QR code de l'affiche. Il échoue s'il reste
 * l'ancienne adresse quelque part (hors fiches et exercices de app/donnees/, jamais concernés).
 * Il renomme aussi app/assets/node_modules en app/assets/nm (Cloudflare ignore les dossiers node_modules).
 *
 * Utilisé par .github/workflows/cloudflare.yml. L'appli elle-même doit être construite avec le bon
 * dossier (KC_BASE_URL, voir app/app.config.js).
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, renameSync } from 'node:fs';
import { join, relative } from 'node:path';

export const ANCIENNE = 'https://kamalrajmuruganathan.github.io/kamal-campus/';
const ANCIENNE_SANS_PROTOCOLE = 'kamalrajmuruganathan.github.io/kamal-campus/';
const EXTENSIONS = /\.(html|xml|txt|js|json|webmanifest|css)$/;

// Cloudflare Pages n'envoie jamais les dossiers « node_modules » : les images qu'Expo y range
// (flèche « retour » de l'en-tête, app/assets/node_modules/@react-navigation/…) manqueraient.
// On renomme le dossier et on corrige les chemins dans les fichiers du site.
const DOSSIER_NM = 'node_modules';
const DOSSIER_NM_NOUVEAU = 'nm';

/** Fichiers texte du site, sans app/donnees/ (contenu des chapitres). */
function fichiers(dossier, racine = dossier) {
  const out = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (relative(racine, chemin) === join('app', 'donnees')) continue;
    if (statSync(chemin).isDirectory()) out.push(...fichiers(chemin, racine));
    else if (EXTENSIONS.test(nom)) out.push(chemin);
  }
  return out;
}

/** Dossiers « node_modules » restants dans le site (hors app/donnees/). */
function dossiersNodeModules(dossier, racine = dossier) {
  const out = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (!statSync(chemin).isDirectory() || relative(racine, chemin) === join('app', 'donnees')) continue;
    if (nom === DOSSIER_NM) out.push(relative(racine, chemin));
    else out.push(...dossiersNodeModules(chemin, racine));
  }
  return out;
}

/** Remplace l'adresse dans un texte. `html` : réécrit aussi les liens absolus « /kamal-campus/… ». */
export function adapterTexte(texte, nouvelle, { html = false } = {}) {
  const u = new URL(nouvelle);
  const sansProtocole = u.host + u.pathname;
  let t = texte.split(ANCIENNE).join(nouvelle);
  t = t.split(`/assets/${DOSSIER_NM}/`).join(`/assets/${DOSSIER_NM_NOUVEAU}/`);
  // Adresse affichée en clair (affiche : « kamalrajmuruganathan.github.io/<wbr>…kamal-campus</span> »).
  t = t.replace(/kamalrajmuruganathan\.github\.io\/<wbr><span style="white-space:nowrap">kamal-campus<\/span>/g,
    sansProtocole.replace(/\/$/, ''));
  t = t.split(ANCIENNE_SANS_PROTOCOLE).join(sansProtocole);
  if (html) t = t.replace(/(href|src|action)="\/kamal-campus\//g, `$1="${u.pathname}`);
  return t;
}

export async function adapterSite(dossier, nouvelle) {
  if (!/^https:\/\/[^/]+\/(?:[^?#]*\/)?$/.test(nouvelle)) throw new Error(`Adresse attendue en https://…/ (avec la barre finale) : ${nouvelle}`);
  const nm = join(dossier, 'app', 'assets', DOSSIER_NM);
  if (existsSync(nm)) renameSync(nm, join(dossier, 'app', 'assets', DOSSIER_NM_NOUVEAU));
  let modifies = 0;
  const restes = [];
  for (const f of fichiers(dossier)) {
    const avant = readFileSync(f, 'utf8');
    let apres = adapterTexte(avant, nouvelle, { html: f.endsWith('.html') });
    if (f.endsWith('affiche.html')) {
      const motif = /(<!-- qr:debut -->)[\s\S]*?(<!-- qr:fin -->)/;
      if (!motif.test(apres)) throw new Error('Repères du QR code absents de affiche.html');
      // Import tardif : le QR code a besoin de app/node_modules (les tests de adapterTexte, non).
      const { svgQr } = await import('./generer-qr-affiche.mjs');
      const svg = await svgQr(nouvelle);
      apres = apres.replace(motif, (_, a, b) => a + svg + b);
    }
    if (apres !== avant) { writeFileSync(f, apres); modifies++; }
    if (apres.includes('kamalrajmuruganathan.github.io')) restes.push(relative(dossier, f));
  }
  if (restes.length) throw new Error(`Ancienne adresse encore présente dans : ${restes.join(', ')}`);
  const nmRestants = dossiersNodeModules(dossier);
  if (nmRestants.length) throw new Error(`Dossiers node_modules (ignorés par Cloudflare) : ${nmRestants.join(', ')}`);
  return modifies;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [dossier, nouvelle] = process.argv.slice(2);
  if (!dossier || !nouvelle) {
    console.error('Usage : node outils/adapter-adresse.mjs <dossier-du-site> <nouvelle-adresse>');
    process.exit(2);
  }
  adapterSite(dossier, nouvelle).then(
    (n) => console.log(`Adresse ${nouvelle} : ${n} fichiers modifiés, plus aucune trace de l'ancienne.`),
    (e) => { console.error(e.message); process.exit(1); },
  );
}
