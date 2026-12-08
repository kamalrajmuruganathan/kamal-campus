-- Tableau de bord de Kamal (décembre 2026) — APPLIQUÉ le 08/12/2026. Relançable sans risque.
-- Seuls les comptes listés dans `administrateurs` peuvent l'ouvrir (écran « 📊 Tableau de bord » dans Ma progression).
-- Il ne montre que des TOTAUX (comptes, visites, chapitres ouverts…) et les signalements d'erreurs :
-- aucun e-mail, aucun pseudo, aucune progression d'élève.

create table if not exists public.administrateurs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.administrateurs enable row level security;
revoke all on public.administrateurs from anon, authenticated;

-- Compte de Kamal (kamalraj_28).
insert into public.administrateurs (user_id) values ('5160e931-1e8f-4b89-bb4c-0b21e66209c4')
on conflict do nothing;

create or replace function public.est_administrateur()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.administrateurs where user_id = auth.uid()) $$;

revoke execute on function public.est_administrateur() from public, anon;
grant execute on function public.est_administrateur() to authenticated;

create or replace function public.tableau_de_bord()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  resultat jsonb;
begin
  if not public.est_administrateur() then
    raise exception 'Tableau de bord réservé à l''administrateur.' using errcode = '42501';
  end if;

  with activite as (
    select u.id, u.created_at,
           greatest(u.last_sign_in_at, p.updated_at,
                    (select max(coalesce(s.refreshed_at::timestamptz, s.updated_at)) from auth.sessions s where s.user_id = u.id)) as vu
    from auth.users u
    left join public.profils p on p.user_id = u.id
  )
  select jsonb_build_object(
    'genere_le', now(),
    'comptes', (select jsonb_build_object(
        'total', count(*),
        'nouveaux_7j', count(*) filter (where created_at >= now() - interval '7 days'),
        'nouveaux_30j', count(*) filter (where created_at >= now() - interval '30 days'),
        'actifs_7j', count(*) filter (where vu >= now() - interval '7 days'),
        'actifs_30j', count(*) filter (where vu >= now() - interval '30 days'),
        'dernier_passage', max(vu)) from activite),
    'visites', (select coalesce(jsonb_agg(jsonb_build_object('jour', j.jour::date, 'nb', coalesce(v.nb, 0)) order by j.jour), '[]'::jsonb)
        from generate_series(aujourdhui - 29, aujourdhui, interval '1 day') as j(jour)
        left join (select jour, sum(nb) as nb from public.stats_usage where evenement = 'visite' group by jour) v
          on v.jour = j.jour::date),
    'ecrans', (select coalesce(jsonb_agg(jsonb_build_object('nom', detail, 'nb', total) order by total desc), '[]'::jsonb)
        from (select detail, sum(nb) as total from public.stats_usage
              where evenement = 'ecran' and jour >= aujourdhui - 29 group by detail order by total desc limit 10) e),
    'chapitres', (select coalesce(jsonb_agg(jsonb_build_object('id', detail, 'nb', total) order by total desc), '[]'::jsonb)
        from (select detail, sum(nb) as total from public.stats_usage
              where evenement = 'chapitre' and jour >= aujourdhui - 29 group by detail order by total desc limit 10) c),
    'signalements', jsonb_build_object(
        'ouverts', (select count(*) from public.signalements where not traite),
        'derniers', (select coalesce(jsonb_agg(jsonb_build_object(
              'cree_le', cree_le, 'chapitre_id', chapitre_id, 'type', type, 'cible', cible,
              'message', left(coalesce(message, ''), 300)) order by cree_le desc), '[]'::jsonb)
            from (select * from public.signalements where not traite order by cree_le desc limit 5) s)),
    'social', jsonb_build_object(
        'amities', (select count(*) from public.amities where statut = 'acceptee'),
        'defis_30j', (select count(*) from public.defis_amis where created_at >= now() - interval '30 days'),
        'classes', (select count(*) from public.classes_enseignant where not archivee),
        'eleves_en_classe', (select count(distinct eleve) from public.membres_classes),
        'liens_parents', (select count(*) from public.liens_parents)),
    'battement', (select jsonb_build_object('vu_le', vu_le, 'appels', appels) from public.battement where id = 1)
  ) into resultat;
  return resultat;
end;
$$;

revoke execute on function public.tableau_de_bord() from public, anon;
grant execute on function public.tableau_de_bord() to authenticated;
