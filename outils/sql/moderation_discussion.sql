-- Discussion entre amis : « Signaler » un message et « Bloquer » un compte (règle 1.2 de l'App Store :
-- toute appli avec des échanges entre utilisateurs doit permettre de signaler un contenu et de bloquer quelqu'un).
-- À exécuter une fois dans Supabase (SQL Editor). Relançable sans risque.

-- 1. Comptes bloqués : « bloqueur » ne veut plus rien recevoir de « bloque ».
create table if not exists public.blocages (
  bloqueur uuid not null references auth.users (id) on delete cascade,
  bloque   uuid not null references auth.users (id) on delete cascade,
  cree_le  timestamptz not null default now(),
  primary key (bloqueur, bloque),
  check (bloqueur <> bloque)
);
alter table public.blocages enable row level security;
drop policy if exists bl_lecture on public.blocages;
create policy bl_lecture on public.blocages for select to authenticated using (bloqueur = auth.uid());
drop policy if exists bl_suppression on public.blocages;
create policy bl_suppression on public.blocages for delete to authenticated using (bloqueur = auth.uid());
-- (l'ajout passe par la fonction bloquer_utilisateur, qui supprime aussi l'amitié)

-- Vrai si l'un des deux a bloqué l'autre (lit la table malgré la sécurité par ligne).
create or replace function public.blocage_entre(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocages
                 where (bloqueur = a and bloque = b) or (bloqueur = b and bloque = a));
$$;
revoke all on function public.blocage_entre(uuid, uuid) from public, anon;
grant execute on function public.blocage_entre(uuid, uuid) to authenticated;

-- 2. Un compte bloqué ne peut plus envoyer de message ni de demande d'ami.
drop policy if exists msg_insert on public.messages;
create policy msg_insert on public.messages for insert to authenticated with check (
  expediteur = auth.uid()
  and exists (select 1 from public.amities a where a.statut = 'acceptee' and (
        (a.demandeur = auth.uid() and a.destinataire = messages.destinataire)
     or (a.destinataire = auth.uid() and a.demandeur = messages.destinataire)))
  and not public.blocage_entre(auth.uid(), messages.destinataire)
);
drop policy if exists am_insert on public.amities;
create policy am_insert on public.amities for insert to authenticated with check (
  demandeur = auth.uid() and not public.blocage_entre(auth.uid(), destinataire)
);

-- 3. Bloquer / débloquer.
create or replace function public.bloquer_utilisateur(p_autre uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_autre is null or p_autre = auth.uid() then raise exception 'Compte invalide'; end if;
  insert into public.blocages (bloqueur, bloque) values (auth.uid(), p_autre) on conflict do nothing;
  delete from public.amities
   where (demandeur = auth.uid() and destinataire = p_autre) or (demandeur = p_autre and destinataire = auth.uid());
end $$;
revoke all on function public.bloquer_utilisateur(uuid) from public, anon;
grant execute on function public.bloquer_utilisateur(uuid) to authenticated;

-- 4. Messages signalés (lus par l'administrateur dans Table editor → messages_signales).
create table if not exists public.messages_signales (
  id          uuid primary key default gen_random_uuid(),
  signaleur   uuid not null references auth.users (id) on delete cascade,
  message_id  uuid,
  auteur      uuid,
  contenu     text,
  motif       text not null check (char_length(motif) between 1 and 500),
  cree_le     timestamptz not null default now(),
  traite      boolean not null default false
);
alter table public.messages_signales enable row level security;
-- Aucune politique : l'appli n'y lit ni n'y écrit directement (seulement par la fonction ci-dessous).

create or replace function public.signaler_message(p_message uuid, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into m from public.messages where id = p_message and destinataire = auth.uid();
  if not found then raise exception 'Message introuvable'; end if;
  if coalesce(btrim(p_motif), '') = '' then raise exception 'Motif vide'; end if;
  insert into public.messages_signales (signaleur, message_id, auteur, contenu, motif)
  values (auth.uid(), m.id, m.expediteur, m.contenu, left(btrim(p_motif), 500));
end $$;
revoke all on function public.signaler_message(uuid, text) from public, anon;
grant execute on function public.signaler_message(uuid, text) to authenticated;
