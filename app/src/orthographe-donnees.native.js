/**
 * Chasse aux fautes (téléphone) : les phrases sont dans l'appli (donnees-natif/orthographe/, créé par
 * scripts/generer-index.mjs), donc disponibles hors connexion. Même interface que la version web.
 */
let index = null;
const phrases = new Map();

export async function chargerIndexOrthographe() {
  if (!index) {
    try { index = JSON.parse(require('../donnees-natif/orthographe/index.js')); } catch { return null; }
  }
  return index;
}

export async function chargerPhrasesOrthographe(regleId, difficulte) {
  const cle = `${regleId}.${difficulte}`;
  if (!phrases.has(cle)) {
    try {
      const carte = require('../donnees-natif/orthographe/carte.js');
      const charger = carte[cle];
      phrases.set(cle, charger ? JSON.parse(charger()).map((p) => ({ ...p, regle: regleId })) : []);
    } catch { return []; }
  }
  return phrases.get(cle);
}
