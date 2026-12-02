-- Fix: samples.code puede ser NOT NULL en algunos proyectos.
-- 1) Hacer code opcional
-- 2) Generar código automático al añadir vino a una cata PRO

alter table public.samples alter column code drop not null;

create or replace function public.pro_new_sample_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_digits int;
  v_min int;
  v_span int;
  v_attempt int;
begin
  for v_digits in 4..8 loop
    v_min := (10 ^ (v_digits - 1))::int;
    v_span := (9 * v_min)::int;
    for v_attempt in 1..40 loop
      v_code := (v_min + floor(random() * v_span)::int)::text;
      if not exists (select 1 from public.samples where code = v_code) then
        return v_code;
      end if;
    end loop;
  end loop;
  -- Fallback único
  return replace(gen_random_uuid()::text, '-', '');
end;
$$;

revoke all on function public.pro_new_sample_code() from public;
grant execute on function public.pro_new_sample_code() to anon, authenticated;

create or replace function public.pro_admin_add_tasting_wine(
  p_admin_token text,
  p_name text,
  p_winery text default null,
  p_category text default null,
  p_variety text default null,
  p_vintage text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_count int;
  v_name text := nullif(trim(coalesce(p_name, '')), '');
  v_sample_id uuid;
  v_order int;
  v_code text;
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

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;
  if v_count >= 5 then
    raise exception 'WINE_LIMIT' using errcode = 'P0001';
  end if;

  v_code := public.pro_new_sample_code();

  insert into public.samples (code, name, winery, category, variety, vintage, sort_order)
  values (
    v_code,
    v_name,
    nullif(trim(coalesce(p_winery, '')), ''),
    nullif(trim(coalesce(p_category, '')), ''),
    nullif(trim(coalesce(p_variety, '')), ''),
    nullif(trim(coalesce(p_vintage, '')), ''),
    coalesce((select max(sort_order) from public.samples), 0) + 1
  )
  returning id into v_sample_id;

  v_order := v_count + 1;
  insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
  values (v_tasting.id, v_sample_id, v_order);

  return jsonb_build_object(
    'sample_id', v_sample_id,
    'sort_order', v_order,
    'code', v_code,
    'name', v_name,
    'winery', nullif(trim(coalesce(p_winery, '')), ''),
    'category', nullif(trim(coalesce(p_category, '')), ''),
    'variety', nullif(trim(coalesce(p_variety, '')), ''),
    'vintage', nullif(trim(coalesce(p_vintage, '')), ''),
    'wine_count', v_order
  );
end;
$$;

create or replace function public.pro_admin_add_tasting_wine_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_name text,
  p_winery text default null,
  p_category text default null,
  p_variety text default null,
  p_vintage text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_count int;
  v_name text := nullif(trim(coalesce(p_name, '')), '');
  v_sample_id uuid;
  v_order int;
  v_code text;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  if v_tasting.status <> 'open' then
    raise exception 'TASTING_CLOSED' using errcode = 'P0001';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;
  if v_count >= 5 then
    raise exception 'WINE_LIMIT' using errcode = 'P0001';
  end if;

  v_code := public.pro_new_sample_code();

  insert into public.samples (code, name, winery, category, variety, vintage, sort_order)
  values (
    v_code,
    v_name,
    nullif(trim(coalesce(p_winery, '')), ''),
    nullif(trim(coalesce(p_category, '')), ''),
    nullif(trim(coalesce(p_variety, '')), ''),
    nullif(trim(coalesce(p_vintage, '')), ''),
    coalesce((select max(sort_order) from public.samples), 0) + 1
  )
  returning id into v_sample_id;

  v_order := v_count + 1;
  insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
  values (v_tasting.id, v_sample_id, v_order);

  return jsonb_build_object(
    'sample_id', v_sample_id,
    'sort_order', v_order,
    'code', v_code,
    'name', v_name,
    'winery', nullif(trim(coalesce(p_winery, '')), ''),
    'category', nullif(trim(coalesce(p_category, '')), ''),
    'variety', nullif(trim(coalesce(p_variety, '')), ''),
    'vintage', nullif(trim(coalesce(p_vintage, '')), ''),
    'wine_count', v_order
  );
end;
$$;
