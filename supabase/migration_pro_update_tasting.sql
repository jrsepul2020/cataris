-- Editar datos de una cata PRO (nombre / tipo) con PIN o token admin.
-- Ejecutar en SQL Editor de Supabase.

create or replace function public.pro_admin_update_tasting_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_name text,
  p_tasting_kind text default null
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

  update public.pro_tastings
  set
    name = v_name,
    tasting_kind = v_kind,
    updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'status', v_tasting.status
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting_by_pin(text, uuid, text, text) from public;
grant execute on function public.pro_admin_update_tasting_by_pin(text, uuid, text, text)
  to anon, authenticated;

create or replace function public.pro_admin_update_tasting(
  p_admin_token text,
  p_name text,
  p_tasting_kind text default null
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

  update public.pro_tastings
  set
    name = v_name,
    tasting_kind = v_kind,
    updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'status', v_tasting.status
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting(text, text, text) from public;
grant execute on function public.pro_admin_update_tasting(text, text, text)
  to anon, authenticated;

-- Incluir tasting_kind en el listado del panel organizador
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
