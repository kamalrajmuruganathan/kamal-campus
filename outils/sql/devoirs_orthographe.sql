-- ============================================================================
-- Kamal Campus : DEVOIRS DE CHASSE AUX FAUTES dans l'espace enseignant.
-- À coller une seule fois dans Supabase → SQL Editor → Run, APRÈS
-- outils/sql/espace_enseignant.sql. Relançable sans danger : il n'ajoute que
-- ce qui manque et remplace les fonctions par leur dernière version.
--
-- Ce que ça ajoute :
--   - un 4e type de devoir, « orthographe » : une série de la Chasse aux fautes
--     sur UNE règle (orthographe/regles.json), à UN niveau (debutant,
--     intermediaire, expert), avec un nombre de phrases (1 à 20, 10 par défaut,
--     rangé dans la colonne nb_exercices) ;
--   - deux colonnes dans devoirs_classes : regle et niveau (vides pour les
--     autres types : les devoirs déjà donnés ne changent pas) ;
--     chapitre_id vaut « orthographe-<règle> » (clé stable pour regrouper les
--     résultats d'une même règle, jamais un vrai chapitre) ;
--   - creer_devoir_orthographe(...) côté enseignant ;
--   - rendre_devoir_orthographe(devoir, score, total) côté élève : à la fin de
--     la série, l'appli envoie « bonnes réponses / phrases » (meilleur score
--     gardé, comme pour le QCM) ;
--   - tableau_classe et mes_classes_eleve renvoient aussi regle et niveau.
--
-- Sécurité : inchangée. RLS toujours activée sans règle de lecture, tables
-- fermées à anon et authenticated ; tout passe par des fonctions security
-- definer qui vérifient auth.uid() ; fonctions réservées à « authenticated ».
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Colonnes regle et niveau.
-- ----------------------------------------------------------------------------
alter table public.devoirs_classes add column if not exists regle  text;
alter table public.devoirs_classes add column if not exists niveau text;


-- ----------------------------------------------------------------------------
-- 2. Contraintes : le type « orthographe » est accepté ; regle et niveau sont
--    remplis pour lui seul (et bien formés).
--    L'ancienne contrainte sur le type (nom donné par Postgres :
--    devoirs_classes_type_check) est remplacée.
-- ----------------------------------------------------------------------------
do $$
declare
  c record;
