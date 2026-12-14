/**
 * Partage d'une vue sous forme d'image (carte de résultats).
 * Capture la vue référencée en PNG puis ouvre la feuille de partage du système.
 * Défensif : renvoie false sans casser si une brique manque (aperçu web, etc.).
 */

import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

export async function partagerVue(ref) {
  try {
    if (!ref || !ref.current) return false;
    // Chargé seulement au moment de partager (sur le web, il embarque html2canvas, ≈ 200 Ko).
    const { captureRef } = await import('react-native-view-shot');
    const uri = await captureRef(ref, { format: 'png', quality: 0.95, result: 'tmpfile' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Mon score Kamal Campus' });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Partage d'un texte (invitation…) avec la feuille de partage du téléphone.
 * Renvoie 'partage' | 'annule' | null (comme la version web).
 */
export async function partagerTexte({ titre, texte }) {
  try {
    const r = await Share.share({ title: titre, message: texte });
    return r && r.action === Share.dismissedAction ? 'annule' : 'partage';
  } catch {
    return null;
  }
}

/** Copie d'un texte : sans module de presse-papiers sur téléphone, on passe par la feuille de partage. */
export async function copierTexte(texte) {
  return (await partagerTexte({ titre: 'Kamal Campus', texte })) === 'partage';
}
