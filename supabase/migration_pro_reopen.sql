-- Reabrir una cata cerrada (admin token o PIN de organización)

create or replace function public.pro_reopen_tasting(p_admin_token text)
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

  if v_tasting.status = 'open' then
    return jsonb_build_object(
      'tasting_id', v_tasting.id,
      'status', 'open',
      'closed_at', v_tasting.closed_at,
      'already_open', true
    );
  end if;

  update public.pro_tastings
  set status = 'open', closed_at = null, updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'already_open', false
  );
end;
$$;

revoke all on function public.pro_reopen_tasting(text) from public;
grant execute on function public.pro_reopen_tasting(text) to anon, authenticated;

create or replace function public.pro_reopen_tasting_by_pin(p_pin text, p_tasting_id uuid)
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

  if v_tasting.status = 'open' then
    return jsonb_build_object(
      'tasting_id', v_tasting.id,
      'status', 'open',
      'closed_at', v_tasting.closed_at,
      'already_open', true
    );
  end if;

  update public.pro_tastings
  set status = 'open', closed_at = null, updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'already_open', false
  );
end;
$$;

revoke all on function public.pro_reopen_tasting_by_pin(text, uuid) from public;
grant execute on function public.pro_reopen_tasting_by_pin(text, uuid) to anon, authenticated;
