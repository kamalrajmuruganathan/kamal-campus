/**
 * Vocabulaire (web) : fichiers créés par scripts/generer-index.mjs dans public/donnees/vocabulaire/<langue>/ :
 *   index.json     → [{ id, titre, classe, compte: { debutant, intermediaire, expert }, ids: { … } }]
 *   <thème>.json   → [mots] (chargé à la demande, gardé en mémoire)
 * Le service worker garde une copie de ce qui a été chargé (hors connexion).
 */
const cache = new Map();

function base() {
  try {
    const url = new URL(document.baseURI);
    const i = url.pathname.indexOf('/app/');
    const dossier = i >= 0 ? url.pathname.slice(0, i + 5) : url.pathname.replace(/[^/]*$/, '');
    return url.origin + dossier;
  } catch {
    return './';
  }
}

function lire(chemin, secours) {
  if (!cache.has(chemin)) {
    cache.set(chemin, fetch(`${base()}donnees/vocabulaire/${chemin}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch(() => { cache.delete(chemin); return secours; }));
  }
  return cache.get(chemin);
}

/** Promesse de la liste des thèmes d'une langue, ou null (réseau indisponible). */
export function chargerThemesVocabulaire(langue) {
  return lire(`${langue}/index.json`, null);
}

/** Promesse des mots d'un thème ([] si absent ou réseau coupé). */
export function chargerMotsVocabulaire(langue, theme) {
  return lire(`${langue}/${theme}.json`, []);
}
