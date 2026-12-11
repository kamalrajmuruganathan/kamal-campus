/**
 * Suppression du compte (Ma progression → Compte → « Supprimer mon compte »).
 * Exigée par l'App Store et Google Play pour toute appli où l'on crée un compte.
 * Côté serveur : outils/sql/suppression_compte.sql (fonction supprimer_mon_compte).
 *
 * Ici : la logique pure (confirmation tapée par l'élève, messages d'erreur), testée sans réseau.
 */

/** Mot à taper pour confirmer : une suppression ne doit jamais partir d'un appui par erreur. */
export const MOT_CONFIRMATION = 'SUPPRIMER';

export const MESSAGE_NON_ACTIVE =
  'La suppression du compte n’est pas encore activée. Écris à kamalcampus.contact@gmail.com : nous supprimerons ton compte à la main.';

/** Ce qui est effacé, à montrer AVANT la confirmation. */
export const CE_QUI_EST_EFFACE = [
  'ta progression (XP, série, chapitres, carnet d’erreurs, examens…) sur tous tes appareils ;',
  'ton pseudo, tes amis, tes messages et tes défis ;',
  'ta place dans les classes de tes professeurs et le lien avec l’espace parent ;',
  'ton adresse e-mail et ton mot de passe.',
];

/** « supprimer », «  Supprimer  » → acceptés ; tout autre texte → refusé. */
export function confirmationValide(texte) {
  return String(texte ?? '').trim().toUpperCase() === MOT_CONFIRMATION;
}

/** Vrai si l'erreur Supabase indique que la fonction n'existe pas encore (SQL non exécuté). */
export function fonctionAbsente(error) {
  if (!error) return false;
  const code = String(error.code || '');
  if (['PGRST202', '42883'].includes(code)) return true;
  const txt = String(error.message || '').toLowerCase();
  return /could not find the function|function .* does not exist|schema cache/.test(txt);
}

/** Erreur Supabase → message lisible pour l'élève. */
export function messageErreurSuppression(error) {
  if (!error) return '';
  if (fonctionAbsente(error)) return MESSAGE_NON_ACTIVE;
  const txt = String(error.message || '');
  if (/fetch|network|timeout/i.test(txt)) {
    return 'Pas de connexion Internet : ton compte n’a pas été supprimé. Réessaie quand la connexion sera revenue.';
  }
  if (error.code === '42501' || /jwt|connexion nécessaire|not authenticated/i.test(txt)) {
    return 'Ta session a expiré : reconnecte-toi, puis recommence.';
  }
  return 'La suppression n’a pas abouti. Réessaie plus tard, ou écris à kamalcampus.contact@gmail.com.';
}

/** Clé locale de la progression d'un compte (même règle que src/progression/stockage.js). */
export function cleProgressionLocale(userId) {
  return `kamal-campus/progression/v1/${userId}`;
}
