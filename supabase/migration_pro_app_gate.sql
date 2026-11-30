-- =============================================================================
-- Candado de la app clásica: verificar PIN sin exponerlo al frontend
-- Ejecutar en el SQL Editor (después de migration_pro_ux.sql)
-- =============================================================================

create or replace function public.pro_verify_pin(p_pin text)
returns jsonb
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

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.pro_verify_pin(text) from public;
grant execute on function public.pro_verify_pin(text) to anon, authenticated;
