import type { CategoryDef, CriterionId, Medal, ScoreMap, WineSheetKind } from '../types'

/** Ficha OIV — vinos tranquilos (100 puntos) */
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

/** Ficha OIV — espumosos (100 puntos): incluye efervescencia e impresión */
export const ESPUMOSO_CATEGORIES: CategoryDef[] = [
  {
    id: 'vista',
    label: 'VISTA',
    accent: '#b8865b',
    criteria: [
      { id: 'limpidez', label: 'Limpidez', options: [5, 3, 1] },
      { id: 'color', label: 'Color y matices', options: [5, 4, 3, 2, 1] },
      { id: 'efervescencia', label: 'Efervescencia', options: [5, 4, 3, 2, 1] },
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
      { id: 'sabor_impresion', label: 'Impresión', options: [5, 4, 3, 2, 1] },
      { id: 'sabor_pureza', label: 'Pureza', options: [10, 9, 8, 7, 6] },
      {
        id: 'intensidad_sabores',
        label: 'Intensidad de los sabores',
        options: [10, 9, 8, 7, 6],
      },
      {
        id: 'persistencia',
        label: 'Complejidad y persistencia',
        options: [10, 9, 8, 7, 6],
      },
    ],
  },
  {
    id: 'global',
    label: 'FINAL',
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

export const SHEET_KIND_LABEL: Record<WineSheetKind, string> = {
  tranquilo: 'Vino tranquilo',
  espumoso: 'Espumoso',
}

export const SHEET_KIND_CATEGORY: Record<WineSheetKind, string> = {
  tranquilo: 'Vinos Tranquilos',
  espumoso: 'Espumosos',
}

export function sheetKindFromCategory(
  category: string | null | undefined,
): WineSheetKind {
  const c = (category ?? '').trim().toLowerCase()
  if (c.includes('espumos')) return 'espumoso'
  return 'tranquilo'
}

export function categoriesForSheet(kind: WineSheetKind): CategoryDef[] {
  return kind === 'espumoso' ? ESPUMOSO_CATEGORIES : CATEGORIES
}

export function criteriaForSheet(kind: WineSheetKind) {
  return categoriesForSheet(kind).flatMap((c) => c.criteria)
}

export function totalCriteriaForSheet(kind: WineSheetKind): number {
  return criteriaForSheet(kind).length
}

export function maxScoreForSheet(kind: WineSheetKind): number {
  return criteriaForSheet(kind).reduce((sum, c) => sum + Math.max(...c.options), 0)
}

/** @deprecated Prefer criteriaForSheet — alias de tranquilos */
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

/** Norma OIV para concursos internacionales: Gran Oro ≥92, Oro ≥85, Plata ≥82 (no hay bronce) */
export const OFFICIAL_THRESHOLDS = {
  gran_oro: 92,
  oro: 85,
  plata: 82,
}

export const DEFAULT_THRESHOLDS = OFFICIAL_THRESHOLDS

export function calcTotal(scores: ScoreMap): number {
  return Object.values(scores).reduce((sum, v) => sum + (v ?? 0), 0)
}

export function calcCompleted(
  scores: ScoreMap,
  kind: WineSheetKind = 'tranquilo',
): number {
  return criteriaForSheet(kind).filter((c) => scores[c.id] != null).length
}

export function isComplete(
  scores: ScoreMap,
  kind: WineSheetKind = 'tranquilo',
): boolean {
  return calcCompleted(scores, kind) === totalCriteriaForSheet(kind)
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
  return 'sin_medalla'
}

export function medalLabel(medal: Medal): string {
  const map: Record<Medal, string> = {
    gran_oro: 'Gran oro',
    oro: 'Oro',
    plata: 'Plata',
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

export function findCriterion(
  id: CriterionId,
  kind: WineSheetKind = 'tranquilo',
) {
  return criteriaForSheet(kind).find((c) => c.id === id)
}
