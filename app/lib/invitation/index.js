/**
 * « 📨 Inviter un ami » : le message à envoyer et les liens WhatsApp / SMS.
 * Écran : src/ecrans/InviterAmi.js ; partage : partagerTexte (src/partage{,.web}.js).
 * Aucune donnée personnelle dans le message (ni prénom, ni pseudo) : l'élève l'envoie lui-même.
 */

/** Adresse publique du site (vitrine : elle mène à l'appli et aux pages de chaque classe). */
export const URL_SITE = 'https://kamalrajmuruganathan.github.io/kamal-campus/';

export const TITRE_INVITATION = 'Kamal Campus';

/** Message court, prêt à envoyer (le lien est à la fin, pour que WhatsApp et les SMS l'affichent en aperçu). */
export function messageInvitation(url = URL_SITE) {
  return 'Je révise avec Kamal Campus : cours, QCM et exercices corrigés, du CP à la Terminale. '
    + 'C’est gratuit et sans pub. Viens réviser avec moi : '
    + url;
}

/** Lien qui ouvre WhatsApp (appli ou web) avec le message prérempli ; le destinataire se choisit dans WhatsApp. */
export function lienWhatsApp(texte = messageInvitation()) {
  return `https://wa.me/?text=${encodeURIComponent(texte)}`;
}

/**
 * Lien qui ouvre l'appli SMS avec le message prérempli.
 * iPhone : « sms:&body= » ; Android et les autres : « sms:?body= ».
 */
export function lienSms(texte = messageInvitation(), { ios = false } = {}) {
  return `sms:${ios ? '&' : '?'}body=${encodeURIComponent(texte)}`;
}

/** Vrai pour un iPhone ou un iPad (d'après l'agent utilisateur du navigateur). */
export function estIos(agent = '') {
  return /iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && /Mobile/i.test(agent));
}

/** Message affiché après un partage ('partage' | 'copie' | 'annule' | null). */
export function retourPartage(resultat) {
  if (resultat === 'partage') return '✅ Merci de faire connaître Kamal Campus !';
  if (resultat === 'copie') return '✅ Message copié : colle-le dans la conversation de ton choix.';
  if (resultat === 'annule') return '';
  return 'Copie impossible : sélectionne le message ci-dessus, puis copie-le.';
}
