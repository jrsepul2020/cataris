-- Editar / añadir / quitar vinos de una cata PRO (máximo 5)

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
  return replace(gen_random_uuid()::text, '-', '');
end;
$$;

revoke all on function public.pro_new_sample_code() from public;
grant execute on function public.pro_new_sample_code() to anon, authenticated;

create or replace function public.pro_admin_update_tasting_wine(
  p_admin_token text,
  p_sample_id uuid,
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
  v_sample public.samples%rowtype;
  v_name text := nullif(trim(coalesce(p_name, '')), '');
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  update public.samples
  set
    name = v_name,
    winery = nullif(trim(coalesce(p_winery, '')), ''),
    category = nullif(trim(coalesce(p_category, '')), ''),
    variety = nullif(trim(coalesce(p_variety, '')), ''),
    vintage = nullif(trim(coalesce(p_vintage, '')), ''),
    updated_at = now()
  where id = p_sample_id
  returning * into v_sample;

  return jsonb_build_object(
    'sample_id', v_sample.id,
    'name', v_sample.name,
    'winery', v_sample.winery,
    'category', v_sample.category,
    'variety', v_sample.variety,
    'vintage', v_sample.vintage
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting_wine(text, uuid, text, text, text, text, text) from public;
grant execute on function public.pro_admin_update_tasting_wine(text, uuid, text, text, text, text, text)
  to anon, authenticated;

create or replace function public.pro_admin_update_tasting_wine_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_sample_id uuid,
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
  v_sample public.samples%rowtype;
  v_name text := nullif(trim(coalesce(p_name, '')), '');
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  update public.samples
  set
    name = v_name,
    winery = nullif(trim(coalesce(p_winery, '')), ''),
    category = nullif(trim(coalesce(p_category, '')), ''),
    variety = nullif(trim(coalesce(p_variety, '')), ''),
    vintage = nullif(trim(coalesce(p_vintage, '')), ''),
    updated_at = now()
  where id = p_sample_id
  returning * into v_sample;

  return jsonb_build_object(
    'sample_id', v_sample.id,
    'name', v_sample.name,
    'winery', v_sample.winery,
    'category', v_sample.category,
    'variety', v_sample.variety,
    'vintage', v_sample.vintage
  );
end;
$$;

revoke all on function public.pro_admin_update_tasting_wine_by_pin(text, uuid, uuid, text, text, text, text, text) from public;
grant execute on function public.pro_admin_update_tasting_wine_by_pin(text, uuid, uuid, text, text, text, text, text)
  to anon, authenticated;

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

  -- Ver migration_pro_edit_wines_code_fix.sql (código automático + code opcional)
  insert into public.samples (code, name, winery, category, variety, vintage, sort_order)
  values (
    public.pro_new_sample_code(),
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
    'name', v_name,
    'winery', nullif(trim(coalesce(p_winery, '')), ''),
    'category', nullif(trim(coalesce(p_category, '')), ''),
    'variety', nullif(trim(coalesce(p_variety, '')), ''),
    'vintage', nullif(trim(coalesce(p_vintage, '')), ''),
    'wine_count', v_order
  );
end;
$$;

revoke all on function public.pro_admin_add_tasting_wine(text, text, text, text, text, text) from public;
grant execute on function public.pro_admin_add_tasting_wine(text, text, text, text, text, text)
  to anon, authenticated;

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

  insert into public.samples (code, name, winery, category, variety, vintage, sort_order)
  values (
    public.pro_new_sample_code(),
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
    'name', v_name,
    'winery', nullif(trim(coalesce(p_winery, '')), ''),
    'category', nullif(trim(coalesce(p_category, '')), ''),
    'variety', nullif(trim(coalesce(p_variety, '')), ''),
    'vintage', nullif(trim(coalesce(p_vintage, '')), ''),
    'wine_count', v_order
  );
end;
$$;

revoke all on function public.pro_admin_add_tasting_wine_by_pin(text, uuid, text, text, text, text, text) from public;
grant execute on function public.pro_admin_add_tasting_wine_by_pin(text, uuid, text, text, text, text, text)
  to anon, authenticated;

create or replace function public.pro_admin_remove_tasting_wine(
  p_admin_token text,
  p_sample_id uuid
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

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;
  if v_count <= 1 then
    raise exception 'WINE_MIN' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  delete from public.pro_scores
  where tasting_id = v_tasting.id and sample_id = p_sample_id;

  delete from public.pro_tasting_samples
  where tasting_id = v_tasting.id and sample_id = p_sample_id;

  -- Reordenar
  with ordered as (
    select sample_id, row_number() over (order by sort_order) as n
    from public.pro_tasting_samples
    where tasting_id = v_tasting.id
  )
  update public.pro_tasting_samples ts
  set sort_order = ordered.n
  from ordered
  where ts.tasting_id = v_tasting.id and ts.sample_id = ordered.sample_id;

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;

  return jsonb_build_object(
    'ok', true,
    'sample_id', p_sample_id,
    'wine_count', v_count
  );
end;
$$;

revoke all on function public.pro_admin_remove_tasting_wine(text, uuid) from public;
grant execute on function public.pro_admin_remove_tasting_wine(text, uuid)
  to anon, authenticated;

create or replace function public.pro_admin_remove_tasting_wine_by_pin(
  p_pin text,
  p_tasting_id uuid,
  p_sample_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_count int;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  if v_tasting.status <> 'open' then
    raise exception 'TASTING_CLOSED' using errcode = 'P0001';
  end if;

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;
  if v_count <= 1 then
    raise exception 'WINE_MIN' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  delete from public.pro_scores
  where tasting_id = v_tasting.id and sample_id = p_sample_id;

  delete from public.pro_tasting_samples
  where tasting_id = v_tasting.id and sample_id = p_sample_id;

  with ordered as (
    select sample_id, row_number() over (order by sort_order) as n
    from public.pro_tasting_samples
    where tasting_id = v_tasting.id
  )
  update public.pro_tasting_samples ts
  set sort_order = ordered.n
  from ordered
  where ts.tasting_id = v_tasting.id and ts.sample_id = ordered.sample_id;

  select count(*)::int into v_count
  from public.pro_tasting_samples where tasting_id = v_tasting.id;

  return jsonb_build_object(
    'ok', true,
    'sample_id', p_sample_id,
    'wine_count', v_count
  );
end;
$$;

revoke all on function public.pro_admin_remove_tasting_wine_by_pin(text, uuid, uuid) from public;
grant execute on function public.pro_admin_remove_tasting_wine_by_pin(text, uuid, uuid)
  to anon, authenticated;
