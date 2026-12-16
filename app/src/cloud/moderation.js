// Signaler un message, bloquer / débloquer un compte (outils/sql/moderation_discussion.sql).
import { supabase } from './supabase';
import { motifValide, messageErreurModeration } from '../../lib/moderation';

const echec = (error) => Object.assign(new Error(messageErreurModeration(error)), { cause: error });

export async function signalerMessage(messageId, motif) {
  if (!motifValide(motif)) throw new Error('Choisis un motif.');
  const { error } = await supabase.rpc('signaler_message', { p_message: messageId, p_motif: motif });
  if (error) throw echec(error);
}

export async function bloquer(autreId) {
  const { error } = await supabase.rpc('bloquer_utilisateur', { p_autre: autreId });
  if (error) throw echec(error);
}

export async function debloquer(autreId) {
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from('blocages').delete().eq('bloqueur', u?.user?.id).eq('bloque', autreId);
  if (error) throw echec(error);
}

/** Comptes que j'ai bloqués : [{ id, pseudo, avatar }]. Liste vide si le SQL n'est pas encore exécuté. */
export async function listerBloques() {
  const { data, error } = await supabase.from('blocages').select('bloque').order('cree_le', { ascending: false });
  if (error) return [];
  const ids = (data ?? []).map((b) => b.bloque);
  if (!ids.length) return [];
  const { data: profils } = await supabase.from('profils_publics').select('id, pseudo, avatar').in('id', ids);
  const parId = new Map((profils ?? []).map((p) => [p.id, p]));
  return ids.map((id) => ({ id, pseudo: parId.get(id)?.pseudo ?? 'Compte', avatar: parId.get(id)?.avatar ?? '🎓' }));
}
