-- Añade Bodega / Empresa a las muestras
alter table public.samples add column if not exists winery text;
