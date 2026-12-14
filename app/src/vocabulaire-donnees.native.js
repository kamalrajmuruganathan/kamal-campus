/**
 * Vocabulaire (téléphone) : les mots sont dans l'appli (donnees-natif/vocabulaire/, créé par
 * scripts/generer-index.mjs), donc disponibles hors connexion. Même interface que la version web.
 */
const cache = new Map();

function lire(cle, secours) {
  if (!cache.has(cle)) {
    try {
      const carte = require('../donnees-natif/vocabulaire/carte.js');
      const charger = carte[cle];
      cache.set(cle, charger ? JSON.parse(charger()) : secours);
    } catch { return secours; }
  }
  return cache.get(cle);
}

export async function chargerThemesVocabulaire(langue) {
  return lire(`${langue}.index`, null);
}

export async function chargerMotsVocabulaire(langue, theme) {
  return lire(`${langue}.${theme}`, []);
}
