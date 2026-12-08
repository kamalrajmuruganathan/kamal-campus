// Tableau de bord de l'administrateur (outils/sql/tableau_de_bord.sql) : totaux seulement.
import { supabase } from './supabase';

/** Vrai si le compte connecté est administrateur. Jamais d'erreur (faux si hors ligne ou SQL absent). */
export async function estAdministrateur() {
  try {
    const { data, error } = await supabase.rpc('est_administrateur');
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Les totaux du tableau de bord ; lève une erreur lisible en cas d'échec. */
export async function chargerTableauDeBord() {
  const { data, error } = await supabase.rpc('tableau_de_bord');
  if (error) {
    const txt = String(error.message || '');
    if (/fetch|network/i.test(txt)) throw new Error('Pas de connexion Internet pour le moment.');
    throw new Error(txt || 'Tableau de bord indisponible.');
  }
  return data;
}
