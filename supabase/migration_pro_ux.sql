-- =============================================================================
-- CATARIS PRO UX — tokens cortos, PIN de 4 dígitos, catadores variables
-- Ejecutar en el SQL Editor DESPUÉS de migration_pro_tasting.sql
-- =============================================================================

create extension if not exists "pgcrypto" with schema extensions;

-- PIN por defecto: 2468 (cámbialo tras la prueba)
insert into public.pro_config (key, value)
values (
  'admin_pin_hash',
  encode(extensions.digest(convert_to('2468', 'UTF8'), 'sha256'), 'hex')
)
on conflict (key) do update set value = excluded.value, updated_at = now();

-- Sustituye el generador largo (64 hex) por uno corto
drop function if exists public.pro_new_token();

-- Token corto (~11 chars, sin 0/O/1/l para evitar confusiones)
create or replace function public.pro_new_token(p_len int default 11)
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  bytes bytea;
  result text;
  i int;
  attempt int := 0;
begin
  if p_len < 8 or p_len > 32 then
    raise exception 'TOKEN_LEN_INVALID' using errcode = 'P0001';
  end if;
  loop
    attempt := attempt + 1;
    bytes := extensions.gen_random_bytes(p_len);
    result := '';
    for i in 0 .. p_len - 1 loop
      result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    -- Único frente a hashes de admin y participantes
    exit when not exists (
      select 1 from public.pro_tastings where admin_token_hash = public.pro_hash_token(result)
    ) and not exists (
      select 1 from public.pro_participants where access_token_hash = public.pro_hash_token(result)
    );
    if attempt > 20 then
      raise exception 'TOKEN_GEN_FAILED' using errcode = 'P0001';
    end if;
  end loop;
  return result;
end;
$$;

revoke all on function public.pro_new_token(int) from public;

-- Helper: validar token recibido (corto nuevo o largo antiguo)
create or replace function public.pro_token_ok(p_token text)
returns boolean
language sql
immutable
as $$
  select p_token is not null and length(p_token) between 8 and 80;
$$;

-- -----------------------------------------------------------------------------
-- Recrear pro_create_tasting con PIN (cambia firma → drop)
-- -----------------------------------------------------------------------------
drop function if exists public.pro_create_tasting(text, text, uuid[], text[]);

