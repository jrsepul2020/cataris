-- Ejecutar en SQL Editor si samples aún no tiene categoría
alter table public.samples add column if not exists category text;

update public.samples
set
  category = coalesce(category, case
    when code = '9652' then 'Espumosos'
    else 'Vinos Tranquilos'
  end),
  name = coalesce(nullif(name, ''), case
    when code = '9650' then 'Vino tinto reserva'
    when code = '9651' then 'Vino blanco joven'
    when code = '9652' then 'Espumoso brut'
    else 'Muestra ' || code
  end);
