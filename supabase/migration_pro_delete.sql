-- =============================================================================
-- CATARIS PRO — Eliminar cata privada y todos sus datos asociados
-- Cascada: participantes, scores, feedback, tasting_samples, tokens.
-- NO borra vinos del catálogo (public.samples).
-- Ejecutar DESPUÉS de migration_pro_join.sql
-- =============================================================================

create or replace function public.pro_delete_tasting(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_name text;
  v_id uuid;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_id := v_tasting.id;
  v_name := v_tasting.name;

  delete from public.pro_tastings where id = v_id;

  return jsonb_build_object(
    'ok', true,
    'tasting_id', v_id,
    'name', v_name
  );
end;
$$;

revoke all on function public.pro_delete_tasting(text) from public;
grant execute on function public.pro_delete_tasting(text) to anon, authenticated;

create or replace function public.pro_delete_tasting_by_pin(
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
  v_name text;
  v_id uuid;
begin
  perform public.pro_assert_admin_pin(p_pin);

  if p_tasting_id is null then
    raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then
    raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_id := v_tasting.id;
  v_name := v_tasting.name;

  delete from public.pro_tastings where id = v_id;

  return jsonb_build_object(
    'ok', true,
    'tasting_id', v_id,
    'name', v_name
  );
end;
$$;

revoke all on function public.pro_delete_tasting_by_pin(text, uuid) from public;
grant execute on function public.pro_delete_tasting_by_pin(text, uuid)
  to anon, authenticated;

comment on function public.pro_delete_tasting(text) is
  'Elimina cata PRO y datos (participantes, scores, feedback, enlaces). Conserva samples.';
comment on function public.pro_delete_tasting_by_pin(text, uuid) is
  'Igual que pro_delete_tasting, autenticado con PIN de organización.';
