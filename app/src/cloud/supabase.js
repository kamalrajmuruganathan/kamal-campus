/**
 * Client Supabase partagé (web + mobile).
 * Clé PUBLIQUE (publishable) : sans danger côté client, protégée par les
 * règles RLS posées sur la base. Ne JAMAIS mettre ici une clé sb_secret_.
 */
import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { analyserLienAuth } from '../../lib/motDePasse';

// Lu AVANT createClient : Supabase efface ensuite le jeton de l'adresse. Si l'élève arrive par le lien
// « Reset password » d'un e-mail (modèle sans code), l'appli lui demandera un nouveau mot de passe.
export const LIEN_AUTH = Platform.OS === 'web' && typeof window !== 'undefined' && window.location
  ? analyserLienAuth(`${window.location.search || ''}${window.location.hash || ''}`)
  : { recuperation: false, erreur: '' };

/** Adresse de retour des e-mails (lien) : la page actuelle de l'appli, sinon l'URL du site réglée dans Supabase. */
export function adresseRetour() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location) return undefined;
  return `${window.location.origin}${window.location.pathname}`;
}

const SUPABASE_URL = 'https://zxhxevucpuudknyfidla.supabase.co';
const SUPABASE_CLE_PUBLIQUE = 'sb_publishable_07OkmTas1JvRtODtJlWCzQ_uSX6Wre-';

export const supabase = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIQUE, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Sur le web, Supabase lit le lien de confirmation/redirection dans l'URL.
    detectSessionInUrl: Platform.OS === 'web',
  },
});
