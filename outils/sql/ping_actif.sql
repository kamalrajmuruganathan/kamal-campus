-- Garder le projet Supabase (offre gratuite) actif — APPLIQUÉ le 08/12/2026.
-- Supabase met en pause un projet « peu utilisé » sur 7 jours. L'ancien ping (select 'ok') ne lisait aucune
-- table et passait tous les 2 jours : le projet s'est mis en pause fin novembre malgré lui.
-- Désormais, chaque appel ÉCRIT une ligne (heure et nombre d'appels) : vraie activité de la base.
-- Appelé chaque jour par .github/workflows/supabase-actif.yml (clé publique).

create table if not exists public.battement (
  id smallint primary key default 1 check (id = 1),
  vu_le timestamptz not null default now(),
  appels bigint not null default 0
);
alter table public.battement enable row level security;
-- Aucune règle RLS : personne ne lit ni n'écrit la table directement, seule la fonction ping() y touche.

create or replace function public.ping()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  insert into public.battement (id, vu_le, appels) values (1, now(), 1)
  on conflict (id) do update set vu_le = now(), appels = public.battement.appels + 1;
  return 'ok';
end;
$$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
