import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import {
  calcCompleted,
  calcTotal,
  getMedal,
  sheetKindFromCategory,
  totalCriteriaForSheet,
} from '../data/criteria'
import type { Medal, Sample, WineSheetKind } from '../types'

export type SampleStatus = 'done' | 'progress' | 'todo'

export interface SampleRow {
  sample: Sample
  sheetKind: WineSheetKind
  done: number
  total: number
  totalCriteria: number
  status: SampleStatus
  medal: Medal
  notes: string
  /** Última vez que se puntuó (ISO) */
  tastedAt?: string
}

export const STATUS_LABEL: Record<SampleStatus, string> = {
  done: 'Completada',
  progress: 'En curso',
  todo: 'Sin empezar',
}

export function useSampleRows(): SampleRow[] {
  const { samples, scores, settings } = useApp()
  return useMemo(
    () =>
      samples.map((sample) => {
        const score = scores.find((s) => s.sample_id === sample.id)
        const criteria = score?.criteria ?? {}
        const sheetKind = sheetKindFromCategory(sample.category)
        const totalCriteria = totalCriteriaForSheet(sheetKind)
        const done = calcCompleted(criteria, sheetKind)
        const total = calcTotal(criteria)
        const complete = done === totalCriteria
        return {
          sample,
          sheetKind,
          done,
          total,
          totalCriteria,
          status: complete ? 'done' : done > 0 ? 'progress' : 'todo',
          medal: getMedal(total, complete, settings.medalThresholds),
          notes: score?.notes ?? '',
          tastedAt: done > 0 ? score?.updated_at : undefined,
        }
      }),
    [samples, scores, settings.medalThresholds],
  )
}

export function wineName(sample: Sample): string {
  return sample.name?.trim() || (sample.code ? `Muestra ${sample.code}` : 'Vino sin nombre')
}

/** "Muestra 9650" si hay código y la configuración lo permite */
export function codeLabel(sample: Sample, showCode: boolean): string | null {
  return showCode && sample.code ? `Muestra ${sample.code}` : null
}

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })

export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : dateFmt.format(d)
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : `${dateFmt.format(d)} · ${timeFmt.format(d)}`
}
