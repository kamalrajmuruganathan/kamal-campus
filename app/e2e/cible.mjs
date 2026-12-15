/**
 * Quel site les tests de bout en bout visent-ils ? (sans dépendance : lu par playwright.config.js,
 * construire-site.mjs, serveur.mjs et les tests).
 *
 *   (rien)                     site construit comme pour GitHub Pages, servi en local sous /kamal-campus/
 *   E2E_CIBLE=cloudflare       site construit comme pour Cloudflare Pages (appli dans /app, adresse
 *                              https://kamal-campus.pages.dev/, dossier node_modules renommé), servi en
 *                              local par un serveur qui imite Cloudflare (dossiers node_modules et fichiers
 *                              cachés jamais envoyés, « .html » retiré des adresses, 404.html)
 *   E2E_URL=https://…/         site EN LIGNE (ex. https://kamal-campus.pages.dev/). Aucun serveur local.
 *                              E2E_SITE = dossier du même site construit en local (réponses attendues des
 *                              exercices, dictées…) ; par défaut, celui de la cible.
 *   E2E_ADRESSE=https://…/     adresse écrite dans le site, si ce n'est pas celle du site visé (nom de domaine).
 */
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');

export const ADRESSE_GITHUB = 'https://kamalrajmuruganathan.github.io/kamal-campus/';
export const ADRESSE_CLOUDFLARE = 'https://kamal-campus.pages.dev/';

export const EN_LIGNE = process.env.E2E_URL || '';
export const CIBLE = process.env.E2E_CIBLE
  || (EN_LIGNE && !EN_LIGNE.startsWith(ADRESSE_GITHUB) ? 'cloudflare' : 'github');
if (!['github', 'cloudflare'].includes(CIBLE)) throw new Error(`E2E_CIBLE inconnue : ${CIBLE} (github ou cloudflare)`);

/**
 * Adresse publique écrite dans le site (liens, affiche, sitemap) : E2E_ADRESSE si elle est donnée
 * (nom de domaine branché sur Cloudflare, variable KC_ADRESSE), sinon le site visé.
 */
export const ADRESSE = process.env.E2E_ADRESSE || EN_LIGNE || (CIBLE === 'cloudflare' ? ADRESSE_CLOUDFLARE : ADRESSE_GITHUB);

/** Chemins vus par le navigateur : vitrine et appli. */
export const VITRINE = new URL(EN_LIGNE || ADRESSE).pathname; // « /kamal-campus/ » ou « / »
export const APPLI = `${VITRINE}app/`;

/** Dossiers locaux : export Expo, site assemblé, et dossier servi par le serveur de test. */
export const DIST = join(APP, CIBLE === 'cloudflare' ? 'e2e-dist-cloudflare' : 'e2e-dist');
export const RACINE_SERVEUR = join(APP, CIBLE === 'cloudflare' ? 'e2e-site-cloudflare' : 'e2e-site');
const SITE_LOCAL = CIBLE === 'cloudflare' ? RACINE_SERVEUR : join(RACINE_SERVEUR, 'kamal-campus');
/** Dossier du site (vitrine à la racine, appli dans app/), tel qu'il est publié. */
export const SITE = process.env.E2E_SITE ? resolve(process.env.E2E_SITE) : SITE_LOCAL;

/** URL file:// d'un fichier de données de l'appli (ex. donnees('dictees/troisieme.json')). */
export function donnees(chemin = '') {
  const absolu = join(SITE, 'app', 'donnees', chemin);
  return pathToFileURL(!chemin || chemin.endsWith('/') ? `${absolu.replace(/\/$/, '')}/` : absolu);
}

/** Adresse telle qu'elle est affichée en clair (affiche) : sans « https:// » ni barre finale. */
export const ADRESSE_AFFICHEE = ADRESSE.replace(/^https:\/\//, '').replace(/\/$/, '');
