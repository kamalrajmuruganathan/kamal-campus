/**
 * Partage d'une vue sous forme d'image — version WEB.
 *
 * expo-sharing ne sait pas partager un fichier sur la plupart des navigateurs
 * d'ordinateur : l'appli affichait alors « Partage indisponible ». Ici, on
 * capture la carte en PNG, puis :
 *  - si le navigateur sait partager un fichier (téléphone), on ouvre sa feuille de partage ;
 *  - sinon, on télécharge l'image (« mon-score-kamal-campus.png »).
 * Renvoie false seulement si la capture elle-même échoue.
 */

const NOM = 'mon-score-kamal-campus.png';

export async function partagerVue(ref) {
  try {
    if (!ref || !ref.current || typeof document === 'undefined') return false;
    // Chargé seulement au moment de partager (embarque html2canvas, ≈ 200 Ko).
    const { captureRef } = await import('react-native-view-shot');
    const dataUrl = await captureRef(ref, { format: 'png', quality: 0.95, result: 'data-uri' });
    if (typeof navigator !== 'undefined' && navigator.canShare && typeof File !== 'undefined') {
      const blob = await (await fetch(dataUrl)).blob();
      const fichier = new File([blob], NOM, { type: 'image/png' });
      if (navigator.canShare({ files: [fichier] })) {
        try {
          await navigator.share({ files: [fichier], title: 'Mon score Kamal Campus' });
          return true;
        } catch (e) {
          if (e && e.name === 'AbortError') return true; // l'élève a fermé la feuille de partage
          // autre refus : on retombe sur le téléchargement
        }
      }
    }
    const lien = document.createElement('a');
    lien.href = dataUrl;
    lien.download = NOM;
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    return true;
  } catch {
    return false;
  }
}

/**
 * Partage d'un texte (invitation…) — version WEB : feuille de partage du navigateur
 * (téléphone), sinon copie dans le presse-papiers.
 * Renvoie 'partage' | 'annule' (feuille fermée) | 'copie' | null (rien n'a marché).
 */
export async function partagerTexte({ titre, texte }) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: titre, text: texte });
      return 'partage';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'annule';
      // partage refusé (ordinateur sans cible…) : on copie à la place
    }
  }
  return (await copierTexte(texte)) ? 'copie' : null;
}

/** Copie un texte dans le presse-papiers (API moderne, sinon ancienne méthode). Renvoie vrai si c'est fait. */
export async function copierTexte(texte) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(texte);
      return true;
    } catch { /* ancienne méthode ci-dessous */ }
  }
  try {
    if (typeof document === 'undefined') return false;
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand('copy');
    zone.remove();
    return ok;
  } catch {
    return false;
  }
}
