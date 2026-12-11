-- Suppression du compte depuis l'appli (décembre 2026) — À EXÉCUTER UNE FOIS par Kamal dans Supabase (SQL Editor).
-- Relançable sans risque.
--
-- Pourquoi : Apple (règle 5.1.1 v) et Google Play exigent qu'un compte créé dans l'appli puisse être
-- SUPPRIMÉ DEPUIS L'APPLI. Bouton : Ma progression → Compte → « 🗑️ Supprimer mon compte ».
-- Sans ce fichier, l'appli affiche « La suppression du compte n'est pas encore activée ».
--
-- Ce que fait supprimer_mon_compte() pour le compte CONNECTÉ (auth.uid()), et seulement lui :
--   - efface sa progression (profils), son profil public (pseudo, avatar, XP), ses amitiés, ses messages
--     (envoyés et reçus), ses défis entre amis, ses liens parent-enfant et codes parents ;
--   - le retire des classes qu'il a rejointes (pseudo + résultats) ; s'il est professeur, efface ses classes,
--     leurs devoirs et les résultats des élèves dans ces classes ;
--   - garde ses signalements d'erreurs (utiles pour corriger l'appli) mais les rend ANONYMES (user_id = null) ;
--   - supprime enfin le compte lui-même (auth.users : e-mail et mot de passe haché).
-- Les statistiques anonymes (stats_usage) ne contiennent aucun identifiant : rien à effacer.
-- Ne touche à aucune table thaayam_* ni g304_*.

create or replace function public.supprimer_mon_compte()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := auth.uid();
begin
  if moi is null then
    raise exception 'Connexion nécessaire.' using errcode = '42501';
  end if;

  -- Classes rejointes comme élève.
  delete from public.resultats_devoirs
    where membre in (select id from public.membres_classes where eleve = moi);
  delete from public.membres_classes where eleve = moi;

  -- Classes créées comme professeur (avec leurs devoirs et les résultats des élèves).
  delete from public.resultats_devoirs
    where devoir in (select d.id from public.devoirs_classes d
                     join public.classes_enseignant c on c.id = d.classe where c.enseignant = moi)
       or membre in (select m.id from public.membres_classes m
                     join public.classes_enseignant c on c.id = m.classe where c.enseignant = moi);
  delete from public.devoirs_classes
    where classe in (select id from public.classes_enseignant where enseignant = moi);
  delete from public.membres_classes
    where classe in (select id from public.classes_enseignant where enseignant = moi);
  delete from public.classes_enseignant where enseignant = moi;
  delete from public.essais_codes_classes where compte = moi;

  -- Espace parent.
  delete from public.codes_parents where enfant = moi;
  delete from public.liens_parents where parent = moi or enfant = moi;
  delete from public.essais_codes_parents where parent = moi;

  -- Amis, messages, défis.
  delete from public.messages where expediteur = moi or destinataire = moi;
  delete from public.defis_amis where createur = moi or adversaire = moi;
  delete from public.defis_participants
    where utilisateur = moi or defi in (select id from public.defis where createur = moi);
  delete from public.defis where createur = moi;
  delete from public.amities where demandeur = moi or destinataire = moi;

  -- Signalements gardés, mais anonymes.
  update public.signalements set user_id = null where user_id = moi;

  delete from public.administrateurs where user_id = moi;
  delete from public.profils_publics where id = moi;
  delete from public.profils where user_id = moi;

  -- Le compte lui-même (les sessions et identités d'auth sont effacées en cascade par Supabase).
  delete from auth.users where id = moi;
end;
$$;

revoke execute on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;

comment on function public.supprimer_mon_compte() is
  'Supprime le compte connecté et toutes ses données Kamal Campus (bouton « Supprimer mon compte »).';
