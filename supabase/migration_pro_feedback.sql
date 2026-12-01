-- =============================================================================
-- CATARIS PRO — Encuesta opcional de experiencia (catador)
-- Ejecutar DESPUÉS de migration_pro_org_list.sql / amateur
-- =============================================================================

create table if not exists public.pro_feedback (
  id uuid primary key default gen_random_uuid(),
  tasting_id uuid not null references public.pro_tastings(id) on delete cascade,
  participant_id uuid not null references public.pro_participants(id) on delete cascade,
  easy_use text not null default '',
  improve text not null default '',
  missing text not null default '',
  created_at timestamptz not null default now(),
  unique (participant_id)
);

create index if not exists pro_feedback_tasting_idx on public.pro_feedback(tasting_id);

alter table public.pro_feedback enable row level security;

drop policy if exists pro_feedback_deny on public.pro_feedback;
create policy pro_feedback_deny on public.pro_feedback
  for all using (false) with check (false);

revoke all on public.pro_feedback from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enviar encuesta (opcional; al menos un campo no vacío)
-- -----------------------------------------------------------------------------
create or replace function public.pro_submit_feedback(
  p_token text,
  p_easy_use text,
  p_improve text,
  p_missing text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_easy text;
  v_improve text;
  v_missing text;
  v_id uuid;
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);
  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  v_easy := left(trim(coalesce(p_easy_use, '')), 2000);
  v_improve := left(trim(coalesce(p_improve, '')), 2000);
  v_missing := left(trim(coalesce(p_missing, '')), 2000);

  if length(v_easy) = 0 and length(v_improve) = 0 and length(v_missing) = 0 then
    raise exception 'FEEDBACK_EMPTY' using errcode = 'P0001';
  end if;

  insert into public.pro_feedback (
    tasting_id, participant_id, easy_use, improve, missing
  )
  values (v_part.tasting_id, v_part.id, v_easy, v_improve, v_missing)
  on conflict (participant_id) do update set
    easy_use = excluded.easy_use,
    improve = excluded.improve,
    missing = excluded.missing,
    created_at = now()
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'feedback_id', v_id,
    'participant_id', v_part.id
  );
end;
$$;

grant execute on function public.pro_submit_feedback(text, text, text, text)
  to anon, authenticated;

-- Incluir flag en open_session
create or replace function public.pro_open_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
stable
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_scores jsonb;
  v_has_feedback boolean;
begin
  if not public.pro_token_ok(p_token) then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);

  select * into v_part from public.pro_participants where access_token_hash = v_hash;
  if not found then raise exception 'TOKEN_INVALID' using errcode = 'P0001'; end if;
  if v_part.revoked_at is not null then raise exception 'TOKEN_REVOKED' using errcode = 'P0001'; end if;

  select * into v_tasting from public.pro_tastings where id = v_part.tasting_id;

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
      'sample_id', sc.sample_id, 'criteria', sc.criteria, 'total', sc.total,
      'medal', sc.medal, 'completed', sc.completed, 'notes', sc.notes,
      'tags', coalesce(sc.tags, '[]'::jsonb),
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.participant_id = v_part.id;

  select exists(
    select 1 from public.pro_feedback f where f.participant_id = v_part.id
  ) into v_has_feedback;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'taster_mode', v_part.taster_mode,
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'can_edit', (v_tasting.status = 'open'),
    'feedback_submitted', v_has_feedback,
    'wines', v_wines,
    'scores', v_scores
  );
end;
$$;
