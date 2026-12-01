-- =============================================================================
-- CATARIS PRO — Cata Amateur Guiada
-- Ejecutar en el SQL Editor DESPUÉS de migration_pro_ux.sql
-- =============================================================================

-- Modo del catador: null = aún no eligió; 'pro' | 'amateur'
alter table public.pro_participants
  add column if not exists taster_mode text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'pro_participants_taster_mode_check'
  ) then
    alter table public.pro_participants
      add constraint pro_participants_taster_mode_check
      check (taster_mode is null or taster_mode in ('pro', 'amateur'));
  end if;
end $$;

comment on column public.pro_participants.taster_mode is
  'null = pendiente de elegir; pro = ficha OIV; amateur = cata guiada 1-5';

-- Etiquetas sensoriales (aficionado). Profesional deja [].
alter table public.pro_scores
  add column if not exists tags jsonb not null default '[]'::jsonb;

comment on column public.pro_scores.tags is
  'Etiquetas amateur (máx. 3). Vacío en modo profesional.';

-- -----------------------------------------------------------------------------
-- Elegir / fijar modo Profesional o Aficionado
-- -----------------------------------------------------------------------------
create or replace function public.pro_set_taster_mode(p_token text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_done int;
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  if p_mode is null or p_mode not in ('pro', 'amateur') then
    raise exception 'MODE_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);
  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  select * into v_tasting from public.pro_tastings where id = v_part.tasting_id;
  if v_tasting.status <> 'open' then raise exception 'TASTING_CLOSED' using errcode = 'P0001'; end if;

  -- Si ya hay puntuaciones completadas, el modo queda bloqueado
  select count(*) into v_done
  from public.pro_scores
  where participant_id = v_part.id and completed = true;

  if v_part.taster_mode is not null
     and v_part.taster_mode is distinct from p_mode
     and v_done > 0 then
    raise exception 'MODE_LOCKED' using errcode = 'P0001';
  end if;

  -- Si cambia de modo sin fichas completadas, limpiar borradores
  if v_part.taster_mode is distinct from p_mode then
    delete from public.pro_scores
    where participant_id = v_part.id and completed = false;
  end if;

  update public.pro_participants
  set taster_mode = p_mode
  where id = v_part.id
  returning * into v_part;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'taster_mode', v_part.taster_mode
  );
end;
$$;

grant execute on function public.pro_set_taster_mode(text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- open session: devolver taster_mode + tags en scores
-- -----------------------------------------------------------------------------
create or replace function public.pro_open_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_scores jsonb;
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);

  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  select * into v_tasting from public.pro_tastings where id = v_part.tasting_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', s.id, 'sort_order', ts.sort_order, 'code', s.code,
      'name', s.name, 'winery', s.winery, 'category', s.category,
      'variety', s.variety, 'vintage', s.vintage
    ) order by ts.sort_order
  ), '[]'::jsonb)
  into v_wines
  from public.pro_tasting_samples ts
  join public.samples s on s.id = ts.sample_id
  where ts.tasting_id = v_tasting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', sc.sample_id, 'criteria', sc.criteria, 'total', sc.total,
      'medal', sc.medal, 'completed', sc.completed, 'notes', sc.notes,
      'tags', coalesce(sc.tags, '[]'::jsonb),
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.participant_id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'taster_mode', v_part.taster_mode,
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'can_edit', (v_tasting.status = 'open'),
    'wines', v_wines,
    'scores', v_scores
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- upsert: acepta tags; exige modo elegido
-- (drop firma antigua de 7 args para evitar overload ambiguo)
-- -----------------------------------------------------------------------------
drop function if exists public.pro_upsert_score(text, uuid, jsonb, text, int, text, boolean);

create or replace function public.pro_upsert_score(
  p_token text,
  p_sample_id uuid,
  p_criteria jsonb,
  p_notes text,
  p_total int,
  p_medal text,
  p_completed boolean,
  p_tags jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_score public.pro_scores%rowtype;
  v_tags jsonb;
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);
  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  if v_part.taster_mode is null then
    raise exception 'MODE_REQUIRED' using errcode = 'P0001';
  end if;

  select * into v_tasting from public.pro_tastings where id = v_part.tasting_id;
  if v_tasting.status <> 'open' then raise exception 'TASTING_CLOSED' using errcode = 'P0001'; end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  v_tags := coalesce(p_tags, '[]'::jsonb);
  if jsonb_typeof(v_tags) <> 'array' then
    raise exception 'TAGS_INVALID' using errcode = 'P0001';
  end if;
  if v_part.taster_mode = 'amateur' and jsonb_array_length(v_tags) > 3 then
    raise exception 'TAGS_INVALID' using errcode = 'P0001';
  end if;
  if v_part.taster_mode = 'pro' then
    v_tags := '[]'::jsonb;
  end if;

  insert into public.pro_scores (
    tasting_id, participant_id, sample_id,
    criteria, total, medal, completed, notes, tags, updated_at
  )
  values (
    v_tasting.id, v_part.id, p_sample_id,
    coalesce(p_criteria, '{}'::jsonb), coalesce(p_total, 0), p_medal,
    coalesce(p_completed, false), coalesce(p_notes, ''), v_tags, now()
  )
  on conflict (participant_id, sample_id) do update set
    criteria = excluded.criteria, total = excluded.total, medal = excluded.medal,
    completed = excluded.completed, notes = excluded.notes, tags = excluded.tags,
    updated_at = now()
  returning * into v_score;

  return jsonb_build_object(
    'id', v_score.id, 'sample_id', v_score.sample_id, 'criteria', v_score.criteria,
    'total', v_score.total, 'medal', v_score.medal, 'completed', v_score.completed,
    'notes', v_score.notes, 'tags', coalesce(v_score.tags, '[]'::jsonb),
    'updated_at', v_score.updated_at
  );
end;
$$;

-- Firma antigua (7 args) → nueva (8 args). Recrear grants.
grant execute on function public.pro_upsert_score(text, uuid, jsonb, text, int, text, boolean, jsonb)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- admin open: taster_mode + tags
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_open(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_participants jsonb;
  v_scores jsonb;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', s.id, 'sort_order', ts.sort_order, 'code', s.code,
      'name', s.name, 'winery', s.winery, 'category', s.category,
      'variety', s.variety, 'vintage', s.vintage
    ) order by ts.sort_order
  ), '[]'::jsonb)
  into v_wines
  from public.pro_tasting_samples ts
  join public.samples s on s.id = ts.sample_id
  where ts.tasting_id = v_tasting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id, 'display_name', p.display_name, 'sort_order', p.sort_order,
      'taster_mode', p.taster_mode,
      'revoked', (p.revoked_at is not null), 'revoked_at', p.revoked_at
    ) order by p.sort_order
  ), '[]'::jsonb)
  into v_participants
  from public.pro_participants p
  where p.tasting_id = v_tasting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'participant_id', sc.participant_id, 'sample_id', sc.sample_id,
      'criteria', sc.criteria, 'total', sc.total, 'medal', sc.medal,
      'completed', sc.completed, 'notes', sc.notes,
      'tags', coalesce(sc.tags, '[]'::jsonb),
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.tasting_id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id, 'name', v_tasting.name, 'status', v_tasting.status,
    'closed_at', v_tasting.closed_at, 'created_at', v_tasting.created_at,
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;
