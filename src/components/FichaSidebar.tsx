import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import type { Medal, MedalThresholds, Sample, ScoreMap } from '../types'
import {
  TOTAL_CRITERIA,
  calcCompleted,
  calcTotal,
  getMedal,
  medalLabel,
} from '../data/criteria'
import { MedalBadge } from './MedalBadge'

export function FichaSidebar({
  sample,
  scores,
  thresholds,
  showMedal,
  index,
  totalSamples,
  saving,
  saved,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSave,
  onReset,
}: {
  sample: Sample
  scores: ScoreMap
  thresholds: MedalThresholds
  showMedal: boolean
  index: number
  totalSamples: number
  saving: boolean
  saved: boolean
  canPrev: boolean
  canNext: boolean
  onPrev: () => void
  onNext: () => void
  onSave: () => void
  onReset: () => void
}) {
  const total = calcTotal(scores)
  const done = calcCompleted(scores)
  const complete = done === TOTAL_CRITERIA
  const medal: Medal = getMedal(total, complete, thresholds)

  return (
    <aside className="h-full min-h-0 flex flex-col gap-3 p-3 xl:p-4 bg-white border border-stone-200/80 rounded-2xl shadow-sm overflow-hidden">
      {/* Navegación muestra */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          disabled={!canPrev}
          onClick={onPrev}
          className="size-10 grid place-items-center rounded-xl bg-stone-50 text-stone-600 disabled:opacity-25 hover:bg-stone-100"
          aria-label="Muestra anterior"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="flex-1 text-center min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
            Número de muestra
          </p>
          <p className="text-2xl xl:text-3xl font-extrabold text-[#1a432e] tabular-nums leading-none">
            {sample.code}
          </p>
          <p className="text-[11px] text-stone-400 tabular-nums mt-0.5">
            {index + 1} / {totalSamples}
          </p>
        </div>
        <button
          type="button"
          disabled={!canNext}
          onClick={onNext}
          className="size-10 grid place-items-center rounded-xl bg-stone-50 text-stone-600 disabled:opacity-25 hover:bg-stone-100"
          aria-label="Muestra siguiente"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* Datos del vino */}
      <div className="shrink-0 rounded-xl bg-[#f3f4f2] px-3 py-2.5 space-y-1.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-400">
            Categoría
          </p>
          <p className="text-sm font-bold text-stone-800 truncate">
            {sample.category?.trim() || 'Sin categoría'}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-400">
            Nombre
          </p>
          <p className="text-sm font-bold text-stone-800 truncate">
            {sample.name?.trim() || `Muestra ${sample.code}`}
          </p>
        </div>
        {(sample.variety || sample.vintage) && (
          <p className="text-xs text-stone-500 truncate">
            {[sample.variety, sample.vintage].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>

      {/* Puntuación grande */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-stone-400">
          Puntuación total
        </p>
        <p
          className={`font-extrabold tabular-nums leading-none ${
            total > 0 ? 'text-rose-600' : 'text-stone-300'
          }`}
          style={{ fontSize: 'clamp(3.5rem, 8vh, 5.5rem)' }}
        >
          {total}
        </p>

        {showMedal && (
          <div className="mt-1 flex flex-col items-center gap-2">
            <MedalBadge medal={medal} />
            {complete && (
              <div className="grid grid-cols-3 gap-1.5 w-full max-w-[220px]">
                {(
                  [
                    ['plata', thresholds.plata],
                    ['oro', thresholds.oro],
                    ['gran_oro', thresholds.gran_oro],
                  ] as const
                ).map(([key, value]) => (
                  <div
                    key={key}
                    className={`rounded-lg px-1 py-1 text-center border ${
                      medal === key
                        ? 'border-[#1a432e] bg-emerald-50'
                        : 'border-stone-200 bg-stone-50'
                    }`}
                  >
                    <p className="text-[8px] font-bold uppercase text-stone-500 leading-none">
                      {key === 'gran_oro' ? 'G. oro' : key}
                    </p>
                    <p className="text-xs font-extrabold tabular-nums text-stone-800">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-sm font-semibold text-stone-500 mt-1">
          {done} de {TOTAL_CRITERIA} criterios
          {complete ? ` · ${medalLabel(medal)}` : ''}
        </p>
      </div>

      {/* Acciones */}
      <div className="shrink-0 space-y-2">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className={`w-full rounded-2xl px-4 py-3.5 xl:py-4 text-sm xl:text-base font-extrabold uppercase tracking-wide transition active:scale-[0.99] disabled:opacity-70 ${
            saved
              ? 'bg-emerald-600 text-white'
              : 'bg-[#1a432e] text-white hover:brightness-110'
          }`}
        >
          {saved ? (
            <span className="inline-flex items-center gap-2 justify-center">
              <Check className="size-5" /> Guardado
            </span>
          ) : saving ? (
            'Guardando…'
          ) : (
            <>
              Grabar puntuación
              <span className="block text-[11px] font-semibold normal-case tracking-normal opacity-80 mt-0.5">
                {complete ? 'Ficha completa' : `Faltan ${TOTAL_CRITERIA - done}`}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-50 text-rose-700 px-3 py-2.5 text-xs font-bold hover:bg-rose-100"
        >
          <RotateCcw className="size-3.5" />
          Reiniciar puntuación
        </button>
      </div>
    </aside>
  )
}
