import type { AppSettings, Medal, ScoreMap } from '../types'
import {
  calcCompleted,
  calcTotal,
  getMedal,
  medalLabel,
  TOTAL_CRITERIA,
} from '../data/criteria'
import { MedalBadge } from './MedalBadge'

export function ScoreSummary({
  scores,
  thresholds,
  showMedal = true,
  demoMode,
  compact = false,
}: {
  scores: ScoreMap
  thresholds: AppSettings['medalThresholds']
  showMedal?: boolean
  demoMode?: boolean
  compact?: boolean
}) {
  const total = calcTotal(scores)
  const done = calcCompleted(scores)
  const complete = done === TOTAL_CRITERIA
  const medal: Medal = getMedal(total, complete, thresholds)
  const pct = Math.round((done / TOTAL_CRITERIA) * 100)

  const barColor =
    complete && medal !== 'sin_medalla'
      ? 'bg-emerald-500'
      : complete
        ? 'bg-stone-400'
        : done > 0
          ? 'bg-rose-500'
          : 'bg-stone-300'

  return (
    <div
      className={`bg-white border border-stone-200/70 shadow-sm ${
        compact ? 'rounded-xl px-3 py-2' : 'rounded-2xl p-4 sm:p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-end gap-3">
            <div>
              <p
                className={`font-semibold tracking-[0.12em] uppercase text-stone-400 ${
                  compact ? 'text-[9px]' : 'text-[10px] sm:text-xs'
                }`}
              >
                Puntuación total
              </p>
              <p
                className={`font-extrabold tabular-nums leading-none ${
                  compact ? 'text-2xl' : 'text-4xl sm:text-5xl'
                } ${total > 0 ? 'text-rose-600' : 'text-stone-300'}`}
              >
                {total}
              </p>
            </div>

            <div className={`flex-1 min-w-0 max-w-[14rem] ${compact ? 'pb-0.5' : 'pb-1'}`}>
              <div className="flex items-center justify-between text-stone-500 mb-1">
                <span className={`font-medium ${compact ? 'text-[10px]' : 'text-xs'}`}>
                  {done} de {TOTAL_CRITERIA}
                </span>
              </div>
              <div
                className={`rounded-full bg-stone-100 overflow-hidden ${compact ? 'h-1.5' : 'h-2'}`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className={`mt-1 text-stone-500 ${compact ? 'text-[10px]' : 'text-xs'}`}>
                {total} puntos
                {showMedal && complete
                  ? ` · ${medalLabel(medal)}`
                  : demoMode
                    ? ' · Demo'
                    : ''}
              </p>
            </div>
          </div>
        </div>

        {showMedal && <MedalBadge medal={medal} compact={compact} />}
      </div>
    </div>
  )
}
