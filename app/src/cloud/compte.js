// Suppression du compte connecté (outils/sql/suppression_compte.sql) — exigée par l'App Store et Google Play.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { messageErreurSuppression, cleProgressionLocale } from '../../lib/compte';

/**
 * Supprime le compte sur le serveur, puis efface la progression gardée sur cet appareil et ferme la session.
 * Renvoie { ok: true } ou { ok: false, message } (rien n'est effacé en local si le serveur a refusé).
 */
export async function supprimerMonCompte(userId) {
  let error = null;
  try {
    ({ error } = await supabase.rpc('supprimer_mon_compte'));
  } catch (e) {
    error = e || { message: 'network' };
  }
  if (error) return { ok: false, message: messageErreurSuppression(error) };
  try {
    if (userId) await AsyncStorage.removeItem(cleProgressionLocale(userId));
  } catch {
    // stockage local indisponible : la session est fermée quand même
  }
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // le compte n'existe plus : la session locale disparaît de toute façon
  }
  return { ok: true };
}
