-- CATARIS — Esquema Supabase
-- Ejecutar en el SQL Editor de tu proyecto Supabase

create extension if not exists "pgcrypto";

-- Perfil del catador / configuración de sesión
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Catador',
  role text not null default 'Catador',
  table_number text not null default '1',
  event_name text not null default 'CATARIS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Muestras de vino a catar
create table if not exists public.samples (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text,
  category text,
  winery text,
  variety text,
  vintage text,
  notes text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (code)
);

alter table public.samples add column if not exists category text;
alter table public.samples add column if not exists winery text;

-- Puntuaciones por muestra (una ficha por catador/sesión)
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  sample_id uuid not null references public.samples(id) on delete cascade,
  taster_name text not null default 'cataris',
  criteria jsonb not null default '{}'::jsonb,
  total int not null default 0,
  medal text,
  completed boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sample_id, taster_name)
);

-- Migración si la tabla ya existía sin notes
alter table public.scores add column if not exists notes text not null default '';

create index if not exists scores_sample_id_idx on public.scores(sample_id);
create index if not exists samples_sort_order_idx on public.samples(sort_order);

alter table public.profiles enable row level security;
alter table public.samples enable row level security;
alter table public.scores enable row level security;

-- Políticas abiertas para demo / panel de cata (ajusta según autenticación)
create policy "profiles_all" on public.profiles for all using (true) with check (true);
create policy "samples_all" on public.samples for all using (true) with check (true);
create policy "scores_all" on public.scores for all using (true) with check (true);

-- Datos de ejemplo
insert into public.samples (code, name, category, sort_order) values
  ('9650', 'Vino tinto reserva', 'Vinos Tranquilos', 1),
  ('9651', 'Vino blanco joven', 'Vinos Tranquilos', 2),
  ('9652', 'Espumoso brut', 'Espumosos', 3)
on conflict (code) do nothing;

insert into public.profiles (name, role, table_number, event_name)
select 'Catador', '', '', ''
where not exists (select 1 from public.profiles limit 1);
