/**
 * Contexte de progression — l'état « niveau / XP / stats » partagé par l'app.
 *
 * Le provider charge le profil au démarrage, l'expose à toute l'application, et
 * fournit `enregistrerResultat` que l'écran de QCM appelle en fin de session.
 * Cette fonction renvoie de quoi afficher un retour immédiat (points gagnés,
 * montée de niveau).
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  pointsSession,
  meilleureSerie as calcSerie,
  niveauPourXp,
} from '../../lib/progression';
import { badgesNouveaux } from '../../lib/badges';
import { planifier as planifierSrs } from '../../lib/srs';
import { ajouterXp as ligueAjouterXp } from '../../lib/ligue';
import { appliquerXpJour, dateLocale } from '../../lib/serie';
import { majErreurs } from '../../lib/erreurs';
import { noter as noterCarnet, resultatsQcm, cleExo, depuisAnciennesErreurs, noterMaitriseesDuJour } from '../../lib/carnet';
import { xpDictee, noterDictee } from '../../lib/dictee';
import { enregistrerPartie as enregistrerPartieCalcul, xpPartie as xpPartieCalcul, choisirDifficulte as choisirDifficulteCalc } from '../../lib/calculMental';
import { noter as noterOrtho, terminerSerie as finSerieOrtho, xpSerie as xpSerieOrtho, choisirDifficulte as choisirDifficulteOrtho } from '../../lib/orthographe';
import { noter as noterConj, terminerSerie as finSerieConj, xpSerie as xpSerieConj, choisirDifficulte as choisirDifficulteConj } from '../../lib/conjugaison';
import { noter as noterVoca, terminerSerie as finSerieVoca, xpSerie as xpSerieVoca, choisirLangue as choisirLangueVoca, choisirDifficulte as choisirDifficulteVoca } from '../../lib/vocabulaire';
import { compterSemaine, appliquerBonusSemaine } from '../../lib/defisSemaine';
import { noterActiviteVacances } from '../../lib/vacances';
import { xpEpreuve, meilleureNote, ajouterEpreuve } from '../../lib/epreuve';
import { chargerProfil, sauverProfil, effacerProfil, profilVide, synchroniser, definirUtilisateur } from './stockage';
import { useAuth } from '../cloud/AuthContexte';
import { resynchroniserSiPermis } from '../notifications';
import { definirVitesseParole, definirVoix } from '../parole';
import { noterQcmPourDevoirs, noterExercicePourDevoirs } from '../cloud/enseignant';

const MAX_HISTORIQUE = 30;
const XP_PAR_CARTE_CONNUE = 3; // les flashcards rapportent moins qu'un QCM
const XP_ENIGME = { facile: 8, moyen: 12, difficile: 18 };
const XP_EXERCICE = 5; // par exercice réussi, une seule fois par exercice

const ProgressionContexte = createContext(null);

/** Carnet d'erreurs du profil (repris de l'ancienne réserve d'erreurs la première fois). */
function carnetDe(p, jour) {
  return Array.isArray(p.carnet) ? p.carnet : depuisAnciennesErreurs(p.erreurs, jour);
}

/** Applique un gain d'XP à l'état « jour / série » d'un profil. */
function calculerSerie(profilBase, points) {
  return appliquerXpJour(
    {
      objectifQuotidien: profilBase.objectifQuotidien,
      jourCourant: profilBase.jourCourant,
      xpDuJour: profilBase.xpDuJour,
      serieJours: profilBase.serieJours,
      dernierJourValide: profilBase.dernierJourValide,
      meilleureSerieJours: profilBase.meilleureSerieJours,
    },
    points,
    dateLocale(new Date()),
  );
}