create or replace function public.pro_create_tasting(
  p_pin text,
  p_name text,
  p_sample_ids uuid[],
  p_participant_names text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_tasting_id uuid;
  v_admin_token text;
  v_admin_hash text;
  v_names text[];
  v_sample uuid;
  v_i int;
  v_token text;
  v_participants jsonb := '[]'::jsonb;
  v_part_id uuid;
begin
  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'PIN_REQUIRED' using errcode = 'P0001';
  end if;

  select value into v_expected
  from public.pro_config
  where key = 'admin_pin_hash';

  if v_expected is null
     or public.pro_hash_token(p_pin) is distinct from v_expected then
    raise exception 'PIN_INVALID' using errcode = 'P0001';
  end if;

  if p_name is null or length(trim(p_name)) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  if p_sample_ids is null or cardinality(p_sample_ids) < 1 or cardinality(p_sample_ids) > 30 then
    raise exception 'SAMPLES_REQUIRED' using errcode = 'P0001';
  end if;

  if p_participant_names is null
     or cardinality(p_participant_names) < 1
     or cardinality(p_participant_names) > 50 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  if (
    select count(distinct x) from unnest(p_sample_ids) as t(x)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_DUPLICATE' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.samples s where s.id = any (p_sample_ids)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_names := array(
    select trim(n) from unnest(p_participant_names) as n where length(trim(n)) > 0
  );
  if cardinality(v_names) <> cardinality(p_participant_names) then
    raise exception 'PARTICIPANT_NAME_INVALID' using errcode = 'P0001';
  end if;

  v_admin_token := public.pro_new_token();
  v_admin_hash := public.pro_hash_token(v_admin_token);

  insert into public.pro_tastings (name, status, admin_token_hash)
  values (trim(p_name), 'open', v_admin_hash)
  returning id into v_tasting_id;

  for v_i in 1 .. cardinality(p_sample_ids) loop
    insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
    values (v_tasting_id, p_sample_ids[v_i], v_i);
  end loop;

  for v_i in 1 .. cardinality(v_names) loop
    v_token := public.pro_new_token();
    insert into public.pro_participants (
      tasting_id, display_name, access_token_hash, sort_order
    )
    values (
      v_tasting_id, v_names[v_i], public.pro_hash_token(v_token), v_i
    )
    returning id into v_part_id;

    v_participants := v_participants || jsonb_build_array(
      jsonb_build_object(
        'id', v_part_id,
        'display_name', v_names[v_i],
        'sort_order', v_i,
        'access_token', v_token
      )
    );
  end loop;

  return jsonb_build_object(
    'tasting_id', v_tasting_id,
    'name', trim(p_name),
    'status', 'open',
    'admin_token', v_admin_token,
    'participants', v_participants,
    'sample_ids', to_jsonb(p_sample_ids)
  );
end;
$$;

grant execute on function public.pro_create_tasting(text, text, uuid[], text[]) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Actualizar validaciones de longitud en RPC existentes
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
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.participant_id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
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

create or replace function public.pro_upsert_score(
  p_token text,
  p_sample_id uuid,
  p_criteria jsonb,
  p_notes text,
  p_total int,
  p_medal text,
  p_completed boolean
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
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);
  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  select * into v_tasting from public.pro_tastings where id = v_part.tasting_id;
  if v_tasting.status <> 'open' then raise exception 'TASTING_CLOSED' using errcode = 'P0001'; end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  insert into public.pro_scores (
    tasting_id, participant_id, sample_id,
    criteria, total, medal, completed, notes, updated_at
  )
  values (
    v_tasting.id, v_part.id, p_sample_id,
    coalesce(p_criteria, '{}'::jsonb), coalesce(p_total, 0), p_medal,
    coalesce(p_completed, false), coalesce(p_notes, ''), now()
  )
  on conflict (participant_id, sample_id) do update set
    criteria = excluded.criteria, total = excluded.total, medal = excluded.medal,
    completed = excluded.completed, notes = excluded.notes, updated_at = now()
  returning * into v_score;

  return jsonb_build_object(
    'id', v_score.id, 'sample_id', v_score.sample_id, 'criteria', v_score.criteria,
    'total', v_score.total, 'medal', v_score.medal, 'completed', v_score.completed,
    'notes', v_score.notes, 'updated_at', v_score.updated_at
  );
end;
$$;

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
      'completed', sc.completed, 'notes', sc.notes, 'updated_at', sc.updated_at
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

create or replace function public.pro_admin_issue_participant_link(
  p_admin_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
  v_token text;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  select * into v_part from public.pro_participants
  where id = p_participant_id and tasting_id = v_tasting.id;
  if not found then raise exception 'PARTICIPANT_NOT_FOUND' using errcode = 'P0001'; end if;

  v_token := public.pro_new_token();
  update public.pro_participants
  set access_token_hash = public.pro_hash_token(v_token), revoked_at = null
  where id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'access_token', v_token,
    'revoked', false
  );
end;
$$;

create or replace function public.pro_admin_revoke_participant(
  p_admin_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  select * into v_part from public.pro_participants
  where id = p_participant_id and tasting_id = v_tasting.id;
  if not found then raise exception 'PARTICIPANT_NOT_FOUND' using errcode = 'P0001'; end if;

  update public.pro_participants
  set revoked_at = now(),
      access_token_hash = public.pro_hash_token(public.pro_new_token())
  where id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'revoked', true
  );
end;
$$;

create or replace function public.pro_close_tasting(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  if v_tasting.status = 'closed' then
    return jsonb_build_object(
      'tasting_id', v_tasting.id, 'status', 'closed',
      'closed_at', v_tasting.closed_at, 'already_closed', true
    );
  end if;

  update public.pro_tastings
  set status = 'closed', closed_at = now(), updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id, 'status', v_tasting.status,
    'closed_at', v_tasting.closed_at, 'already_closed', false
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Añadir catador a una cata existente
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_add_participant(
  p_admin_token text,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_name text;
  v_order int;
  v_token text;
  v_part_id uuid;
  v_count int;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  if v_tasting.status <> 'open' then
    raise exception 'TASTING_CLOSED' using errcode = 'P0001';
  end if;

  v_name := trim(coalesce(p_display_name, ''));
  if length(v_name) < 1 then
    raise exception 'PARTICIPANT_NAME_INVALID' using errcode = 'P0001';
  end if;

  select count(*) into v_count from public.pro_participants where tasting_id = v_tasting.id;
  if v_count >= 50 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  select coalesce(max(sort_order), 0) + 1 into v_order
  from public.pro_participants where tasting_id = v_tasting.id;

  v_token := public.pro_new_token();
  insert into public.pro_participants (tasting_id, display_name, access_token_hash, sort_order)
  values (v_tasting.id, v_name, public.pro_hash_token(v_token), v_order)
  returning id into v_part_id;

  return jsonb_build_object(
    'participant_id', v_part_id,
    'display_name', v_name,
    'sort_order', v_order,
    'access_token', v_token,
    'revoked', false
  );
end;
$$;

grant execute on function public.pro_admin_add_participant(text, text) to anon, authenticated;

-- Cambiar PIN (requiere el PIN actual)
create or replace function public.pro_set_admin_pin(p_old_pin text, p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
begin
  if p_old_pin is null or p_old_pin !~ '^\d{4}$' then
    raise exception 'PIN_REQUIRED' using errcode = 'P0001';
  end if;
  if p_new_pin is null or p_new_pin !~ '^\d{4}$' then
    raise exception 'PIN_REQUIRED' using errcode = 'P0001';
  end if;

  select value into v_expected from public.pro_config where key = 'admin_pin_hash';
  if v_expected is null or public.pro_hash_token(p_old_pin) is distinct from v_expected then
    raise exception 'PIN_INVALID' using errcode = 'P0001';
  end if;

  insert into public.pro_config (key, value, updated_at)
  values ('admin_pin_hash', public.pro_hash_token(p_new_pin), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.pro_set_admin_pin(text, text) to anon, authenticated;
