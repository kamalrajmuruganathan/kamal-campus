/**
 * Discussion entre amis : signaler un message, bloquer un compte (outils/sql/moderation_discussion.sql).
 * Logique sans dépendance (testée dans moderation.test.js) ; les appels Supabase sont dans src/cloud/moderation.js.
 */
import { fonctionAbsente } from '../compte/index.js';

/** Motifs proposés quand on signale un message. */
export const MOTIFS = [
  'Insulte ou moquerie',
  'Harcèlement ou menace',
  'Contenu choquant',
  'Arnaque ou lien suspect',
  'Autre',
];

export const MESSAGE_NON_ACTIVE = 'Cette fonction n’est pas encore activée. Réessaie plus tard.';
export const MESSAGE_SIGNALE = 'Merci, ton signalement a été envoyé : nous allons le vérifier. Tu peux aussi bloquer ce compte.';

/** Texte de la confirmation avant de bloquer. */
export function texteConfirmationBlocage(pseudo) {
  const p = String(pseudo ?? '').trim() || 'cette personne';
  return `Vous ne serez plus amis, et ${p} ne pourra plus t’écrire ni t’envoyer de demande d’ami. Tu pourras la débloquer depuis l’écran Amis.`;
}

/** Motif valide (un des motifs proposés) ? */
export function motifValide(motif) {
  return MOTIFS.includes(motif);
}

/** Erreur Supabase → message lisible pour l'élève. */
export function messageErreurModeration(error) {
  if (!error) return '';
  if (fonctionAbsente(error) || ['PGRST205', '42P01'].includes(String(error.code || ''))) return MESSAGE_NON_ACTIVE;
  if (/fetch|network|timeout/i.test(String(error.message || ''))) return 'Pas de connexion Internet : réessaie quand la connexion sera revenue.';
  return 'Ça n’a pas marché. Réessaie plus tard.';
}

/**
 * Filtre de mots grossiers (règle 1.2 de l'App Store) : mots entiers, sans tenir compte des majuscules,
 * des accents ni des lettres répétées (« connnard »). Liste volontairement courte : des insultes sans
 * autre sens courant, pour ne jamais bloquer un message normal.
 */
const GROSSIERS = [
  'connard', 'connards', 'connasse', 'connasses', 'conne', 'connes', 'con', 'cons',
  'salope', 'salopes', 'salaud', 'salauds', 'pute', 'putes', 'putain', 'enculé', 'enculés', 'enculer',
  'encule', 'fdp', 'ntm', 'nique', 'niquer', 'niquetamere', 'batard', 'batards', 'bâtard', 'bâtards',
  'merde', 'merdes', 'chier', 'emmerde', 'emmerder', 'pd', 'pédé', 'pédés', 'tapette', 'gouine',
  'abruti', 'abrutis', 'abrutie', 'débile', 'débiles', 'crétin', 'crétins', 'crétine', 'bouffon', 'bouffonne',
  'ta gueule', 'ferme ta gueule', 'fils de pute', 'va te faire', 'nique ta mère', 'ta mère la',
  'fuck', 'fucking', 'shit', 'bitch', 'asshole', 'motherfucker', 'bastard', 'dick',
  'hurensohn', 'scheiße', 'scheisse', 'puta', 'gilipollas', 'cabrón', 'cabron', 'stronzo', 'vaffanculo',
];

const sansAccents = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// « connnnard » → « connard » (au plus 2 lettres identiques de suite)
const reduire = (t) => t.replace(/(.)\1{2,}/g, '$1$1');
const MOTIFS_GROSSIERS = [...new Set(GROSSIERS.map((m) => sansAccents(m)))]
  .map((m) => new RegExp(`(^|[^a-z0-9])(${m.replace(/ /g, '\\s+')})(?=$|[^a-z0-9])`, 'g'));

/** Vrai si le texte contient un mot grossier de la liste. */
export function contientGrossierete(texte) {
  const t = reduire(sansAccents(texte));
  return MOTIFS_GROSSIERS.some((re) => { re.lastIndex = 0; return re.test(t); });
}

/** Texte affiché avec les mots grossiers remplacés par des étoiles (même longueur). */
export function masquerGrossieretes(texte) {
  const original = String(texte ?? '');
  const t = sansAccents(original);
  // Sans lettres répétées réduites, pour garder les positions du texte d'origine (NFD retiré : même longueur
  // pour les lettres accentuées courantes du français).
  if (t.length !== original.length) return contientGrossierete(original) ? original.replace(/\S/g, '*') : original;
  const caches = new Array(original.length).fill(false);
  for (const re of MOTIFS_GROSSIERS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) {
      const debut = m.index + m[1].length;
      for (let i = debut; i < debut + m[2].length; i += 1) caches[i] = true;
      re.lastIndex = debut + m[2].length;
    }
  }
  const masque = [...original].map((c, i) => (caches[i] && /\S/.test(c) ? '*' : c)).join('');
  return contientGrossierete(masque) ? masque.replace(/\S/g, '*') : masque;
}

export const MESSAGE_GROSSIER = 'Ton message contient un mot grossier : reformule-le avant de l’envoyer.';
