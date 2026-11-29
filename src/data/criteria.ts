import type { CategoryDef, Medal, ScoreMap } from '../types'

export const CATEGORIES: CategoryDef[] = [
  {
    id: 'vista',
    label: 'VISTA',
    accent: '#b8865b',
    criteria: [
      { id: 'limpidez', label: 'Limpidez', options: [5, 3, 1] },
      { id: 'color', label: 'Color y matices', options: [5, 4, 3, 2, 1] },
    ],
  },
  {
    id: 'olfato',
    label: 'OLFATO',
    accent: '#7d6b8f',
    criteria: [
      { id: 'olfato_pureza', label: 'Pureza', options: [10, 9, 8, 7, 6] },
      {
        id: 'intensidad_aromatica',
        label: 'Intensidad aromática',
        options: [10, 9, 8, 7, 6],
      },
      {
        id: 'complejidad_aromatica',
        label: 'Complejidad aromática',
        options: [10, 9, 8, 7, 6],
      },
    ],
  },
  {
    id: 'sabor',
    label: 'SABOR',
    accent: '#5f7f68',
    criteria: [
      { id: 'sabor_pureza', label: 'Pureza', options: [10, 9, 8, 7, 6] },
      {
        id: 'intensidad_sabores',
        label: 'Intensidad sabores',
        options: [10, 9, 8, 7, 6],
      },
      {
        id: 'estructura',
        label: 'Estructura y complejidad',
        options: [10, 9, 8, 7, 6],
      },
      { id: 'persistencia', label: 'Persistencia', options: [10, 9, 8, 7, 6] },
    ],
  },
  {
    id: 'global',
    label: 'GLOBAL',
    accent: '#9a5b5b',
    criteria: [
      {
        id: 'equilibrio',
        label: 'Equilibrio y armonía',
        options: [10, 9, 8, 7, 6],
      },
      {
        id: 'valoracion',
        label: 'Valoración general',
        options: [10, 9, 8, 7, 6],
      },
    ],
  },
]

export const ALL_CRITERIA = CATEGORIES.flatMap((c) => c.criteria)
export const TOTAL_CRITERIA = ALL_CRITERIA.length
export const MAX_SCORE = ALL_CRITERIA.reduce(
  (sum, c) => sum + Math.max(...c.options),
  0,
)

/** Cabeceras de calidad (5 columnas) del baremo OIV */
export const QUALITY_HEADERS = [
  { id: 'excelente', label: 'Excelente', tone: 'excelente' },
  { id: 'muy_bueno', label: 'Muy bueno', tone: 'muy_bueno' },
  { id: 'bueno', label: 'Bueno', tone: 'bueno' },
  { id: 'adecuado', label: 'Adecuado', tone: 'adecuado' },
  { id: 'insuficiente', label: 'Insuficiente', tone: 'insuficiente' },
] as const

export type QualityTone = (typeof QUALITY_HEADERS)[number]['tone']

/** Posición de cada opción en las 5 columnas de calidad */
export function optionColumnIndex(value: number, options: number[]): number {
  if (options.length === 5) return options.indexOf(value)
  // Escalas cortas (ej. limpidez 5,3,1) → columnas 0, 2, 4
  if (options.length === 3) {
    const i = options.indexOf(value)
    return i === 0 ? 0 : i === 1 ? 2 : 4
  }
  const i = options.indexOf(value)
  return i < 0 ? 0 : Math.min(4, i)
}

export function toneForColumn(col: number): QualityTone {
  return QUALITY_HEADERS[col]?.tone ?? 'bueno'
}

/** Baremo por defecto (= oficial OIV habitual) */
export const DEFAULT_THRESHOLDS = {
  gran_oro: 92,
  oro: 85,
  plata: 80,
  bronce: 75,
}

/** Baremo oficial OIV / concursos (mismo que default; editable en config) */
export const OFFICIAL_THRESHOLDS = {
  gran_oro: 92,
  oro: 85,
  plata: 80,
  bronce: 75,
}

export function calcTotal(scores: ScoreMap): number {
  return Object.values(scores).reduce((sum, v) => sum + (v ?? 0), 0)
}

export function calcCompleted(scores: ScoreMap): number {
  return ALL_CRITERIA.filter((c) => scores[c.id] != null).length
}

export function isComplete(scores: ScoreMap): boolean {
  return calcCompleted(scores) === TOTAL_CRITERIA
}

export function getMedal(
  total: number,
  complete: boolean,
  thresholds = DEFAULT_THRESHOLDS,
): Medal {
  if (!complete) return 'pendiente'
  if (total >= thresholds.gran_oro) return 'gran_oro'
  if (total >= thresholds.oro) return 'oro'
  if (total >= thresholds.plata) return 'plata'
  if (total >= thresholds.bronce) return 'bronce'
  return 'sin_medalla'
}

export function medalLabel(medal: Medal): string {
  const map: Record<Medal, string> = {
    gran_oro: 'Gran oro',
    oro: 'Oro',
    plata: 'Plata',
    bronce: 'Bronce',
    sin_medalla: 'Sin medalla',
    pendiente: 'Medalla pendiente',
  }
  return map[medal]
}

/** Color de fondo del botón según valor relativo a su escala */
export function optionTone(
  value: number,
  options: number[],
): 'high' | 'mid' | 'low' {
  const max = Math.max(...options)
  const min = Math.min(...options)
  const span = max - min || 1
  const ratio = (value - min) / span
  if (ratio >= 0.66) return 'high'
  if (ratio >= 0.33) return 'mid'
  return 'low'
}
