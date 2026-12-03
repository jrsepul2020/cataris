-- Fecha de la cata + notas/comentarios del organizador.
-- Ejecutar en SQL Editor de Supabase.

alter table public.pro_tastings
  add column if not exists tasting_date date;

alter table public.pro_tastings
  add column if not exists notes text;

update public.pro_tastings
set tasting_date = (created_at at time zone 'Europe/Madrid')::date
where tasting_date is null;

update public.pro_tastings
set notes = ''
where notes is null;

alter table public.pro_tastings
  alter column tasting_date set default (current_date);

alter table public.pro_tastings
  alter column notes set default '';

comment on column public.pro_tastings.tasting_date is
  'Fecha de la cata (día del evento), distinta de created_at.';
comment on column public.pro_tastings.notes is
  'Notas / comentarios del organizador sobre la cata.';

-- -----------------------------------------------------------------------------
-- Crear cata (añade p_tasting_date, p_notes)
-- -----------------------------------------------------------------------------
drop function if exists public.pro_create_tasting(text, text, uuid[], text[], text, boolean);
drop function if exists public.pro_create_tasting(text, text, uuid[], text[], text, boolean, date, text);

create or replace function public.pro_create_tasting(
  p_pin text,
  p_name text,
  p_sample_ids uuid[],
  p_participant_names text[] default '{}'::text[],
  p_tasting_kind text default 'mixed',
  p_open_join boolean default true,
  p_tasting_date date default null,
  p_notes text default null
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
  v_date date;
  v_notes text;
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

  v_date := coalesce(p_tasting_date, current_date);
  v_notes := left(trim(coalesce(p_notes, '')), 4000);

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

  insert into public.pro_tastings (
    name, status, admin_token_hash, tasting_kind, join_token_hash, join_token,
    tasting_date, notes
  )
  values (
    trim(p_name), 'open', v_admin_hash, v_kind, v_join_hash, v_join_token,
    v_date, v_notes
  )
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
    'tasting_date', v_date,
    'notes', v_notes,
    'admin_token', v_admin_token,
    'join_token', v_join_token,
    'open_join', coalesce(p_open_join, true),
    'participants', v_participants,
    'sample_ids', to_jsonb(p_sample_ids)
  );
end;
$$;

revoke all on function public.pro_create_tasting(text, text, uuid[], text[], text, boolean, date, text) from public;
grant execute on function public.pro_create_tasting(text, text, uuid[], text[], text, boolean, date, text)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Actualizar nombre / tipo / fecha / notas
-- -----------------------------------------------------------------------------
drop function if exists public.pro_admin_update_tasting_by_pin(text, uuid, text, text);
drop function if exists public.pro_admin_update_tasting_by_pin(text, uuid, text, text, date, text);
drop function if exists public.pro_admin_update_tasting(text, text, text);
drop function if exists public.pro_admin_update_tasting(text, text, text, date, text);

create or replace function public.pro_admin_update_tasting_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_name text,
  p_tasting_kind text default null,
  p_tasting_date date default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_name text;
  v_kind text;
  v_date date;
  v_notes text;
begin
  perform public.pro_assert_admin_pin(p_pin);

  if p_tasting_id is null then
    raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then
    raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if length(v_name) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  v_kind := coalesce(nullif(trim(p_tasting_kind), ''), v_tasting.tasting_kind, 'mixed');
  if v_kind not in ('mixed', 'pro', 'party') then
    raise exception 'KIND_INVALID' using errcode = 'P0001';
  end if;

  v_date := coalesce(p_tasting_date, v_tasting.tasting_date, current_date);
  v_notes := case
    when p_notes is null then coalesce(v_tasting.notes, '')
    else left(trim(p_notes), 4000)
  end;

  update public.pro_tastings
  set
    name = v_name,
    tasting_kind = v_kind,
    tasting_date = v_date,
    notes = v_notes,
    updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'tasting_date', v_tasting.tasting_date,
    'notes', coalesce(v_tasting.notes, ''),
    'status', v_tasting.status
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting_by_pin(text, uuid, text, text, date, text) from public;
grant execute on function public.pro_admin_update_tasting_by_pin(text, uuid, text, text, date, text)
  to anon, authenticated;

