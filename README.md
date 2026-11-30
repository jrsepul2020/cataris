# CATARIS

PWA de cata profesional para **registrar muestras de vino**, **puntuarlas** (ficha de cata) y **guardarlas en Supabase**.

Compatible con **móvil, tablet y escritorio** (vertical y horizontal), instalable en **Android e iOS**.

## Stack

- Vite + React + TypeScript
- Tailwind CSS v4
- React Router
- Supabase (`@supabase/supabase-js`)
- `vite-plugin-pwa` (manifest + service worker)

## Pantallas

| Ruta | Función |
|------|---------|
| `/` | Panel principal / dashboard |
| `/ficha` | Ficha de cata (11 criterios OIV-style) |
| `/muestras` | Registrar / eliminar muestras |
| `/configuracion` | Perfil, evento y umbrales de medalla |

## Criterios de puntuación

- **Vista** — Limpidez (5/3/1), Color y matices (5–1)
- **Olfato** — Pureza, Intensidad aromática, Complejidad (10–6)
- **Sabor** — Pureza, Intensidad, Estructura, Persistencia (10–6)
- **Global** — Equilibrio, Valoración general (10–6)

Medallas según la norma OIV: Gran oro ≥92 · Oro ≥85 · Plata ≥82 (sin bronce).

## Arranque rápido (modo demo)

Sin Supabase la app funciona en **localStorage**:

```bash
npm install
npm run dev
```

## Conectar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En el SQL Editor, ejecuta `supabase/schema.sql`.
3. Copia `.env.example` a `.env` y rellena:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

4. Reinicia `npm run dev`.

## PWA

```bash
npm run build
npm run preview
```

Instálala desde el navegador (Añadir a pantalla de inicio en iOS / Instalar app en Android/Chrome).

## Scripts

- `npm run dev` — desarrollo
- `npm run build` — build de producción + PWA
- `npm run preview` — previsualizar build
- `npm run lint` — oxlint
