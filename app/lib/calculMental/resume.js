/**
 * Sous-titre de la carte « Calcul mental » de l'accueil. Fichier à part, sans dépendance :
 * l'accueil l'importe sans charger les générateurs (l'écran, lui, est chargé à la demande).
 */
export function resumeAccueil(etat) {
  const e = etat && typeof etat === 'object' && !Array.isArray(etat) ? etat : {};
  const n = Number(e.parties) || 0;
  if (n === 0) return 'Calculs de tête chronométrés : série de 10 ou 60 secondes, 3 niveaux';
  const h = Array.isArray(e.historique) ? e.historique[0] : null;
  const dernier = h ? ` · dernière : ${h.justes}${h.mode === 'chrono' ? ' bonnes réponses en 60\u00a0s' : `/${h.total}`}` : '';
  return `${n} partie${n > 1 ? 's' : ''} jouée${n > 1 ? 's' : ''}${dernier}`;
}
