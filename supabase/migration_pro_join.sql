-- =============================================================================
-- CATARIS PRO — Enlace compartido (self-register) + tipo de cata
-- mixed | pro | party
-- Ejecutar DESPUÉS de migration_pro_results.sql
-- =============================================================================

alter table public.pro_tastings
  add column if not exists tasting_kind text;

alter table public.pro_tastings
  add column if not exists join_token_hash text;

update public.pro_tastings
set tasting_kind = 'mixed'
where tasting_kind is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'pro_tastings_kind_check'
  ) then
    alter table public.pro_tastings
      add constraint pro_tastings_kind_check
      check (tasting_kind in ('mixed', 'pro', 'party'));
  end if;
end $$;

alter table public.pro_tastings
  alter column tasting_kind set default 'mixed';

alter table public.pro_tastings
  alter column tasting_kind set not null;

create unique index if not exists pro_tastings_join_token_hash_uidx
  on public.pro_tastings(join_token_hash)
  where join_token_hash is not null;

comment on column public.pro_tastings.tasting_kind is
  'mixed = elige modo; pro = solo OIV; party = solo amateur guiada';
comment on column public.pro_tastings.join_token_hash is
  'Enlace compartido: cada catador registra su nombre';

-- Token único también frente a join/results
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
  h text;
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
    h := public.pro_hash_token(result);
    exit when not exists (
      select 1 from public.pro_tastings
      where admin_token_hash = h
         or join_token_hash = h
         or results_token_hash = h
    ) and not exists (
      select 1 from public.pro_participants where access_token_hash = h
    );
    if attempt > 20 then
      raise exception 'TOKEN_GEN_FAILED' using errcode = 'P0001';
    end if;
  end loop;
  return result;
end;
$$;

revoke all on function public.pro_new_token(int) from public;

-- -----------------------------------------------------------------------------
-- Crear cata: nombres opcionales + kind + join abierto
-- -----------------------------------------------------------------------------
drop function if exists public.pro_create_tasting(text, text, uuid[], text[]);
drop function if exists public.pro_create_tasting(text, text, uuid[], text[], text, boolean);