create or replace function public.pro_admin_update_tasting(
  p_admin_token text,
  p_name text,
  p_tasting_kind text default null,
  p_tasting_date date default null,
  p_notes text default null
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
  v_kind text;
  v_date date;
  v_notes text;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if length(v_name) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  v_kind := coalesce(nullif(trim(p_tasting_kind), ''), v_tasting.tasting_kind, 'mixed');
  if v_kind not in ('mixed', 'pro', 'party') then
    raise exception 'KIND_INVALID' using errcode = 'P0001';
  end if;

  v_date := coalesce(p_tasting_date, v_tasting.tasting_date, current_date);
  v_notes := case
    when p_notes is null then coalesce(v_tasting.notes, '')
    else left(trim(p_notes), 4000)
  end;

  update public.pro_tastings
  set
    name = v_name,
    tasting_kind = v_kind,
    tasting_date = v_date,
    notes = v_notes,
    updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'tasting_date', v_tasting.tasting_date,
    'notes', coalesce(v_tasting.notes, ''),
    'status', v_tasting.status
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting(text, text, text, date, text) from public;
grant execute on function public.pro_admin_update_tasting(text, text, text, date, text)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Listado
-- -----------------------------------------------------------------------------
create or replace function public.pro_list_tastings(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_rows jsonb;
begin
  perform public.pro_assert_admin_pin(p_pin);

  select coalesce(jsonb_agg(row_data order by created_at desc), '[]'::jsonb)
  into v_rows
  from (
    select jsonb_build_object(
      'tasting_id', t.id,
      'name', t.name,
      'status', t.status,
      'tasting_kind', coalesce(t.tasting_kind, 'mixed'),
      'tasting_date', coalesce(t.tasting_date, (t.created_at at time zone 'Europe/Madrid')::date),
      'notes', coalesce(t.notes, ''),
      'created_at', t.created_at,
      'closed_at', t.closed_at,
      'wine_count', (
        select count(*)::int from public.pro_tasting_samples ts where ts.tasting_id = t.id
      ),
      'participant_count', (
        select count(*)::int from public.pro_participants p where p.tasting_id = t.id
      ),
      'completed_scores', (
        select count(*)::int from public.pro_scores sc
        where sc.tasting_id = t.id and sc.completed = true
      ),
      'pro_count', (
        select count(*)::int from public.pro_participants p
        where p.tasting_id = t.id and p.taster_mode = 'pro'
      ),
      'amateur_count', (
        select count(*)::int from public.pro_participants p
        where p.tasting_id = t.id and p.taster_mode = 'amateur'
      )
    ) as row_data,
    t.created_at
    from public.pro_tastings t
  ) q;

  return jsonb_build_object('tastings', v_rows);
end;
$$;

revoke all on function public.pro_list_tastings(text) from public;
grant execute on function public.pro_list_tastings(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Panel admin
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
      'email', p.email,
      'marketing_opt_in', coalesce(p.marketing_opt_in, false),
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
    'tasting_date', coalesce(
      v_tasting.tasting_date,
      (v_tasting.created_at at time zone 'Europe/Madrid')::date
    ),
    'notes', coalesce(v_tasting.notes, ''),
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
      'email', p.email,
      'marketing_opt_in', coalesce(p.marketing_opt_in, false),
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
    'tasting_date', coalesce(
      v_tasting.tasting_date,
      (v_tasting.created_at at time zone 'Europe/Madrid')::date
    ),
    'notes', coalesce(v_tasting.notes, ''),
    'has_join_link', (v_tasting.join_token_hash is not null),
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;

revoke all on function public.pro_admin_open(text) from public;
revoke all on function public.pro_admin_open_by_pin(text, uuid) from public;
grant execute on function public.pro_admin_open(text) to anon, authenticated;
grant execute on function public.pro_admin_open_by_pin(text, uuid) to anon, authenticated;

-- Recargar caché de PostgREST para que la app vea las nuevas firmas RPC
notify pgrst, 'reload schema';
