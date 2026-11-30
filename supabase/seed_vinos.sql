-- CATARIS — 5 vinos reales de ejemplo
insert into public.samples (code, name, winery, category, variety, vintage, notes, sort_order) values
  ('2001', 'Vega Sicilia Único', 'Bodegas Vega Sicilia', 'Vinos Tranquilos', 'Tinto Fino, Cabernet Sauvignon', '2014', 'DO Ribera del Duero · Tinto', 5),
  ('2002', 'Marqués de Riscal Reserva', 'Herederos del Marqués de Riscal', 'Vinos Tranquilos', 'Tempranillo, Graciano, Mazuelo', '2019', 'DOCa Rioja · Tinto', 6),
  ('2003', 'Pazo de Señoráns Albariño', 'Pazo de Señoráns', 'Vinos Tranquilos', 'Albariño', '2023', 'DO Rías Baixas · Blanco', 7),
  ('2004', 'Reserva de la Familia Brut Nature', 'Juvé & Camps', 'Espumosos', 'Macabeo, Xarel·lo, Parellada', '2020', 'DO Cava · Espumoso', 8),
  ('2005', 'Tío Pepe Fino', 'González Byass', 'Generosos', 'Palomino Fino', null, 'DO Jerez-Xérès-Sherry · Fino', 9)
on conflict (code) do nothing;