create or replace function public.pro_create_tasting(
  p_pin text,
  p_name text,
  p_sample_ids uuid[],
  p_participant_names text[] default '{}'::text[],
  p_tasting_kind text default 'mixed',
  p_open_join boolean default true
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
  v_join_token text;
  v_join_hash text;
  v_names text[];
  v_kind text;
  v_i int;
  v_token text;
  v_participants jsonb := '[]'::jsonb;
  v_part_id uuid;
begin
  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'PIN_REQUIRED' using errcode = 'P0001';
  end if;

  select value into v_expected from public.pro_config where key = 'admin_pin_hash';
  if v_expected is null
     or public.pro_hash_token(p_pin) is distinct from v_expected then
    raise exception 'PIN_INVALID' using errcode = 'P0001';
  end if;

  if p_name is null or length(trim(p_name)) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  v_kind := coalesce(nullif(trim(p_tasting_kind), ''), 'mixed');
  if v_kind not in ('mixed', 'pro', 'party') then
    raise exception 'KIND_INVALID' using errcode = 'P0001';
  end if;

  if p_sample_ids is null or cardinality(p_sample_ids) < 1 or cardinality(p_sample_ids) > 30 then
    raise exception 'SAMPLES_REQUIRED' using errcode = 'P0001';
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
    select trim(n) from unnest(coalesce(p_participant_names, '{}'::text[])) as n
    where length(trim(n)) > 0
  );

  if not coalesce(p_open_join, false) and cardinality(v_names) < 1 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  if cardinality(v_names) > 50 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  v_admin_token := public.pro_new_token();
  v_admin_hash := public.pro_hash_token(v_admin_token);

  if coalesce(p_open_join, true) then
    v_join_token := public.pro_new_token();
    v_join_hash := public.pro_hash_token(v_join_token);
  else
    v_join_token := null;
    v_join_hash := null;
  end if;

  insert into public.pro_tastings (name, status, admin_token_hash, tasting_kind, join_token_hash)
  values (trim(p_name), 'open', v_admin_hash, v_kind, v_join_hash)
  returning id into v_tasting_id;

  for v_i in 1 .. cardinality(p_sample_ids) loop
    insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
    values (v_tasting_id, p_sample_ids[v_i], v_i);
  end loop;

  if cardinality(v_names) >= 1 then
    for v_i in 1 .. cardinality(v_names) loop
      v_token := public.pro_new_token();
      insert into public.pro_participants (
        tasting_id, display_name, access_token_hash, sort_order, taster_mode
      )
      values (
        v_tasting_id,
        v_names[v_i],
        public.pro_hash_token(v_token),
        v_i,
        case v_kind
          when 'pro' then 'pro'
          when 'party' then 'amateur'
          else null
        end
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
  end if;

  return jsonb_build_object(
    'tasting_id', v_tasting_id,
    'name', trim(p_name),
    'status', 'open',
    'tasting_kind', v_kind,
    'admin_token', v_admin_token,
    'join_token', v_join_token,
    'open_join', coalesce(p_open_join, true),
    'participants', v_participants,
    'sample_ids', to_jsonb(p_sample_ids)
  );
end;
$$;

grant execute on function public.pro_create_tasting(text, text, uuid[], text[], text, boolean)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Unirse con enlace compartido: registrar nombre
-- -----------------------------------------------------------------------------
create or replace function public.pro_join_tasting(p_join_token text, p_display_name text)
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
  v_count int;
  v_token text;
  v_part_id uuid;
  v_mode text;
begin
  if not public.pro_token_ok(p_join_token) then
    raise exception 'JOIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_join_token);
  select * into v_tasting from public.pro_tastings where join_token_hash = v_hash;
  if not found then raise exception 'JOIN_TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_tasting.status <> 'open' then raise exception 'TASTING_CLOSED' using errcode = 'P0001'; end if;

  v_name := trim(coalesce(p_display_name, ''));
  if length(v_name) < 2 then
    raise exception 'PARTICIPANT_NAME_INVALID' using errcode = 'P0001';
  end if;
  if length(v_name) > 80 then
    v_name := left(v_name, 80);
  end if;

  select count(*) into v_count
  from public.pro_participants
  where tasting_id = v_tasting.id and revoked_at is null;
  if v_count >= 50 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  select coalesce(max(sort_order), 0) + 1 into v_order
  from public.pro_participants where tasting_id = v_tasting.id;

  v_mode := case v_tasting.tasting_kind
    when 'pro' then 'pro'
    when 'party' then 'amateur'
    else null
  end;

  v_token := public.pro_new_token();
  insert into public.pro_participants (
    tasting_id, display_name, access_token_hash, sort_order, taster_mode
  )
  values (
    v_tasting.id, v_name, public.pro_hash_token(v_token), v_order, v_mode
  )
  returning id into v_part_id;

  return jsonb_build_object(
    'participant_id', v_part_id,
    'display_name', v_name,
    'access_token', v_token,
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'taster_mode', v_mode
  );
end;
$$;

grant execute on function public.pro_join_tasting(text, text) to anon, authenticated;

-- Info pública del join (nombre cata, kind) sin registrar aún
create or replace function public.pro_peek_join(p_join_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_count int;
begin
  if not public.pro_token_ok(p_join_token) then
    raise exception 'JOIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_join_token);
  select * into v_tasting from public.pro_tastings where join_token_hash = v_hash;
  if not found then raise exception 'JOIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  select count(*) into v_count
  from public.pro_participants
  where tasting_id = v_tasting.id and revoked_at is null;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'status', v_tasting.status,
    'participant_count', v_count,
    'can_join', (v_tasting.status = 'open' and v_count < 50)
  );
end;
$$;

grant execute on function public.pro_peek_join(text) to anon, authenticated;

-- Regenerar enlace de grupo
create or replace function public.pro_admin_issue_join_link(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_token text;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  v_token := public.pro_new_token();
  update public.pro_tastings
  set join_token_hash = public.pro_hash_token(v_token), updated_at = now()
  where id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'join_token', v_token
  );
end;
$$;

grant execute on function public.pro_admin_issue_join_link(text) to anon, authenticated;

create or replace function public.pro_admin_issue_join_link_by_pin(
  p_pin text,
  p_tasting_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_token text;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  v_token := public.pro_new_token();
  update public.pro_tastings
  set join_token_hash = public.pro_hash_token(v_token), updated_at = now()
  where id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'join_token', v_token
  );
end;
$$;

grant execute on function public.pro_admin_issue_join_link_by_pin(text, uuid)
  to anon, authenticated;

-- open_session: incluir tasting_kind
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
  v_has_feedback boolean;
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

  select exists(
    select 1 from public.pro_feedback f where f.participant_id = v_part.id
  ) into v_has_feedback;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'taster_mode', v_part.taster_mode,
    'tasting_kind', coalesce(v_tasting.tasting_kind, 'mixed'),
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'can_edit', (v_tasting.status = 'open'),
    'feedback_submitted', v_has_feedback,
    'wines', v_wines,
    'scores', v_scores
  );
end;
$$;

-- admin opens: tasting_kind + has_join_link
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
    'tasting_kind', coalesce(v_tasting.tasting_kind, 'mixed'),
    'has_join_link', (v_tasting.join_token_hash is not null),
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;

create or replace function public.pro_admin_open_by_pin(p_pin text, p_tasting_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_participants jsonb;
  v_scores jsonb;
begin
  perform public.pro_assert_admin_pin(p_pin);

  if p_tasting_id is null then
    raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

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
    'tasting_kind', coalesce(v_tasting.tasting_kind, 'mixed'),
    'has_join_link', (v_tasting.join_token_hash is not null),
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;
