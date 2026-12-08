/**
 * Test de positionnement (logique pure, testable).
 *
 * En début d'année (ou avant de reprendre une matière), l'élève répond à environ 15 questions de QCM réparties
 * sur TOUS les chapitres de l'année, dans l'ordre du programme. Il peut répondre « Je ne sais pas » (on ne
 * devine pas). À la fin : chaque chapitre est « acquis », « fragile » ou « à travailler », et l'appli propose
 * ses chapitres prioritaires (à travailler d'abord, puis fragiles), dans l'ordre de l'année.
 */
import { creerAlea, melangerChoix } from '../examen/composer.js';

export const NB_QUESTIONS = 15;
export const MAX_PAR_CHAPITRE = 3;
export const MAX_HISTORIQUE = 10;
/** Réponse « Je ne sais pas ». */
export const NE_SAIT_PAS = -1;

/**
 * Combien de questions pour chaque chapitre (même ordre que `ids`) : 15 chapitres au plus, pris à
 * intervalles réguliers sur l'année ; s'il y en a moins, plusieurs questions par chapitre (3 au plus).
 * @returns {Array<{id, nb}>}
 */
export function repartir(ids, n = NB_QUESTIONS) {
  const liste = [...new Set((ids || []).filter(Boolean))];
  if (!liste.length || n <= 0) return [];
  if (liste.length >= n) {
    const pris = [];
    for (let i = 0; i < n; i++) pris.push(liste[Math.floor((i * liste.length) / n)]);
    return pris.map((id) => ({ id, nb: 1 }));
  }
  const base = Math.floor(n / liste.length);
  let reste = n - base * liste.length;
  return liste.map((id) => {
    const nb = Math.min(MAX_PAR_CHAPITRE, base + (reste > 0 ? 1 : 0));
    if (reste > 0) reste -= 1;
    return { id, nb };
  });
}

function questionValide(q) {
  return !!q && typeof q.enonce === 'string' && q.enonce.trim() !== ''
    && Array.isArray(q.choix) && q.choix.length >= 2
    && Number.isInteger(q.reponse) && q.reponse >= 0 && q.reponse < q.choix.length;
}

const cle = (q) => String(q.enonce).toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Compose le test. `chapitres` : [{ id, questions }] dans l'ordre de l'année ; `repartition` : sortie de
 * repartir(). Un chapitre sans assez de questions valides en donne moins (pas de doublon).
 * @returns {Array<{chapitreId, question}>} questions aux choix mélangés, dans l'ordre de l'année
 */
export function composerTest(chapitres, repartition, graine = 1) {
  const alea = creerAlea(graine);
  const parId = new Map((chapitres || []).map((c) => [c.id, c]));
  const vus = new Set();
  const sortie = [];
  for (const { id, nb } of repartition || []) {
    const c = parId.get(id);
    if (!c) continue;
    const reserve = (c.questions || []).filter(questionValide);
    // Mélange reproductible de la réserve du chapitre.
    for (let i = reserve.length - 1; i > 0; i--) {
      const j = Math.floor(alea() * (i + 1));
      [reserve[i], reserve[j]] = [reserve[j], reserve[i]];
    }
    let pris = 0;
    for (const q of reserve) {
      if (pris >= nb) break;
      if (vus.has(cle(q))) continue;
      vus.add(cle(q));
      sortie.push({ chapitreId: id, question: melangerChoix(q, alea) });
      pris += 1;
    }
  }
  return sortie;
}

/**
 * Bilan. `questions` : sortie de composerTest ; `reponses[i]` : indice choisi, ou NE_SAIT_PAS.
 * `ordre` : identifiants des chapitres dans l'ordre de l'année (pour trier les priorités).
 */
export function bilanTest(questions, reponses, ordre = []) {
  const rang = new Map(ordre.map((id, i) => [id, i]));
  const parChapitre = new Map();
  let justes = 0;
  (questions || []).forEach((q, i) => {
    const ok = reponses && reponses[i] === q.question.reponse;
    if (ok) justes += 1;
    const e = parChapitre.get(q.chapitreId) ?? { chapitreId: q.chapitreId, justes: 0, total: 0, neSaitPas: 0 };
    e.total += 1;
    if (ok) e.justes += 1;
    if (reponses && reponses[i] === NE_SAIT_PAS) e.neSaitPas += 1;
    parChapitre.set(q.chapitreId, e);
  });
  const chapitres = [...parChapitre.values()].map((e) => ({
    ...e,
    statut: e.justes === e.total ? 'acquis' : e.justes === 0 ? 'a_travailler' : 'fragile',
  }));
  const r = (id) => (rang.has(id) ? rang.get(id) : Number.MAX_SAFE_INTEGER);
  chapitres.sort((a, b) => r(a.chapitreId) - r(b.chapitreId));
  const priorites = [
    ...chapitres.filter((c) => c.statut === 'a_travailler'),
    ...chapitres.filter((c) => c.statut === 'fragile'),
  ].map((c) => c.chapitreId);
  const total = (questions || []).length;
  return {
    justes, total,
    pourcentage: total ? Math.round((justes / total) * 100) : 0,
    chapitres,
    priorites,
    acquis: chapitres.filter((c) => c.statut === 'acquis').map((c) => c.chapitreId),
  };
}

/** Message d'encouragement selon le pourcentage. */
export function messageBilan(pourcentage) {
  if (pourcentage >= 80) return 'Très bon départ ! Il te reste quelques points à consolider.';
  if (pourcentage >= 50) return 'Bonne base. Commence par les chapitres prioritaires ci-dessous.';
  return 'Pas d’inquiétude : ce test sert à savoir par où commencer. Suis les chapitres prioritaires dans l’ordre.';
}

/** Entrée d'historique gardée dans le profil (synchronisée). */
export function entreeHistorique({ id, date, niveau, parcours, bilan }) {
  return {
    id: String(id),
    date: String(date),
    niveau, parcours,
    justes: bilan.justes,
    total: bilan.total,
    priorites: bilan.priorites.slice(0, 15),
    acquis: bilan.acquis.slice(0, 15),
  };
}

/** Ajoute une entrée à l'historique (plus récent d'abord, MAX_HISTORIQUE au plus, sans doublon d'id). */
export function ajouterHistorique(liste, entree) {
  const autres = (Array.isArray(liste) ? liste : []).filter((e) => e && e.id !== entree.id);
  return [entree, ...autres].slice(0, MAX_HISTORIQUE);
}
