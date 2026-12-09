/**
 * Chasse aux fautes (web) : un seul fichier public/donnees/orthographe.json (≈ 250 Ko, créé par
 * scripts/generer-index.mjs), téléchargé à l'ouverture de l'écran. Le service worker en garde une copie.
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

/** Promesse de { regles, phrases: { <règle>: [...] } }, ou null (réseau indisponible). */
export function chargerOrthographe() {
  if (!promesse) {
    promesse = fetch(`${base()}donnees/orthographe.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch(() => { promesse = null; return null; });
  }
  return promesse;
}
