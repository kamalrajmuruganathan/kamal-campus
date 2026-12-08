/**
 * Contexte d'authentification (partagé web + mobile).
 * Suit la session Supabase et expose les actions inscription / connexion /
 * déconnexion. La session est stockée en local (AsyncStorage) : une fois
 * connecté, l'appli s'ouvre même hors ligne.
 *
 * Robustesse : au démarrage, si une session existe on la VALIDE côté serveur.
 * Un token invalide (compte supprimé / révoqué) renvoie proprement vers
 * l'écran de connexion ; une simple coupure réseau NE déconnecte PAS
 * (offline-first : on garde la session).
 */

import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, LIEN_AUTH, adresseRetour } from './supabase';

const AuthContexte = createContext(null);

/** Vrai si l'erreur getUser() indique un token invalide (et pas juste un souci réseau). */
function sessionInvalide(error) {
  if (!error) return false;
  const txt = ((error.message || '') + ' ' + (error.name || '')).toLowerCase();
  const reseau = /fetch|network|timeout|retryable|failed to fetch/.test(txt);
  if (reseau) return false;
  if (error.status === 401 || error.status === 403) return true;
  return /invalid|not exist|expired|revoked|jwt|sub claim|unauthorized/.test(txt);
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [recuperation, setRecuperation] = useState(false); // mot de passe oublié en cours
  // Arrivée par le LIEN de l'e-mail (et non le code) : session ouverte, nouveau mot de passe à choisir.
  const [lienRecuperation, setLienRecuperation] = useState(LIEN_AUTH.recuperation);
  const erreurLien = LIEN_AUTH.erreur;

  useEffect(() => {
    let actif = true;

    supabase.auth.getSession().then(async ({ data }) => {
      const s = data.session ?? null;
      if (s) {
        try {
          const { error } = await supabase.auth.getUser();
          if (sessionInvalide(error)) {
            try { await supabase.auth.signOut(); } catch {}
            if (actif) {
              setSession(null);
              setChargement(false);
            }
            return;
          }
        } catch {
          // Exception (hors ligne, etc.) : on garde la session locale.
        }
      }
      if (actif) {
        setSession(s);
        setChargement(false);
      }
    });

    const { data: abo } = supabase.auth.onAuthStateChange((evenement, s) => {
      if (evenement === 'PASSWORD_RECOVERY') setLienRecuperation(true);
      if (evenement === 'SIGNED_OUT') setLienRecuperation(false);
      setSession(s ?? null);
    });

    return () => {
      actif = false;
      abo.subscription.unsubscribe();
    };
  }, []);

  const sInscrire = (email, motDePasse) =>
    supabase.auth.signUp({ email, password: motDePasse });

  const seConnecter = (email, motDePasse) =>
    supabase.auth.signInWithPassword({ email, password: motDePasse });

  const seDeconnecter = () => supabase.auth.signOut();

  // ── Mot de passe oublié ──────────────────────────────────────────────────
  // 1. Supabase envoie un code provisoire par e-mail (modèle « Reset password », valable 10 min).
  //    Pas d'erreur si l'adresse est inconnue : on ne révèle pas qui a un compte.
  //    Si le modèle d'e-mail contient un lien (pas de code), il ramène sur cette page (si l'adresse est
  //    autorisée dans Supabase, sinon sur l'URL du site).
  const envoyerCodeOubli = (email) => {
    const retour = adresseRetour();
    return supabase.auth.resetPasswordForEmail(email, retour ? { redirectTo: retour } : undefined);
  };

  // Changer le mot de passe d'une session ouverte (Ma progression, ou arrivée par le lien de l'e-mail).
  const changerMotDePasse = async (nouveau) => {
    const { error } = await supabase.auth.updateUser({ password: nouveau });
    if (!error) setLienRecuperation(false);
    return { error: error ?? null };
  };

  // Lien de l'e-mail : l'élève préfère ne pas changer son mot de passe → on referme la session.
  const abandonnerLienRecuperation = async () => {
    setLienRecuperation(false);
    try { await supabase.auth.signOut(); } catch {}
  };

  // 2. Le code ouvre une session ; on change aussitôt le mot de passe. Pendant ce temps, `recuperation`
  //    garde l'écran de connexion affiché (sinon l'appli s'ouvrirait avant le nouveau mot de passe).
  const reinitialiserMotDePasse = async (email, code, nouveau) => {
    setRecuperation(true);
    try {
      const v = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (v.error) return { error: v.error };
      const u = await supabase.auth.updateUser({ password: nouveau });
      if (u.error) {
        // Mot de passe refusé : on referme la session ouverte par le code (il faudra un nouveau code).
        try { await supabase.auth.signOut(); } catch {}
        return { error: u.error };
      }
      return { error: null };
    } finally {
      setRecuperation(false);
    }
  };

  return (
    <AuthContexte.Provider
      value={{
        session,
        utilisateur: session?.user ?? null,
        chargement,
        sInscrire,
        seConnecter,
        seDeconnecter,
        envoyerCodeOubli,
        reinitialiserMotDePasse,
        recuperation,
        lienRecuperation,
        erreurLien,
        changerMotDePasse,
        abandonnerLienRecuperation,
      }}
    >
      {children}
    </AuthContexte.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContexte);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
