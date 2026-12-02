import { RotateCcw } from 'lucide-react'
import { SaveScoreButton } from './SaveScoreButton'
import type { Medal, MedalThresholds, Sample, ScoreMap } from '../types'
import {
  calcCompleted,
  calcTotal,
  getMedal,
  sheetKindFromCategory,
  totalCriteriaForSheet,
} from '../data/criteria'
import { MedalBadge } from './MedalBadge'
import { NotesPanel } from './NotesPanel'
import { TOTAL_SCORE_COLOR } from '../data/tones'

export function FichaSidebar({
  sample,
  scores,
  notes,
  thresholds,
  showMedal,
  showCode,
  index,
  totalSamples,
  saving,
  saved,
  pending,
  onSave,
  onReset,
  onSaveNotes,
  flush = false,
}: {
  sample: Sample
  scores: ScoreMap
  notes: string
  thresholds: MedalThresholds
  showMedal: boolean
  showCode: boolean
  index: number
  totalSamples: number
  saving: boolean
  saved: boolean
  pending: boolean
  onSave: () => void
  onReset: () => void
  onSaveNotes: (notes: string) => Promise<void>
  /** Sin marco propio: pegado al grid dentro de un contenedor compartido */
  flush?: boolean
}) {
  const sheetKind = sheetKindFromCategory(sample.category)
  const totalCriteria = totalCriteriaForSheet(sheetKind)
  const total = calcTotal(scores)
  const done = calcCompleted(scores, sheetKind)
  const complete = done === totalCriteria
  const medal: Medal = getMedal(total, complete, thresholds)
  const pct = Math.round((done / totalCriteria) * 100)

  return (
    <aside
      className={`h-full min-h-0 flex flex-col gap-3 p-4 overflow-hidden ${
        flush
          ? 'bg-stone-50/80 border-l border-stone-200'
          : 'bg-white border border-stone-200/80 rounded-2xl'
      }`}
    >
      <div className="shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white text-stone-500 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums border border-stone-200/70">
            {showCode && sample.code ? `Muestra ${sample.code} · ` : ''}
            {index + 1}/{totalSamples}
          </span>
          {sample.category && (
            <span className="rounded-full bg-[#e5f6cf] text-[#3d6a14] px-2.5 py-0.5 text-[11px] font-bold">
              {sample.category}
            </span>
          )}
          {(sample.variety || sample.vintage) && (
            <span className="rounded-full bg-white text-stone-600 px-2.5 py-0.5 text-[11px] font-semibold border border-stone-200/70">
              {[sample.variety, sample.vintage].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 rounded-xl bg-white border border-stone-200/70 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
              Puntuación total
            </p>
            <p
              className={`font-black tabular-nums leading-none ${
                total > 0 ? TOTAL_SCORE_COLOR : 'text-stone-300'
              }`}
              style={{ fontSize: 'clamp(2.25rem, 5.5vh, 3.5rem)' }}
            >
              {total}
            </p>
          </div>
          {showMedal && <MedalBadge medal={medal} />}
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-stone-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#1f9d5c] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1 text-xs font-semibold text-stone-500">
          {done} de {totalCriteria} criterios
        </p>
      </div>

      <NotesPanel sampleId={sample.id} value={notes} onSave={onSaveNotes} />

      <div className="shrink-0 flex gap-2">
        <SaveScoreButton
          done={done}
          saving={saving}
          saved={saved}
          pending={pending}
          onSave={onSave}
          totalCriteria={totalCriteria}
          className="flex-1 px-4 py-3.5 text-sm"
        />
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 w-12 grid place-items-center rounded-xl bg-[#ffd9dc] text-[#a8262f] hover:bg-[#ffc9cd]"
          aria-label="Reiniciar puntuación"
          title="Reiniciar puntuación"
        >
          <RotateCcw className="size-4.5" />
        </button>
      </div>
    </aside>
  )
}
