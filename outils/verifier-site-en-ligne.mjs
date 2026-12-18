#!/usr/bin/env node
/**
 * Compare le site EN LIGNE au site construit, fichier par fichier.
 *
 *   node outils/verifier-site-en-ligne.mjs <dossier-du-site> <adresse> [--attendre 600] [--seulement app/] [--cloudflare]
 *   ex. node outils/verifier-site-en-ligne.mjs site https://kamal-campus.pages.dev/
 *
 * Chaque fichier du dossier (vitrine, appli, images, polices, données des chapitres…) est demandé à
 * l'adresse en ligne et doit répondre 200 avec exactement le même contenu (empreinte SHA-256).
 * Les pages HTML sont demandées comme un visiteur les demande (« dossier/ » pour index.html ; Cloudflare
 * retire « .html » et la redirection est suivie). C'est ce contrôle qui aurait vu la flèche « retour »
 * manquante sur Cloudflare (dossier node_modules non envoyé).
 *
 * Un fichier en ligne encore ancien (cache de l'hébergeur juste après une publication) est redemandé
 * toutes les 30 s pendant --attendre secondes (par défaut 600). Les fichiers et dossiers cachés
 * (« .nojekyll ») ne sont pas vérifiés. --cloudflare : un dossier « node_modules » dans le site est une erreur
 * (Cloudflare ne l'envoie jamais). Code de sortie 1 si un fichier manque ou diffère.
 * Utilisé après chaque publication par .github/workflows/pages.yml et cloudflare.yml.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Fichiers du site (chemins relatifs avec « / »), sans les fichiers et dossiers cachés. */
export function fichiersDuSite(dossier, racine = dossier) {
  const out = [];
  for (const nom of readdirSync(dossier).sort()) {
    if (nom.startsWith('.')) continue;
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) out.push(...fichiersDuSite(chemin, racine));
    else out.push(relative(racine, chemin).split(sep).join('/'));
  }
  return out;
}

/** Adresse à demander pour un fichier : « dossier/ » pour un index.html. */
export function adresseDe(base, rel) {
  const chemin = rel === 'index.html' ? '' : rel.replace(/(^|\/)index\.html$/, '$1');
  return new URL(chemin.split('/').map(encodeURIComponent).join('/'), base).href;
}

const empreinte = (octets) => createHash('sha256').update(octets).digest('hex');

/** Attente demandée par l'hébergeur après un « 429 Too Many Requests » (en-tête Retry-After), bornée à 2 min. */
export function attenteApres429(retryAfter, essai) {
  const s = Number(retryAfter);
  const secondes = retryAfter != null && retryAfter !== '' && Number.isFinite(s) && s >= 0 ? s : 5 * essai;
  return Math.min(secondes, 120) * 1000;
}

/**
 * Demande un fichier (en contournant les caches) ; nouvelle tentative si le réseau flanche.
 * GitHub Pages répond « 429 » quand on demande trop de fichiers d'un coup (contrôle quotidien) : on patiente alors.
 */
async function telecharger(url, essais = 4) {
  const u = new URL(url);
  u.searchParams.set('verif', Date.now().toString(36));
  for (let i = 1, limites = 0; ; i += 1) {
    try {
      const r = await fetch(u, { redirect: 'follow', headers: { 'cache-control': 'no-cache' } });
      const octets = Buffer.from(await r.arrayBuffer());
      if (r.status === 429 && limites < 10) {
        limites += 1;
        i -= 1;
        await new Promise((ok) => setTimeout(ok, attenteApres429(r.headers.get('retry-after'), limites)));
        continue;
      }
      if (r.status >= 500 && i < essais) throw new Error(`HTTP ${r.status}`);
      return { status: r.status, octets };
    } catch (e) {
      if (i >= essais) return { status: 0, erreur: e.message };
      await new Promise((ok) => setTimeout(ok, 1000 * i));
    }
  }
}

