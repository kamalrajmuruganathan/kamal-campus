/**
 * Chasse aux fautes (téléphone) : le paquet est dans l'appli (donnees-natif/orthographe.js, créé par
 * scripts/generer-index.mjs), donc disponible hors connexion. Même interface que la version web.
 */
let paquet = null;

/** Promesse de { regles, phrases: { <règle>: [...] } }, ou null. */
export async function chargerOrthographe() {
  if (!paquet) {
    try { paquet = JSON.parse(require('../donnees-natif/orthographe.js')); } catch { return null; }
  }
  return paquet;
}
