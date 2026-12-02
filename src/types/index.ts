import type { ThemeId } from '../data/themes'

export type WineSheetKind = 'tranquilo' | 'espumoso'

export type CriterionId =
  | 'limpidez'
  | 'color'
  | 'efervescencia'
  | 'olfato_pureza'
  | 'intensidad_aromatica'
  | 'complejidad_aromatica'
  | 'sabor_impresion'
  | 'sabor_pureza'
  | 'intensidad_sabores'
  | 'estructura'
  | 'persistencia'
  | 'equilibrio'
  | 'valoracion'

export type CategoryId = 'vista' | 'olfato' | 'sabor' | 'global'

export type Medal =
  | 'gran_oro'
  | 'oro'
  | 'plata'
  | 'sin_medalla'
  | 'pendiente'

export interface CriterionDef {
  id: CriterionId
  label: string
  options: number[]
}

export interface CategoryDef {
  id: CategoryId
  label: string
  accent: string
  criteria: CriterionDef[]
}

export type ScoreMap = Partial<Record<CriterionId, number>>

export interface Sample {
  id: string
  /** Código / nº de muestra (opcional) */
  code?: string | null
  name?: string | null
  /** Categoría del vino (ej. Vinos Tranquilos) */
  category?: string | null
  winery?: string | null
  variety?: string | null
  vintage?: string | null
  notes?: string | null
  sort_order: number
  created_at?: string
}

export interface ScoreRecord {
  id: string
  sample_id: string
  taster_name: string
  criteria: ScoreMap
  total: number
  medal: Medal | null
  completed: boolean
  notes: string
  updated_at?: string
}

export interface Profile {
  id: string
  name: string
  role: string
  table_number: string
  event_name: string
}

export interface MedalThresholds {
  gran_oro: number
  oro: number
  plata: number
}

export interface AppSettings {
  autoSave: boolean
  showMedal: boolean
  /** Mostrar el código de muestra en fichas y listados */
  showCode: boolean
  medalThresholds: MedalThresholds
  theme: ThemeId
  appName: string
  appSubtitle: string
  /** Logo como data URL (PNG cuadrado reducido); null = icono por defecto */
  logo: string | null
}