export function ProgressionProvider({ children }) {
  const [profil, setProfil] = useState(profilVide());
  const [charge, setCharge] = useState(false);
  const { utilisateur } = useAuth();
  const idUtilisateur = utilisateur?.id ?? null;

  useEffect(() => {
    let vivant = true;
    definirUtilisateur(idUtilisateur);

    const appliquer = (p) => {
      if (!vivant || !p) return;
      setProfil(p);
      setCharge(true);
      // Restaure le planning / rappel après un redémarrage de l'OS (sans
      // demander de permission : ne fait rien si elle n'est pas déjà accordée).
      resynchroniserSiPermis(p);
      definirVitesseParole(p.vitesseParole);
      definirVoix(p.voix);
    };

    // Filet anti-page-blanche : si la synchro cloud traine (reseau lent/coupe),
    // on affiche quand meme l'appli avec le profil local au bout de 8 s.
    const secours = setTimeout(() => { chargerProfil().then(appliquer); }, 8000);

    synchroniser()
      .then(appliquer)
      .catch(() => { chargerProfil().then(appliquer); })
      .finally(() => clearTimeout(secours));

    return () => {
      vivant = false;
      clearTimeout(secours);
    };
  }, [idUtilisateur]);

  // Garde la vitesse de lecture à voix haute alignée sur la préférence.
  useEffect(() => {
    definirVitesseParole(profil.vitesseParole);
  }, [profil.vitesseParole]);

  // Garde les voix préférées alignées sur la préférence.
  useEffect(() => {
    definirVoix(profil.voix);
  }, [profil.voix]);

  // Défis de la semaine : bonus d'XP versé une seule fois par défi réussi (lib/defisSemaine).
  useEffect(() => {
    if (!charge) return;
    const jour = dateLocale(new Date());
    setProfil((p) => {
      const suivant = appliquerBonusSemaine(p, jour);
      if (suivant === p) return p;
      sauverProfil(suivant);
      return suivant;
    });
  }, [profil, charge]);

  /**
   * Enregistre le résultat d'un QCM terminé et met à jour la progression.
   * @param {{questions, reponses, chapitreId?, titre?, matiere?}} arg
   * @returns {{points, justes, total, taux, sansFaute, serie,
   *            niveauAvant, niveauApres, monteeDeNiveau}}
   */
  const enregistrerResultat = useCallback(
    ({ questions = [], reponses = [], chapitreId = null, titre = 'QCM', matiere = null }) => {
      const res = pointsSession(questions, reponses);
      const serie = calcSerie(reponses);

      const niveauAvant = niveauPourXp(profil.xp).niveau;
      const niveauApres = niveauPourXp(profil.xp + res.points).niveau;

      const suivant = {
        ...profil,
        xp: profil.xp + res.points,
        xpParMatiere: { ...profil.xpParMatiere },
        qcmTermines: profil.qcmTermines + 1,
        reponsesJustes: profil.reponsesJustes + res.justes,
        reponsesTotal: profil.reponsesTotal + res.total,
        sansFautes: profil.sansFautes + (res.sansFaute ? 1 : 0),
        meilleureSerie: Math.max(profil.meilleureSerie, serie),
        chapitres: { ...profil.chapitres },
        historique: profil.historique,
      };

      if (matiere) {
        suivant.xpParMatiere[matiere] = (suivant.xpParMatiere[matiere] || 0) + res.points;
      }

      if (chapitreId) {
        const ancien = profil.chapitres[chapitreId] || { titre, meilleurScore: 0, tentatives: 0 };
        suivant.chapitres[chapitreId] = {
          titre: titre || ancien.titre,
          meilleurScore: Math.max(ancien.meilleurScore, res.taux),
          tentatives: ancien.tentatives + 1,
        };
        suivant.dernierChapitre = { id: chapitreId, titre: titre || ancien.titre };
      }

      suivant.historique = [
        {
          date: new Date().toISOString(),
          titre,
          justes: res.justes,
          total: res.total,
          points: res.points,
          matiere: matiere || null,
          ...(chapitreId ? { chapitreId } : {}),
        },
        ...profil.historique,
      ].slice(0, MAX_HISTORIQUE);

      // Série de jours / objectif quotidien.
      const s = calculerSerie(suivant, res.points);
      Object.assign(suivant, {
        jourCourant: s.jourCourant,
        xpDuJour: s.xpDuJour,
        serieJours: s.serieJours,
        dernierJourValide: s.dernierJourValide,
        meilleureSerieJours: s.meilleureSerieJours,
      });

      suivant.ligue = ligueAjouterXp(profil.ligue, res.points, dateLocale(new Date()));

      // Révision des erreurs : les questions ratées entrent en réserve,
      // les réussies en sortent (voir lib/erreurs).
      suivant.erreurs = majErreurs(profil.erreurs || [], questions, reponses, matiere);
      // Carnet d'erreurs : les questions ratées reviennent demain, puis dans 3 et 7 jours.
      const jour = dateLocale(new Date());
      const nc = noterCarnet(carnetDe(profil, jour), resultatsQcm(questions, reponses, { chapitreId, titre, matiere }), jour);
      suivant.carnet = nc.carnet;
      suivant.carnetMaitrisees = (profil.carnetMaitrisees || 0) + nc.maitrisees;
      suivant.carnetMaitriseesJours = noterMaitriseesDuJour(profil.carnetMaitriseesJours, jour, nc.maitrisees);
      // Défis de la semaine (QCM d'au moins 5 questions pour « ≥ 80 % » et « sans faute ») et révisions de vacances.
      const grand = res.total >= 5;
      suivant.semaine = compterSemaine(profil.semaine, jour, { qcm: res.total > 0 ? 1 : 0, qcm80: grand && res.taux >= 0.8 ? 1 : 0, sansFaute: grand && res.sansFaute ? 1 : 0 });
      if (profil.vacances) suivant.vacances = noterActiviteVacances(profil.vacances, { type: 'qcm', chapitreId, titre }, jour);

      setProfil(suivant);
      sauverProfil(suivant);
      // Devoir donné par un enseignant sur ce chapitre : le résultat lui est envoyé.
      if (chapitreId) noterQcmPourDevoirs(chapitreId, res.justes, res.total);

      return {
        ...res,
        serie,
        niveauAvant,
        niveauApres,
        monteeDeNiveau: niveauApres > niveauAvant,
        badgesGagnes: badgesNouveaux(profil, suivant),
        serieJour: {
          atteint: s.objectifAtteintMaintenant,
          serie: s.serieJours,
          xpDuJour: s.xpDuJour,
          objectif: s.objectifQuotidien,
        },
      };
    },
    [profil],
  );

  /**
   * Enregistre une session de flashcards (auto-évaluation « je savais »).
   * @param {{connues, total, chapitreId?, titre?, matiere?}} arg
   * @returns {{points, connues, total, niveauAvant, niveauApres,
   *            monteeDeNiveau, badgesGagnes}}
   */
  const enregistrerFlashcards = useCallback(
    ({ connues = 0, total = 0, titre = 'Cartes de révision', matiere = null, chapitreId = null }) => {
      const points = connues * XP_PAR_CARTE_CONNUE;
      const niveauAvant = niveauPourXp(profil.xp).niveau;
      const niveauApres = niveauPourXp(profil.xp + points).niveau;

      const suivant = {
        ...profil,
        xp: profil.xp + points,
        xpParMatiere: { ...profil.xpParMatiere },
        flashcardsRevues: (profil.flashcardsRevues || 0) + total,
        flashcardsConnues: (profil.flashcardsConnues || 0) + connues,
      };
      if (matiere && points > 0) {
        suivant.xpParMatiere[matiere] = (suivant.xpParMatiere[matiere] || 0) + points;
      }
      suivant.historique = [
        {
          date: new Date().toISOString(),
          titre: `Cartes — ${titre}`,
          justes: connues,
          total,
          points,
          matiere: matiere || null,
          ...(chapitreId ? { chapitreId } : {}),
        },
        ...profil.historique,
      ].slice(0, MAX_HISTORIQUE);

      const s = calculerSerie(suivant, points);
      Object.assign(suivant, {
        jourCourant: s.jourCourant,
        xpDuJour: s.xpDuJour,
        serieJours: s.serieJours,
        dernierJourValide: s.dernierJourValide,
        meilleureSerieJours: s.meilleureSerieJours,
      });

      suivant.ligue = ligueAjouterXp(profil.ligue, points, dateLocale(new Date()));

      setProfil(suivant);
      sauverProfil(suivant);

      return {
        points,
        connues,
        total,
        niveauAvant,
        niveauApres,
        monteeDeNiveau: niveauApres > niveauAvant,
        badgesGagnes: badgesNouveaux(profil, suivant),
        serieJour: {
          atteint: s.objectifAtteintMaintenant,
          serie: s.serieJours,
          xpDuJour: s.xpDuJour,
          objectif: s.objectifQuotidien,
        },
      };
    },
    [profil],
  );

  /**
   * Enregistre une énigme tentée. Rapporte de l'XP seulement si réussie.
   * @param {{difficulte?, reussi, titre?}} arg
   */
  const enregistrerEnigme = useCallback(({ difficulte = 'moyen', reussi = false, titre = 'Énigme' }) => {
    const points = reussi ? (XP_ENIGME[difficulte] ?? 10) : 0;
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;

    const suivant = {
      ...profil,
      xp: profil.xp + points,
      enigmesResolues: (profil.enigmesResolues || 0) + (reussi ? 1 : 0),
      semaine: compterSemaine(profil.semaine, dateLocale(new Date()), { enigmes: reussi ? 1 : 0 }),
    };
    if (reussi) {
      suivant.historique = [
        { date: new Date().toISOString(), titre, justes: 1, total: 1, points, matiere: null },
        ...profil.historique,
      ].slice(0, MAX_HISTORIQUE);
    }

    const s = calculerSerie(suivant, points);
    Object.assign(suivant, {
      jourCourant: s.jourCourant,
      xpDuJour: s.xpDuJour,
      serieJours: s.serieJours,
      dernierJourValide: s.dernierJourValide,
      meilleureSerieJours: s.meilleureSerieJours,
    });

    suivant.ligue = ligueAjouterXp(profil.ligue, points, dateLocale(new Date()));

    setProfil(suivant);
    sauverProfil(suivant);

    return {
      points,
      niveauAvant,
      niveauApres,
      monteeDeNiveau: niveauApres > niveauAvant,
      badgesGagnes: badgesNouveaux(profil, suivant),
      serieJour: { atteint: s.objectifAtteintMaintenant, serie: s.serieJours, objectif: s.objectifQuotidien },
    };
  }, [profil]);

  /**
   * Enregistre un exercice réussi (écran Exercices). Rapporte XP_EXERCICE la
   * première fois seulement ; l'exercice est mémorisé dans `exosReussis`.
   * @param {{chapitreId, exoId, matiere?}} arg
   * @returns {{points, deja, monteeDeNiveau, niveauApres}}
   */
  const enregistrerExercice = useCallback(({ chapitreId, exoId, matiere = null }) => {
    const deja = ((profil.exosReussis || {})[chapitreId] || []).includes(exoId);
    const points = deja || !chapitreId || exoId == null ? 0 : XP_EXERCICE;
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    if (points > 0) {
      // Mise à jour fonctionnelle : deux appels rapprochés ne comptent qu'une fois.
      setProfil((p) => {
        const liste = (p.exosReussis || {})[chapitreId] || [];
        if (liste.includes(exoId)) return p;
        const suivant = {
          ...p,
          xp: p.xp + points,
          xpParMatiere: { ...p.xpParMatiere },
          exosReussis: { ...(p.exosReussis || {}), [chapitreId]: [...liste, exoId] },
        };
        if (matiere) suivant.xpParMatiere[matiere] = (suivant.xpParMatiere[matiere] || 0) + points;
        const s = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: s.jourCourant,
          xpDuJour: s.xpDuJour,
          serieJours: s.serieJours,
          dernierJourValide: s.dernierJourValide,
          meilleureSerieJours: s.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, dateLocale(new Date()));
        suivant.semaine = compterSemaine(p.semaine, dateLocale(new Date()), { exos: 1 });
        if (p.vacances) suivant.vacances = noterActiviteVacances(p.vacances, { type: 'exo', chapitreId }, dateLocale(new Date()));
        sauverProfil(suivant);
        return suivant;
      });
    }
    return { points, deja, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /**
   * Enregistre une dictée corrigée (écran Dictées). XP = la note arrondie, mais seulement
   * ce qui dépasse la meilleure note déjà obtenue à cette dictée (refaire une dictée
   * rapporte de l'XP si l'on progresse). Suivi dans `profil.dictees[id]`.
   * @param {{id, titre, note, matiere?}} arg
   * @returns {{points, meilleureAvant, monteeDeNiveau, niveauApres}}
   */
  const enregistrerDictee = useCallback(({ id, titre, note, matiere = 'francais' }) => {
    const meilleureAvant = (profil.dictees || {})[id]?.meilleure ?? null;
    const points = xpDictee(note, meilleureAvant);
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    setProfil((p) => {
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        dictees: noterDictee(p.dictees, id, note, dateLocale(new Date())),
        semaine: compterSemaine(p.semaine, dateLocale(new Date()), { dictees: 1 }),
        historique: [
          { date: new Date().toISOString(), titre: `Dictée : ${titre}`, justes: note, total: 10, points, matiere },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        suivant.xpParMatiere[matiere] = (suivant.xpParMatiere[matiere] || 0) + points;
        const s = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: s.jourCourant,
          xpDuJour: s.xpDuJour,
          serieJours: s.serieJours,
          dernierJourValide: s.dernierJourValide,
          meilleureSerieJours: s.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, dateLocale(new Date()));
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, meilleureAvant, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /**
   * Enregistre une épreuve passée en conditions réelles (écran Epreuve) : historique
   * `profil.epreuves` (30 au plus) et XP (voir xpEpreuve : participation + note la
   * première fois, puis seulement le progrès ; rien si l'épreuve a été bâclée).
   * @param {{entree: object, tempsMs: number, dureeMs: number}} arg
   * @returns {{points, meilleureAvant, niveauApres, monteeDeNiveau}}
   */
  const enregistrerEpreuve = useCallback(({ entree, tempsMs, dureeMs }) => {
    const meilleureAvant = meilleureNote(profil.epreuves, entree.sujetId);
    const points = xpEpreuve({ note20: entree.note20, meilleureAvant, tempsMs, dureeMs });
    const matiere = entree.matiere || null;
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    setProfil((p) => {
      if ((p.epreuves || []).some((e) => e && e.id === entree.id)) return p; // déjà enregistrée
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        epreuves: ajouterEpreuve(p.epreuves, { ...entree, xp: points }),
        historique: [
          { date: new Date().toISOString(), titre: `Épreuve : ${entree.titre}`, justes: entree.note20, total: 20, points, matiere },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        if (matiere) suivant.xpParMatiere[matiere] = (suivant.xpParMatiere[matiere] || 0) + points;
        const s = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: s.jourCourant,
          xpDuJour: s.xpDuJour,
          serieJours: s.serieJours,
          dernierJourValide: s.dernierJourValide,
          meilleureSerieJours: s.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, dateLocale(new Date()));
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, meilleureAvant, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /**
   * Note un exercice (réussi ou raté) dans le carnet d'erreurs.
   * @param {{chapitreId, exoId, juste, titre?, matiere?}} arg
   */
  const noterExerciceCarnet = useCallback(({ chapitreId, exoId, juste, titre = null, matiere = null }) => {
    if (!chapitreId || exoId == null || typeof juste !== 'boolean') return;
    noterExercicePourDevoirs(chapitreId, String(exoId), juste); // devoir « exercices » éventuel
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const avant = carnetDe(p, jour);
      const cle = cleExo(chapitreId, exoId);
      // Rien à faire : réussite d'un exercice absent du carnet.
      if (juste && !avant.some((e) => e.cle === cle)) return p;
      const nc = noterCarnet(avant, [{ cle, juste, infos: { type: 'exo', chapitreId, exoId: String(exoId), titre, matiere } }], jour);
      const suivant = {
        ...p,
        carnet: nc.carnet,
        carnetMaitrisees: (p.carnetMaitrisees || 0) + nc.maitrisees,
        carnetMaitriseesJours: noterMaitriseesDuJour(p.carnetMaitriseesJours, jour, nc.maitrisees),
      };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  const reinitialiser = useCallback(() => {
    const vide = profilVide();
    setProfil(vide);
    effacerProfil();
  }, []);

  /** Ajoute ou retire un chapitre des favoris. */
  const basculerFavori = useCallback((chapId) => {
    setProfil((p) => {
      const set = new Set(p.favoris || []);
      if (set.has(chapId)) set.delete(chapId); else set.add(chapId);
      const suivant = { ...p, favoris: [...set] };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Met à jour un ou plusieurs réglages du profil (objectif, prénom, rappel…). */
  const definirReglages = useCallback((changements) => {
    setProfil((p) => {
      const suivant = { ...p, ...changements };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Chasse aux fautes : une réponse (progression de la règle, phrases récentes). */
  const noterOrthographe = useCallback(({ regleId, phraseId, juste, rapide = false }) => {
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = { ...p, orthographe: noterOrtho(p.orthographe, { regleId, phraseId, juste, jour, rapide }) };
      if (juste) suivant.semaine = compterSemaine(p.semaine, jour, { orthoJustes: 1 }); // défi de la semaine
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Chasse aux fautes : niveau choisi (débutant, intermédiaire, expert), synchronisé entre appareils. */
  const choisirDifficulteOrthographe = useCallback((difficulte) => {
    setProfil((p) => {
      const suivant = { ...p, orthographe: choisirDifficulteOrtho(p.orthographe, difficulte) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Chasse aux fautes : fin d'une série (XP par bonne réponse : 2, 3 ou 4 selon le niveau ; +5 si sans faute). */
  const terminerSerieOrthographe = useCallback(({ justes, total, difficulte = 'debutant' }) => {
    const points = xpSerieOrtho(justes, total, difficulte);
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        orthographe: finSerieOrtho(p.orthographe),
        semaine: compterSemaine(p.semaine, jour, { orthographe: 1, orthoParfaite: total >= 5 && justes === total ? 1 : 0 }),
        historique: [
          { date: new Date().toISOString(), titre: 'Chasse aux fautes', justes, total, points, matiere: 'francais' },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        suivant.xpParMatiere.francais = (suivant.xpParMatiere.francais || 0) + points;
        const se = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: se.jourCourant,
          xpDuJour: se.xpDuJour,
          serieJours: se.serieJours,
          dernierJourValide: se.dernierJourValide,
          meilleureSerieJours: se.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, jour);
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /** Calcul mental : niveau choisi (débutant, intermédiaire, expert), synchronisé entre appareils. */
  const choisirDifficulteCalcul = useCallback((difficulte) => {
    setProfil((p) => {
      const suivant = { ...p, calculMental: choisirDifficulteCalc(p.calculMental, difficulte) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /**
   * Calcul mental : fin d'une partie (série de 10 ou 60 secondes) → XP, record, historique.
   * @returns {{ points, nouveauRecord, ancien, niveauApres, monteeDeNiveau }}
   */
  const terminerCalculMental = useCallback(({ classe, difficulte, mode, justes, total, temps }) => {
    const points = xpPartieCalcul({ mode, difficulte, justes, total });
    const date = new Date().toISOString();
    const partie = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, date, classe, difficulte, mode, justes, total, temps, points };
    const { nouveauRecord, ancien } = enregistrerPartieCalcul(profil.calculMental, partie);
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        calculMental: enregistrerPartieCalcul(p.calculMental, partie).etat,
        semaine: compterSemaine(p.semaine, jour, { calcul: 1 }),
        historique: [
          { date, titre: 'Calcul mental', justes, total, points, matiere: 'mathematiques' },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        suivant.xpParMatiere.mathematiques = (suivant.xpParMatiere.mathematiques || 0) + points;
        const se = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: se.jourCourant,
          xpDuJour: se.xpDuJour,
          serieJours: se.serieJours,
          dernierJourValide: se.dernierJourValide,
          meilleureSerieJours: se.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, jour);
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, nouveauRecord, ancien, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /** Conjugaison éclair : une réponse (progression du temps, questions à revoir). */
  const noterConjugaison = useCallback(({ cle, temps, juste }) => {
    setProfil((p) => {
      const suivant = { ...p, conjugaison: noterConj(p.conjugaison, { cle, temps, juste }) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Conjugaison éclair : niveau choisi (débutant, intermédiaire, expert), synchronisé entre appareils. */
  const choisirDifficulteConjugaison = useCallback((difficulte) => {
    setProfil((p) => {
      const suivant = { ...p, conjugaison: choisirDifficulteConj(p.conjugaison, difficulte) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Conjugaison éclair : fin d'une série (XP comme la chasse aux fautes ; record du mode chrono si 10/10). */
  const terminerSerieConjugaison = useCallback(({ justes, total, difficulte = 'debutant', chronoMs = null }) => {
    const points = xpSerieConj(justes, total, difficulte);
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    const { record } = finSerieConj(profil.conjugaison, { justes, total, difficulte, chronoMs });
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        conjugaison: finSerieConj(p.conjugaison, { justes, total, difficulte, chronoMs }).etat,
        semaine: compterSemaine(p.semaine, jour, { conjugaison: 1 }),
        historique: [
          { date: new Date().toISOString(), titre: 'Conjugaison éclair', justes, total, points, matiere: 'francais' },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        suivant.xpParMatiere.francais = (suivant.xpParMatiere.francais || 0) + points;
        const se = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: se.jourCourant,
          xpDuJour: se.xpDuJour,
          serieJours: se.serieJours,
          dernierJourValide: se.dernierJourValide,
          meilleureSerieJours: se.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, jour);
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, niveauApres, monteeDeNiveau: niveauApres > niveauAvant, record };
  }, [profil]);

  /** Vocabulaire : une réponse (révision espacée du mot). */
  const noterVocabulaire = useCallback(({ motId, juste }) => {
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = { ...p, vocabulaire: noterVoca(p.vocabulaire, { motId, juste, jour }) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Vocabulaire : langue et/ou niveau choisis (synchronisés entre appareils). */
  const reglerVocabulaire = useCallback(({ langue = null, difficulte = null }) => {
    setProfil((p) => {
      let v = p.vocabulaire;
      if (langue) v = choisirLangueVoca(v, langue);
      if (difficulte) v = choisirDifficulteVoca(v, difficulte);
      const suivant = { ...p, vocabulaire: v };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Vocabulaire : fin d'une série (XP par bonne réponse : 2, 3 ou 4 selon le niveau ; +5 si sans faute). */
  const terminerSerieVocabulaire = useCallback(({ langue, theme = null, titre = 'Vocabulaire', justes, total, difficulte = 'debutant' }) => {
    const points = xpSerieVoca(justes, total, difficulte);
    const niveauAvant = niveauPourXp(profil.xp).niveau;
    const niveauApres = niveauPourXp(profil.xp + points).niveau;
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const suivant = {
        ...p,
        xp: p.xp + points,
        xpParMatiere: { ...p.xpParMatiere },
        vocabulaire: finSerieVoca(p.vocabulaire, { langue, theme, difficulte, justes, total, points }),
        historique: [
          { date: new Date().toISOString(), titre, justes, total, points, matiere: langue },
          ...(p.historique || []),
        ].slice(0, MAX_HISTORIQUE),
      };
      if (points > 0) {
        suivant.xpParMatiere[langue] = (suivant.xpParMatiere[langue] || 0) + points;
        const se = calculerSerie(suivant, points);
        Object.assign(suivant, {
          jourCourant: se.jourCourant,
          xpDuJour: se.xpDuJour,
          serieJours: se.serieJours,
          dernierJourValide: se.dernierJourValide,
          meilleureSerieJours: se.meilleureSerieJours,
        });
        suivant.ligue = ligueAjouterXp(p.ligue, points, jour);
      }
      sauverProfil(suivant);
      return suivant;
    });
    return { points, niveauApres, monteeDeNiveau: niveauApres > niveauAvant };
  }, [profil]);

  /** Enregistre le jugement d'une carte pour la répétition espacée. */
  const noterCarteSrs = useCallback((cle, su) => {
    setProfil((p) => {
      const jour = dateLocale(new Date());
      const srs = { ...(p.srs || {}) };
      srs[cle] = planifierSrs(srs[cle], su, jour);
      const suivant = { ...p, srs, semaine: compterSemaine(p.semaine, jour, { cartes: 1 }) };
      sauverProfil(suivant);
      return suivant;
    });
  }, []);

  /** Termine l'onboarding : prénom, niveau par défaut, objectif quotidien, planning. */
  const terminerOnboarding = useCallback(({ prenom = '', niveau = null, objectif = 50, planning = [] }) => {
    definirReglages({
      onboardingFait: true,
      prenom: prenom.trim(),
      niveauParDefaut: niveau,
      objectifQuotidien: objectif,
      planning: Array.isArray(planning) ? planning : [],
    });
  }, [definirReglages]);

  return (
    <ProgressionContexte.Provider
      value={{
        profil, charge, enregistrerResultat, enregistrerFlashcards, enregistrerEnigme, enregistrerExercice,
        enregistrerDictee, enregistrerEpreuve, noterExerciceCarnet, noterOrthographe, terminerSerieOrthographe, choisirDifficulteOrthographe, terminerCalculMental, choisirDifficulteCalcul,
        noterConjugaison, terminerSerieConjugaison, choisirDifficulteConjugaison,
        noterVocabulaire, reglerVocabulaire, terminerSerieVocabulaire, reinitialiser, definirReglages, terminerOnboarding, basculerFavori, noterCarteSrs,
      }}
    >
      {children}
    </ProgressionContexte.Provider>
  );
}

/** Hook d'accès à la progression. */
export function useProgression() {
  const ctx = useContext(ProgressionContexte);
  if (!ctx) {
    // Filet de sécurité : hors provider, on renvoie un état neutre inerte.
    return {
      profil: profilVide(),
      charge: false,
      enregistrerResultat: () => ({
        points: 0, justes: 0, total: 0, taux: 0, sansFaute: false,
        serie: 0, niveauAvant: 1, niveauApres: 1, monteeDeNiveau: false, badgesGagnes: [],
      }),
      enregistrerFlashcards: () => ({
        points: 0, connues: 0, total: 0,
        niveauAvant: 1, niveauApres: 1, monteeDeNiveau: false, badgesGagnes: [],
      }),
      enregistrerEnigme: () => ({
        points: 0, niveauAvant: 1, niveauApres: 1, monteeDeNiveau: false,
        badgesGagnes: [], serieJour: { atteint: false, serie: 0, objectif: 50 },
      }),
      enregistrerExercice: () => ({ points: 0, deja: false, niveauApres: 1, monteeDeNiveau: false }),
      enregistrerDictee: () => ({ points: 0, meilleureAvant: null, niveauApres: 1, monteeDeNiveau: false }),
      enregistrerEpreuve: () => ({ points: 0, meilleureAvant: null, niveauApres: 1, monteeDeNiveau: false }),
      noterExerciceCarnet: () => {},
      noterOrthographe: () => {},
      terminerSerieOrthographe: () => ({ points: 0, niveauApres: 1, monteeDeNiveau: false }),
      choisirDifficulteOrthographe: () => {},
      terminerCalculMental: () => ({ points: 0, nouveauRecord: false, ancien: undefined, niveauApres: 1, monteeDeNiveau: false }),
      choisirDifficulteCalcul: () => {},
      noterConjugaison: () => {},
      terminerSerieConjugaison: () => ({ points: 0, niveauApres: 1, monteeDeNiveau: false, record: false }),
      choisirDifficulteConjugaison: () => {},
      noterVocabulaire: () => {},
      reglerVocabulaire: () => {},
      terminerSerieVocabulaire: () => ({ points: 0, niveauApres: 1, monteeDeNiveau: false }),
      reinitialiser: () => {},
      definirReglages: () => {},
      terminerOnboarding: () => {},
      basculerFavori: () => {},
      noterCarteSrs: () => {},
    };
  }
  return ctx;
}
