/**
 * Conjugaison éclair (web) : tables créées par scripts/generer-index.mjs dans public/donnees/conjugaison.json,
 * téléchargées à l'ouverture de l'écran et gardées en mémoire. Le service worker en garde une copie (hors connexion).
 */
let promesse = null;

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

/** Promesse de { verbes }, ou null (réseau indisponible). */
export function chargerConjugaison() {
  if (!promesse) {
    promesse = fetch(`${base()}donnees/conjugaison.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch(() => { promesse = null; return null; });
  }
  return promesse;
}
