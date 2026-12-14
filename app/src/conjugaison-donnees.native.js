/**
 * Conjugaison éclair (téléphone) : les tables sont dans l'appli (donnees-natif/conjugaison.js, créé par
 * scripts/generer-index.mjs), donc disponibles hors connexion. Même interface que la version web.
 */
let tables = null;

export async function chargerConjugaison() {
  if (!tables) {
    try { tables = JSON.parse(require('../donnees-natif/conjugaison.js')); } catch { return null; }
  }
  return tables;
}
