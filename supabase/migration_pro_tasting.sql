-- =============================================================================
-- CATARIS PRO — Cata privada (tablas independientes + RPC SECURITY DEFINER)
-- Ejecutar en el SQL Editor de Supabase.
-- NO modifica samples / scores / profiles existentes.
-- =============================================================================

create extension if not exists "pgcrypto" with schema extensions;

-- -----------------------------------------------------------------------------
-- Config (bootstrap para crear la primera cata sin login)
-- -----------------------------------------------------------------------------
create table if not exists public.pro_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- Secreto de arranque por defecto. Cámbialo tras la prueba:
--   select encode(extensions.digest(convert_to('tu-secreto-nuevo', 'UTF8'), 'sha256'), 'hex');
--   update pro_config set value = '<hash>' where key = 'bootstrap_secret_hash';
insert into public.pro_config (key, value)
values (
  'bootstrap_secret_hash',
  encode(extensions.digest(convert_to('cataris-pro-bootstrap-2026', 'UTF8'), 'sha256'), 'hex')
)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Tablas PRO
-- -----------------------------------------------------------------------------
create table if not exists public.pro_tastings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'open'
    check (status in ('open', 'closed')),
  admin_token_hash text not null unique,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pro_participants (
  id uuid primary key default gen_random_uuid(),
  tasting_id uuid not null references public.pro_tastings(id) on delete cascade,
  display_name text not null,
  access_token_hash text not null unique,
  sort_order int not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists pro_participants_tasting_idx
  on public.pro_participants(tasting_id);

create table if not exists public.pro_tasting_samples (
  tasting_id uuid not null references public.pro_tastings(id) on delete cascade,
  sample_id uuid not null references public.samples(id) on delete restrict,
  sort_order int not null default 0,
  primary key (tasting_id, sample_id)
);

create index if not exists pro_tasting_samples_sample_idx
  on public.pro_tasting_samples(sample_id);

create table if not exists public.pro_scores (
  id uuid primary key default gen_random_uuid(),
  tasting_id uuid not null references public.pro_tastings(id) on delete cascade,
  participant_id uuid not null references public.pro_participants(id) on delete cascade,
  sample_id uuid not null references public.samples(id) on delete restrict,
  criteria jsonb not null default '{}'::jsonb,
  total int not null default 0,
  medal text,
  completed boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (participant_id, sample_id)
);

create index if not exists pro_scores_tasting_idx on public.pro_scores(tasting_id);
create index if not exists pro_scores_participant_idx on public.pro_scores(participant_id);

-- -----------------------------------------------------------------------------
-- RLS: denegar TODO acceso directo (anon / authenticated). Solo RPC.
-- -----------------------------------------------------------------------------
alter table public.pro_config enable row level security;
alter table public.pro_tastings enable row level security;
alter table public.pro_participants enable row level security;
alter table public.pro_tasting_samples enable row level security;
alter table public.pro_scores enable row level security;

drop policy if exists pro_config_deny on public.pro_config;
create policy pro_config_deny on public.pro_config
  for all to anon, authenticated using (false) with check (false);

drop policy if exists pro_tastings_deny on public.pro_tastings;
create policy pro_tastings_deny on public.pro_tastings
  for all to anon, authenticated using (false) with check (false);

drop policy if exists pro_participants_deny on public.pro_participants;
create policy pro_participants_deny on public.pro_participants
  for all to anon, authenticated using (false) with check (false);

drop policy if exists pro_tasting_samples_deny on public.pro_tasting_samples;
create policy pro_tasting_samples_deny on public.pro_tasting_samples
  for all to anon, authenticated using (false) with check (false);

drop policy if exists pro_scores_deny on public.pro_scores;
create policy pro_scores_deny on public.pro_scores
  for all to anon, authenticated using (false) with check (false);

-- Revocar grants de lectura/escritura directa por si acaso
revoke all on public.pro_config from anon, authenticated;
revoke all on public.pro_tastings from anon, authenticated;
revoke all on public.pro_participants from anon, authenticated;
revoke all on public.pro_tasting_samples from anon, authenticated;
revoke all on public.pro_scores from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Helpers internos
-- -----------------------------------------------------------------------------
create or replace function public.pro_hash_token(p_token text)
returns text
language sql
immutable
strict
set search_path = public, extensions
as $$
  select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

create or replace function public.pro_new_token()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select encode(extensions.gen_random_bytes(32), 'hex');
$$;

revoke all on function public.pro_hash_token(text) from public;
revoke all on function public.pro_new_token() from public;

-- -----------------------------------------------------------------------------
-- pro_create_tasting
-- Crea una cata con N participantes y las muestras indicadas (ids existentes).
-- Requiere el secreto de bootstrap. Devuelve tokens en claro UNA sola vez.
-- -----------------------------------------------------------------------------
create or replace function public.pro_create_tasting(
  p_bootstrap_secret text,
  p_name text,
  p_sample_ids uuid[],
  p_participant_names text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected text;
  v_tasting_id uuid;
  v_admin_token text;
  v_admin_hash text;
  v_names text[];
  v_sample uuid;
  v_i int;
  v_token text;
  v_participants jsonb := '[]'::jsonb;
  v_part_id uuid;
begin
  if p_bootstrap_secret is null or length(trim(p_bootstrap_secret)) = 0 then
    raise exception 'BOOTSTRAP_REQUIRED' using errcode = 'P0001';
  end if;

  select value into v_expected
  from public.pro_config
  where key = 'bootstrap_secret_hash';

  if v_expected is null
     or public.pro_hash_token(p_bootstrap_secret) is distinct from v_expected then
    raise exception 'BOOTSTRAP_INVALID' using errcode = 'P0001';
  end if;

  if p_name is null or length(trim(p_name)) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  if p_sample_ids is null or cardinality(p_sample_ids) < 1 then
    raise exception 'SAMPLES_REQUIRED' using errcode = 'P0001';
  end if;

  if p_participant_names is null or cardinality(p_participant_names) < 1 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  -- Muestras deben existir y no repetirse
  if (
    select count(distinct x) from unnest(p_sample_ids) as t(x)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_DUPLICATE' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.samples s where s.id = any (p_sample_ids)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_names := array(
    select trim(n) from unnest(p_participant_names) as n where length(trim(n)) > 0
  );
  if cardinality(v_names) <> cardinality(p_participant_names) then
    raise exception 'PARTICIPANT_NAME_INVALID' using errcode = 'P0001';
  end if;

  v_admin_token := public.pro_new_token();
  v_admin_hash := public.pro_hash_token(v_admin_token);

  insert into public.pro_tastings (name, status, admin_token_hash)
  values (trim(p_name), 'open', v_admin_hash)
  returning id into v_tasting_id;

  for v_i in 1 .. cardinality(p_sample_ids) loop
    v_sample := p_sample_ids[v_i];
    insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
    values (v_tasting_id, v_sample, v_i);
  end loop;

  for v_i in 1 .. cardinality(v_names) loop
    v_token := public.pro_new_token();
    insert into public.pro_participants (
      tasting_id, display_name, access_token_hash, sort_order
    )
    values (
      v_tasting_id, v_names[v_i], public.pro_hash_token(v_token), v_i
    )
    returning id into v_part_id;

    v_participants := v_participants || jsonb_build_array(
      jsonb_build_object(
        'id', v_part_id,
        'display_name', v_names[v_i],
        'sort_order', v_i,
        'access_token', v_token
      )
    );
  end loop;

  return jsonb_build_object(
    'tasting_id', v_tasting_id,
    'name', trim(p_name),
    'status', 'open',
    'admin_token', v_admin_token,
    'participants', v_participants,
    'sample_ids', to_jsonb(p_sample_ids)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_open_session — catador abre su enlace
-- -----------------------------------------------------------------------------
create or replace function public.pro_open_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_scores jsonb;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);

  select * into v_part
  from public.pro_participants
  where access_token_hash = v_hash;

  if not found then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  if v_part.revoked_at is not null then
    raise exception 'TOKEN_REVOKED' using errcode = 'P0001';
  end if;

  select * into v_tasting
  from public.pro_tastings
  where id = v_part.tasting_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', s.id,
      'sort_order', ts.sort_order,
      'code', s.code,
      'name', s.name,
      'winery', s.winery,
      'category', s.category,
      'variety', s.variety,
      'vintage', s.vintage
    )
    order by ts.sort_order
  ), '[]'::jsonb)
  into v_wines
  from public.pro_tasting_samples ts
  join public.samples s on s.id = ts.sample_id
  where ts.tasting_id = v_tasting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', sc.sample_id,
      'criteria', sc.criteria,
      'total', sc.total,
      'medal', sc.medal,
      'completed', sc.completed,
      'notes', sc.notes,
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.participant_id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'tasting_id', v_tasting.id,
    'tasting_name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'can_edit', (v_tasting.status = 'open'),
    'wines', v_wines,
    'scores', v_scores
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_upsert_score — grabar / modificar puntuación del catador
-- -----------------------------------------------------------------------------
create or replace function public.pro_upsert_score(
  p_token text,
  p_sample_id uuid,
  p_criteria jsonb,
  p_notes text,
  p_total int,
  p_medal text,
  p_completed boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_part public.pro_participants%rowtype;
  v_tasting public.pro_tastings%rowtype;
  v_score public.pro_scores%rowtype;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_token);

  select * into v_part
  from public.pro_participants
  where access_token_hash = v_hash;

  if not found then
    raise exception 'TOKEN_INVALID' using errcode = 'P0001';
  end if;

  if v_part.revoked_at is not null then
    raise exception 'TOKEN_REVOKED' using errcode = 'P0001';
  end if;

  select * into v_tasting
  from public.pro_tastings
  where id = v_part.tasting_id;

  if v_tasting.status <> 'open' then
    raise exception 'TASTING_CLOSED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.pro_tasting_samples
    where tasting_id = v_tasting.id and sample_id = p_sample_id
  ) then
    raise exception 'SAMPLE_NOT_IN_TASTING' using errcode = 'P0001';
  end if;

  insert into public.pro_scores (
    tasting_id, participant_id, sample_id,
    criteria, total, medal, completed, notes, updated_at
  )
  values (
    v_tasting.id, v_part.id, p_sample_id,
    coalesce(p_criteria, '{}'::jsonb),
    coalesce(p_total, 0),
    p_medal,
    coalesce(p_completed, false),
    coalesce(p_notes, ''),
    now()
  )
  on conflict (participant_id, sample_id) do update set
    criteria = excluded.criteria,
    total = excluded.total,
    medal = excluded.medal,
    completed = excluded.completed,
    notes = excluded.notes,
    updated_at = now()
  returning * into v_score;

  return jsonb_build_object(
    'id', v_score.id,
    'sample_id', v_score.sample_id,
    'criteria', v_score.criteria,
    'total', v_score.total,
    'medal', v_score.medal,
    'completed', v_score.completed,
    'notes', v_score.notes,
    'updated_at', v_score.updated_at
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_admin_open — panel del administrador
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_open(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_wines jsonb;
  v_participants jsonb;
  v_scores jsonb;
begin
  if p_admin_token is null or length(p_admin_token) < 32 then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);

  select * into v_tasting
  from public.pro_tastings
  where admin_token_hash = v_hash;

  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sample_id', s.id,
      'sort_order', ts.sort_order,
      'code', s.code,
      'name', s.name,
      'winery', s.winery,
      'category', s.category,
      'variety', s.variety,
      'vintage', s.vintage
    )
    order by ts.sort_order
  ), '[]'::jsonb)
  into v_wines
  from public.pro_tasting_samples ts
  join public.samples s on s.id = ts.sample_id
  where ts.tasting_id = v_tasting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'sort_order', p.sort_order,
      'revoked', (p.revoked_at is not null),
      'revoked_at', p.revoked_at
    )
    order by p.sort_order
  ), '[]'::jsonb)
  into v_participants
  from public.pro_participants p
  where p.tasting_id = v_tasting.id;

  -- Todas las puntuaciones de la cata (admin). Sin tokens.
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'participant_id', sc.participant_id,
      'sample_id', sc.sample_id,
      'criteria', sc.criteria,
      'total', sc.total,
      'medal', sc.medal,
      'completed', sc.completed,
      'notes', sc.notes,
      'updated_at', sc.updated_at
    )
  ), '[]'::jsonb)
  into v_scores
  from public.pro_scores sc
  where sc.tasting_id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'created_at', v_tasting.created_at,
    'wines', v_wines,
    'participants', v_participants,
    'scores', v_scores
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_admin_issue_participant_link — (re)genera token de un catador
-- Devuelve el token en claro una vez. Invalida el anterior.
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_issue_participant_link(
  p_admin_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
  v_token text;
begin
  if p_admin_token is null or length(p_admin_token) < 32 then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);

  select * into v_tasting
  from public.pro_tastings
  where admin_token_hash = v_hash;

  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  select * into v_part
  from public.pro_participants
  where id = p_participant_id and tasting_id = v_tasting.id;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_token := public.pro_new_token();

  update public.pro_participants
  set
    access_token_hash = public.pro_hash_token(v_token),
    revoked_at = null
  where id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'access_token', v_token,
    'revoked', false
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_admin_revoke_participant — revoca el enlace de un catador
-- -----------------------------------------------------------------------------
create or replace function public.pro_admin_revoke_participant(
  p_admin_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_part public.pro_participants%rowtype;
begin
  if p_admin_token is null or length(p_admin_token) < 32 then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);

  select * into v_tasting
  from public.pro_tastings
  where admin_token_hash = v_hash;

  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  select * into v_part
  from public.pro_participants
  where id = p_participant_id and tasting_id = v_tasting.id;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Rotar el hash a un valor aleatorio para invalidar el enlace actual
  -- y marcar revoked_at
  update public.pro_participants
  set
    revoked_at = now(),
    access_token_hash = public.pro_hash_token(public.pro_new_token())
  where id = v_part.id;

  return jsonb_build_object(
    'participant_id', v_part.id,
    'display_name', v_part.display_name,
    'revoked', true
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- pro_close_tasting
-- -----------------------------------------------------------------------------
create or replace function public.pro_close_tasting(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
begin
  if p_admin_token is null or length(p_admin_token) < 32 then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  v_hash := public.pro_hash_token(p_admin_token);

  select * into v_tasting
  from public.pro_tastings
  where admin_token_hash = v_hash;

  if not found then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;

  if v_tasting.status = 'closed' then
    return jsonb_build_object(
      'tasting_id', v_tasting.id,
      'status', 'closed',
      'closed_at', v_tasting.closed_at,
      'already_closed', true
    );
  end if;

  update public.pro_tastings
  set status = 'closed', closed_at = now(), updated_at = now()
  where id = v_tasting.id
  returning * into v_tasting;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'status', v_tasting.status,
    'closed_at', v_tasting.closed_at,
    'already_closed', false
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos de ejecución RPC (anon puede llamar; la lógica valida tokens)
-- -----------------------------------------------------------------------------
revoke all on function public.pro_create_tasting(text, text, uuid[], text[]) from public;
revoke all on function public.pro_open_session(text) from public;
revoke all on function public.pro_upsert_score(text, uuid, jsonb, text, int, text, boolean) from public;
revoke all on function public.pro_admin_open(text) from public;
revoke all on function public.pro_admin_issue_participant_link(text, uuid) from public;
revoke all on function public.pro_admin_revoke_participant(text, uuid) from public;
revoke all on function public.pro_close_tasting(text) from public;

grant execute on function public.pro_create_tasting(text, text, uuid[], text[]) to anon, authenticated;
grant execute on function public.pro_open_session(text) to anon, authenticated;
grant execute on function public.pro_upsert_score(text, uuid, jsonb, text, int, text, boolean) to anon, authenticated;
grant execute on function public.pro_admin_open(text) to anon, authenticated;
grant execute on function public.pro_admin_issue_participant_link(text, uuid) to anon, authenticated;
grant execute on function public.pro_admin_revoke_participant(text, uuid) to anon, authenticated;
grant execute on function public.pro_close_tasting(text) to anon, authenticated;

-- Comentarios
comment on table public.pro_tastings is 'CATARIS PRO: catas privadas. Acceso solo vía RPC.';
comment on table public.pro_scores is 'CATARIS PRO: puntuaciones. RLS deniega acceso directo.';
