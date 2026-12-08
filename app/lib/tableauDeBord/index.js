/**
 * Tableau de bord de l'administrateur : mise en forme des totaux renvoyés par la fonction SQL
 * tableau_de_bord() (outils/sql/tableau_de_bord.sql). Sans réseau, testé à part.
 */

const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

/** « 2026-12-08 » → « mar. 8 » (lu sans décalage horaire). */
export function jourCourt(iso) {
  const [a, m, j] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!a || !m || !j) return '';
  const d = new Date(Date.UTC(a, m - 1, j));
  return `${JOURS_COURTS[d.getUTCDay()]} ${j}`;
}

/** Résumé des visites des 30 derniers jours : totaux 7 j / 7 j d'avant / 30 j, évolution en %, maximum. */
export function resumerVisites(visites) {
  const v = Array.isArray(visites) ? visites.map((x) => Math.max(0, Number(x && x.nb) || 0)) : [];
  const somme = (t) => t.reduce((s, n) => s + n, 0);
  const sept = somme(v.slice(-7));
  const avant = somme(v.slice(-14, -7));
  const evolution = avant > 0 ? Math.round(((sept - avant) / avant) * 100) : null;
  return { sept, avant, trente: somme(v), evolution, max: v.reduce((m, n) => Math.max(m, n), 0) };
}

/** « +25 % », « −10 % », « = » ou '' (pas de comparaison possible). */
export function texteEvolution(evolution) {
  if (evolution === null || evolution === undefined || Number.isNaN(evolution)) return '';
  if (evolution === 0) return '=';
  return `${evolution > 0 ? '+' : '−'}${Math.abs(evolution)} %`;
}

/** Hauteur d'une barre (0 à 1) ; une journée avec au moins une visite reste visible. */
export function hauteurBarre(nb, max) {
  if (!max || !nb) return 0;
  return Math.max(0.06, nb / max);
}

/** Depuis combien de temps (texte simple) : « il y a 3 h », « il y a 2 jours », « jamais ». */
export function depuis(iso, maintenant = new Date()) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return 'jamais';
  const minutes = Math.max(0, Math.round((maintenant.getTime() - t) / 60000));
  if (minutes < 2) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 48) return `il y a ${heures} h`;
  return `il y a ${Math.round(heures / 24)} jours`;
}

/** Le « ping » quotidien est-il passé depuis moins de 2 jours ? */
export function pingRecent(battement, maintenant = new Date()) {
  const t = Date.parse((battement && battement.vu_le) || '');
  return Number.isFinite(t) && maintenant.getTime() - t < 2 * 24 * 3600 * 1000;
}

/** Noms d'écrans lisibles (sinon le nom technique). */
const NOMS_ECRANS = {
  Accueil: 'Accueil', Chapitre: 'Fiche de chapitre', Qcm: 'QCM', Exercices: 'Exercices', Flashcards: 'Cartes',
  ListeChapitres: 'Liste des chapitres', Profil: 'Ma progression', Dictees: 'Dictées', Outils: 'Outils',
  ExamenSurMesure: 'Examen sur mesure', ModeExamen: 'Mode examen', ModeErreurs: 'Carnet d’erreurs',
  RevisionSRS: 'Révision des cartes', Defis: 'Défis', Amis: 'Amis', Sujets: 'Sujets', Epreuve: 'Épreuve',
  Recherche: 'Recherche', Positionnement: 'Test de positionnement',
};
export function nomEcran(nom) {
  return NOMS_ECRANS[nom] || String(nom || '');
}
