/**
 * Chasse aux fautes (web) : fichiers créés par scripts/generer-index.mjs dans public/donnees/orthographe/ :
 *   index.json                  → { regles, compte: { <règle>: { debutant, intermediaire, expert } } }
 *   <règle>.<niveau>.json       → [phrases] (chargé à la demande, gardé en mémoire)
 * Le service worker garde une copie de ce qui a été chargé (hors connexion).
 */
let promesseIndex = null;
const phrases = new Map();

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

const lire = (nom) => fetch(`${base()}donnees/orthographe/${nom}`).then((r) => {
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
});

/** Promesse de { regles, compte }, ou null (réseau indisponible). */
export function chargerIndexOrthographe() {
  if (!promesseIndex) promesseIndex = lire('index.json').catch(() => { promesseIndex = null; return null; });
  return promesseIndex;
}

/** Promesse des phrases d'une règle à un niveau (chaque phrase porte `regle`) ; [] si absentes ou réseau coupé. */
export function chargerPhrasesOrthographe(regleId, difficulte) {
  const cle = `${regleId}.${difficulte}`;
  if (!phrases.has(cle)) {
    phrases.set(cle, lire(`${cle}.json`)
      .then((l) => l.map((p) => ({ ...p, regle: regleId })))
      .catch(() => { phrases.delete(cle); return []; }));
  }
  return phrases.get(cle);
}
