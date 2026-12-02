-- =============================================================================
-- CATARIS PRO — Email opcional + consentimiento comercial al unirse
-- Ejecutar DESPUÉS de migration_pro_join.sql
-- =============================================================================

alter table public.pro_participants
  add column if not exists email text;

alter table public.pro_participants
  add column if not exists marketing_opt_in boolean not null default false;

comment on column public.pro_participants.email is
  'Email opcional del catador al unirse por enlace de grupo.';
comment on column public.pro_participants.marketing_opt_in is
  'Consentimiento voluntario a info comercial sobre la cata y CATARIS.';

-- Nueva firma: drop overload antigua
drop function if exists public.pro_join_tasting(text, text);
drop function if exists public.pro_join_tasting(text, text, text, boolean);

create or replace function public.pro_join_tasting(
  p_join_token text,
  p_display_name text,
  p_email text default null,
  p_marketing_opt_in boolean default false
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
  v_email text;
  v_opt_in boolean;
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

  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' then
    v_email := null;
  elsif v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 160 then
    raise exception 'EMAIL_INVALID' using errcode = 'P0001';
  end if;

  -- Solo tiene sentido el opt-in si hay email
  v_opt_in := coalesce(p_marketing_opt_in, false) and v_email is not null;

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
    tasting_id, display_name, access_token_hash, sort_order, taster_mode,
    email, marketing_opt_in
  )
  values (
    v_tasting.id, v_name, public.pro_hash_token(v_token), v_order, v_mode,
    v_email, v_opt_in
  )
  returning id into v_part_id;

  return jsonb_build_object(
    'participant_id', v_part_id,
    'display_name', v_name,
    'access_token', v_token,
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'tasting_kind', v_tasting.tasting_kind,
    'taster_mode', v_mode,
    'email', v_email,
    'marketing_opt_in', v_opt_in
  );
end;
$$;

revoke all on function public.pro_join_tasting(text, text, text, boolean) from public;
grant execute on function public.pro_join_tasting(text, text, text, boolean)
  to anon, authenticated;

-- Admin: incluir email y opt-in en listados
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
    'has_join_link', (v_tasting.join_token_hash is not null),
    'wines', v_wines, 'participants', v_participants, 'scores', v_scores
  );
end;
$$;
