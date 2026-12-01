-- =============================================================================
-- CATARIS PRO — Listado de catas privadas recuperable con PIN
-- Ejecutar DESPUÉS de migration_pro_amateur.sql
-- =============================================================================

-- Helper: validar PIN de organización
create or replace function public.pro_assert_admin_pin(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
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
end;
$$;

revoke all on function public.pro_assert_admin_pin(text) from public;

-- -----------------------------------------------------------------------------
-- Listado de todas las catas (metadatos + contadores). Sin tokens en claro.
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

grant execute on function public.pro_list_tastings(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Abrir panel admin por PIN + tasting_id (no rota el admin_token)
-- -----------------------------------------------------------------------------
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
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;

grant execute on function public.pro_admin_open_by_pin(text, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Acciones admin por PIN (mismas que por token; no invalidan el enlace admin)
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_add_participant_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_name text;
  v_order int;
  v_token text;
  v_part_id uuid;
  v_count int;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;
  if v_tasting.status <> 'open' then raise exception 'TASTING_CLOSED' using errcode = 'P0001'; end if;

  v_name := trim(coalesce(p_display_name, ''));
  if length(v_name) < 1 then raise exception 'PARTICIPANT_NAME_INVALID' using errcode = 'P0001'; end if;

  select count(*) into v_count from public.pro_participants where tasting_id = v_tasting.id;
  if v_count >= 50 then raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001'; end if;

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

grant execute on function public.pro_admin_add_participant_by_pin(text, uuid, text)
  to anon, authenticated;

create or replace function public.pro_admin_issue_participant_link_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
  v_token text;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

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

grant execute on function public.pro_admin_issue_participant_link_by_pin(text, uuid, uuid)
  to anon, authenticated;

create or replace function public.pro_admin_revoke_participant_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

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

grant execute on function public.pro_admin_revoke_participant_by_pin(text, uuid, uuid)
  to anon, authenticated;

create or replace function public.pro_close_tasting_by_pin(p_pin text, p_tasting_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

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

grant execute on function public.pro_close_tasting_by_pin(text, uuid) to anon, authenticated;

-- Regenerar enlace admin (opcional: para compartir/guardar de nuevo)
create or replace function public.pro_admin_issue_admin_link_by_pin(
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
  set admin_token_hash = public.pro_hash_token(v_token), updated_at = now()
  where id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'admin_token', v_token
  );
end;
$$;

grant execute on function public.pro_admin_issue_admin_link_by_pin(text, uuid)
  to anon, authenticated;