begin
  -- Ancienne(s) contrainte(s) « type in ('fiche', 'qcm', 'exercices') ».
  for c in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.devoirs_classes'::regclass
      and con.contype = 'c'
      and con.conname <> 'devoirs_classes_type_v2'
      and pg_get_constraintdef(con.oid) like '%''fiche''%'
      and pg_get_constraintdef(con.oid) not like '%orthographe%'
  loop
    execute format('alter table public.devoirs_classes drop constraint %I', c.conname);
  end loop;

  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.devoirs_classes'::regclass and conname = 'devoirs_classes_type_v2') then
    alter table public.devoirs_classes
      add constraint devoirs_classes_type_v2
      check (type in ('fiche', 'qcm', 'exercices', 'orthographe'));
  end if;

  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.devoirs_classes'::regclass and conname = 'devoirs_classes_orthographe') then
    alter table public.devoirs_classes
      add constraint devoirs_classes_orthographe
      check (
        (type = 'orthographe'
           and regle is not null and regle ~ '^[a-z0-9-]{1,100}$'
           and niveau in ('debutant', 'intermediaire', 'expert')
           and chapitre_id = 'orthographe-' || regle)
        or (type <> 'orthographe' and regle is null and niveau is null)
      );
  end if;
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. creer_devoir_orthographe(classe, règle, niveau, nb de phrases, date, consigne)
--    Mêmes vérifications et mêmes limites que creer_devoir.
-- ----------------------------------------------------------------------------
create or replace function public.creer_devoir_orthographe(
  p_classe uuid, p_regle text, p_niveau text, p_nb_phrases int, p_pour_le date, p_consigne text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  moi        uuid := auth.uid();
  v_consigne text := btrim(regexp_replace(coalesce(p_consigne, ''), '[[:cntrl:]]', ' ', 'g'));
  v_regle    text := lower(btrim(coalesce(p_regle, '')));
  v_niveau   text := lower(btrim(coalesce(p_niveau, '')));
  ligne      public.classes_enseignant%rowtype;
  nouveau    uuid;
begin
  if moi is null then
    raise exception 'Il faut être connecté.' using errcode = '28000';
  end if;
  select * into ligne from public.classes_enseignant c where c.id = p_classe and c.enseignant = moi;
  if not found then
    raise exception 'Classe introuvable.' using errcode = 'P0001';
  end if;
  if ligne.archivee then
    raise exception 'Cette classe est archivée : rouvrez-la pour donner un devoir.' using errcode = 'P0001';
  end if;
  if v_regle !~ '^[a-z0-9-]{1,100}$' then
    raise exception 'Règle inconnue.' using errcode = 'P0001';
  end if;
  if v_niveau not in ('debutant', 'intermediaire', 'expert') then
    raise exception 'Niveau inconnu : Débutant, Intermédiaire ou Expert.' using errcode = 'P0001';
  end if;
  if p_pour_le is null or p_pour_le < current_date or p_pour_le > current_date + 365 then
    raise exception 'La date limite doit être comprise entre aujourd’hui et dans un an.' using errcode = 'P0001';
  end if;
  if char_length(v_consigne) > 300 then
    raise exception 'La consigne doit faire 300 caractères au plus.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.devoirs_classes d where d.classe = p_classe) >= 150 then
    raise exception 'Limite atteinte : 150 devoirs par classe. Supprimez d’anciens devoirs.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.devoirs_classes d
        join public.classes_enseignant c on c.id = d.classe
       where c.enseignant = moi and d.cree_le > now() - interval '1 day') >= 30 then
    raise exception 'Limite atteinte : 30 devoirs par jour. Réessayez demain.' using errcode = 'P0001';
  end if;

  insert into public.devoirs_classes (classe, chapitre_id, type, nb_exercices, pour_le, consigne, regle, niveau)
  values (p_classe, 'orthographe-' || v_regle, 'orthographe',
          least(greatest(coalesce(p_nb_phrases, 10), 1), 20), p_pour_le, v_consigne, v_regle, v_niveau)
  returning id into nouveau;
  return nouveau;
end;
$$;


-- ----------------------------------------------------------------------------
-- 4. rendre_devoir_orthographe(devoir, score, total) : appelée par l'appli à la
--    fin de la série. L'élève doit être membre de la classe (non archivée) du
--    devoir ; total = nombre de phrases demandé ; on garde le MEILLEUR score ;
--    fait_le = date du premier envoi. Renvoie 1 si le résultat est noté, 0 sinon.
-- ----------------------------------------------------------------------------
create or replace function public.rendre_devoir_orthographe(p_devoir uuid, p_score int, p_total int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  moi uuid := auth.uid();
  n   int;
begin
  if moi is null then
    raise exception 'Il faut être connecté.' using errcode = '28000';
  end if;
  if p_devoir is null or p_total is null or p_score is null
     or p_total < 1 or p_total > 20 or p_score < 0 or p_score > p_total then
    raise exception 'Résultat invalide.' using errcode = 'P0001';
  end if;

  insert into public.resultats_devoirs as r (devoir, membre, score, total, tentatives, fait_le, maj_le)
  select d.id, m.id, p_score, p_total, 1, now(), now()
  from public.devoirs_classes d
  join public.classes_enseignant c on c.id = d.classe and not c.archivee
  join public.membres_classes m on m.classe = c.id and m.eleve = moi
  where d.id = p_devoir and d.type = 'orthographe' and d.nb_exercices = p_total
  on conflict (devoir, membre) do update set
    score = case when excluded.score * r.total > r.score * excluded.total or r.total = 0
                 then excluded.score else r.score end,
    total = case when excluded.score * r.total > r.score * excluded.total or r.total = 0
                 then excluded.total else r.total end,
    tentatives = least(r.tentatives + 1, 1000),
    fait_le = coalesce(r.fait_le, now()),
    maj_le = now();
  get diagnostics n = row_count;
  return n;
end;
$$;


-- ----------------------------------------------------------------------------
-- 5. tableau_classe : comme avant, plus regle et niveau de chaque devoir.
-- ----------------------------------------------------------------------------
create or replace function public.tableau_classe(p_classe uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'classe', jsonb_build_object(
      'id', c.id, 'nom', c.nom, 'niveau', c.niveau, 'enseignant_nom', c.enseignant_nom,
      'code', c.code, 'archivee', c.archivee, 'cree_le', c.cree_le),
    'eleves', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'pseudo', m.pseudo, 'rejoint_le', m.rejoint_le)
                       order by lower(m.pseudo))
      from public.membres_classes m where m.classe = c.id), '[]'::jsonb),
    'devoirs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'chapitre_id', d.chapitre_id, 'type', d.type, 'nb_exercices', d.nb_exercices,
               'pour_le', d.pour_le, 'consigne', d.consigne, 'cree_le', d.cree_le,
               'regle', d.regle, 'niveau', d.niveau)
             order by d.pour_le desc, d.cree_le desc)
      from public.devoirs_classes d where d.classe = c.id), '[]'::jsonb),
    'resultats', coalesce((
      select jsonb_agg(jsonb_build_object(
               'devoir', r.devoir, 'membre', r.membre, 'score', r.score, 'total', r.total,
               'tentatives', r.tentatives, 'fait_le', r.fait_le, 'maj_le', r.maj_le))
      from public.resultats_devoirs r
      join public.devoirs_classes d on d.id = r.devoir
      where d.classe = c.id), '[]'::jsonb)
  )
  from public.classes_enseignant c
  where c.id = p_classe and c.enseignant = auth.uid();
