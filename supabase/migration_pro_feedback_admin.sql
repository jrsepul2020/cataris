-- Mostrar encuestas de feedback en el panel organizador (admin_open).
-- Ejecutar en SQL Editor de Supabase.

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
  v_feedback jsonb;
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

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', f.id,
      'participant_id', f.participant_id,
      'display_name', coalesce(p.display_name, 'Catador'),
      'easy_use', coalesce(f.easy_use, ''),
      'improve', coalesce(f.improve, ''),
      'missing', coalesce(f.missing, ''),
      'created_at', f.created_at
    ) order by f.created_at desc
  ), '[]'::jsonb)
  into v_feedback
  from public.pro_feedback f
  left join public.pro_participants p on p.id = f.participant_id
  where f.tasting_id = v_tasting.id;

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
    'wines', v_wines,
    'participants', v_participants,
    'scores', v_scores,
    'feedback', v_feedback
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
  v_feedback jsonb;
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

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', f.id,
      'participant_id', f.participant_id,
      'display_name', coalesce(p.display_name, 'Catador'),
      'easy_use', coalesce(f.easy_use, ''),
      'improve', coalesce(f.improve, ''),
      'missing', coalesce(f.missing, ''),
      'created_at', f.created_at
    ) order by f.created_at desc
  ), '[]'::jsonb)
  into v_feedback
  from public.pro_feedback f
  left join public.pro_participants p on p.id = f.participant_id
  where f.tasting_id = v_tasting.id;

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
    'wines', v_wines,
    'participants', v_participants,
    'scores', v_scores,
    'feedback', v_feedback
  );
end;
$$;

revoke all on function public.pro_admin_open(text) from public;
revoke all on function public.pro_admin_open_by_pin(text, uuid) from public;
grant execute on function public.pro_admin_open(text) to anon, authenticated;
grant execute on function public.pro_admin_open_by_pin(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
