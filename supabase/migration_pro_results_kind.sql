-- Incluir tasting_kind (y meta) en el enlace público de resultados.
-- Ejecutar en SQL Editor de Supabase.

create or replace function public.pro_open_results(p_token text)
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
  if not public.pro_token_ok(p_token) then
    raise exception 'RESULTS_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);
  select * into v_tasting from public.pro_tastings where results_token_hash = v_hash;
  if not found then raise exception 'RESULTS_TOKEN_INVALID' using errcode = 'P0001'; end if;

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
  where p.tasting_id = v_tasting.id and p.revoked_at is null;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'participant_id', sc.participant_id, 'sample_id', sc.sample_id,
      'total', sc.total, 'medal', sc.medal, 'completed', sc.completed,
      'notes', sc.notes, 'tags', coalesce(sc.tags, '[]'::jsonb)
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.tasting_id = v_tasting.id and sc.completed = true;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'created_at', v_tasting.created_at,
    'tasting_kind', coalesce(v_tasting.tasting_kind, 'mixed'),
    'tasting_date', coalesce(
      v_tasting.tasting_date,
      (v_tasting.created_at at time zone 'Europe/Madrid')::date
    ),
    'notes', coalesce(v_tasting.notes, ''),
    'wines', v_wines,
    'participants', v_participants,
    'scores', v_scores
  );
end;
$$;

revoke all on function public.pro_open_results(text) from public;
grant execute on function public.pro_open_results(text) to anon, authenticated;

notify pgrst, 'reload schema';