$$;


-- ----------------------------------------------------------------------------
-- 6. mes_classes_eleve : comme avant, plus regle et niveau de chaque devoir.
-- ----------------------------------------------------------------------------
create or replace function public.mes_classes_eleve()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'nom', c.nom, 'niveau', c.niveau, 'enseignant_nom', c.enseignant_nom,
               'archivee', c.archivee, 'pseudo', m.pseudo, 'rejoint_le', m.rejoint_le)
             order by m.rejoint_le)
      from public.membres_classes m
      join public.classes_enseignant c on c.id = m.classe
      where m.eleve = auth.uid()), '[]'::jsonb),
    'devoirs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'classe', d.classe, 'chapitre_id', d.chapitre_id, 'type', d.type,
               'nb_exercices', d.nb_exercices, 'pour_le', d.pour_le, 'consigne', d.consigne,
               'cree_le', d.cree_le, 'regle', d.regle, 'niveau', d.niveau,
               'score', r.score, 'total', r.total, 'fait_le', r.fait_le)
             order by d.pour_le, d.cree_le)
      from public.membres_classes m
      join public.classes_enseignant c on c.id = m.classe and not c.archivee
      join public.devoirs_classes d on d.classe = c.id
      left join public.resultats_devoirs r on r.devoir = d.id and r.membre = m.id
      where m.eleve = auth.uid() and d.pour_le >= current_date - 60), '[]'::jsonb)
  );
$$;


-- ----------------------------------------------------------------------------
-- 7. Droits : seuls les comptes connectés peuvent appeler ces fonctions.
-- ----------------------------------------------------------------------------
revoke all on function public.creer_devoir_orthographe(uuid, text, text, int, date, text) from public, anon;
revoke all on function public.rendre_devoir_orthographe(uuid, int, int)                   from public, anon;
revoke all on function public.tableau_classe(uuid)                                        from public, anon;
revoke all on function public.mes_classes_eleve()                                         from public, anon;

grant execute on function public.creer_devoir_orthographe(uuid, text, text, int, date, text) to authenticated;
grant execute on function public.rendre_devoir_orthographe(uuid, int, int)                   to authenticated;
grant execute on function public.tableau_classe(uuid)                                        to authenticated;
grant execute on function public.mes_classes_eleve()                                         to authenticated;

-- Les tables restent fermées (rappel, sans effet si c'est déjà le cas).
revoke all on public.devoirs_classes   from anon, authenticated;
revoke all on public.resultats_devoirs from anon, authenticated;