/** Vérifie une liste de fichiers ; renvoie ceux qui manquent ou diffèrent. */
async function verifierLot(dossier, base, liste, simultanes) {
  const problemes = [];
  let i = 0;
  async function ouvrier() {
    while (i < liste.length) {
      const rel = liste[i++];
      const url = adresseDe(base, rel);
      const r = await telecharger(url);
      if (r.status !== 200) {
        problemes.push({ rel, url, motif: r.status ? `HTTP ${r.status}` : `réseau : ${r.erreur}` });
      } else if (empreinte(r.octets) !== empreinte(readFileSync(join(dossier, rel)))) {
        problemes.push({ rel, url, motif: `contenu différent (${r.octets.length} octets en ligne, ${statSync(join(dossier, rel)).size} attendus)` });
      }
    }
  }
  await Promise.all(Array.from({ length: simultanes }, ouvrier));
  return problemes.sort((a, b) => a.rel.localeCompare(b.rel));
}

/**
 * Compare tout le site. Options : attendre (s), seulement (préfixe), cloudflare, simultanes, journal (fonction).
 * Renvoie { verifies, problemes }.
 */
export async function verifierSiteEnLigne(dossier, base, { attendre = 600, seulement = '', cloudflare = false, simultanes = 8, journal = console.log } = {}) {
  if (!/^https?:\/\/[^/]+\/(?:[^?#]*\/)?$/.test(base)) throw new Error(`Adresse attendue en https://…/ (avec la barre finale) : ${base}`);
  const tous = fichiersDuSite(dossier).filter((f) => f.startsWith(seulement));
  if (!tous.length) throw new Error(`Aucun fichier à vérifier dans ${dossier}`);
  // Cloudflare n'envoie jamais les dossiers node_modules : un tel dossier dans le site = fichiers perdus.
  const interdits = cloudflare ? tous.filter((f) => f.split('/').includes('node_modules')) : [];
  journal(`${tous.length} fichiers à comparer avec ${base}`);
  let problemes = await verifierLot(dossier, base, tous, simultanes);
  const fin = Date.now() + attendre * 1000;
  while (problemes.length && Date.now() < fin) {
    journal(`${problemes.length} fichier(s) pas encore à jour en ligne ; nouvel essai dans 30 s…`);
    await new Promise((ok) => setTimeout(ok, 30_000));
    problemes = await verifierLot(dossier, base, problemes.map((p) => p.rel), simultanes);
  }
  for (const rel of interdits) problemes.push({ rel, url: adresseDe(base, rel), motif: 'dossier node_modules (jamais envoyé par Cloudflare)' });
  return { verifies: tous.length, problemes };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const option = (nom, defaut) => {
    const k = args.indexOf(nom);
    if (k < 0) return defaut;
    const v = args[k + 1];
    args.splice(k, 2);
    return v;
  };
  const attendre = Number(option('--attendre', 600));
  const seulement = option('--seulement', '');
  const k = args.indexOf('--cloudflare');
  const cloudflare = k >= 0;
  if (cloudflare) args.splice(k, 1);
  const [dossier, base] = args;
  if (!dossier || !base) {
    console.error('Usage : node outils/verifier-site-en-ligne.mjs <dossier-du-site> <adresse> [--attendre 600] [--seulement app/] [--cloudflare]');
    process.exit(2);
  }
  const { verifies, problemes } = await verifierSiteEnLigne(dossier, base, { attendre, seulement, cloudflare });
  if (problemes.length) {
    console.error(`\n${problemes.length} fichier(s) sur ${verifies} manquent ou diffèrent en ligne :`);
    for (const p of problemes.slice(0, 200)) console.error(`  ✗ ${p.rel} — ${p.motif} — ${p.url}`);
    if (process.env.GITHUB_ACTIONS) console.log(`::error::${problemes.length} fichier(s) du site manquent ou diffèrent en ligne (${base})`);
    process.exit(1);
  }
  console.log(`✓ ${verifies} fichiers identiques en ligne (${base})`);
}
