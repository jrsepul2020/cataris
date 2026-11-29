import { Check } from 'lucide-react'
import type { CategoryDef, CriterionId, ScoreMap } from '../types'
import { ScoreButton } from './ScoreButton'

export function CriteriaSection({
  category,
  scores,
  onScore,
  compact = false,
}: {
  category: CategoryDef
  scores: ScoreMap
  onScore: (id: CriterionId, value: number) => void
  compact?: boolean
}) {
  return (
    <section
      className={`h-full min-h-0 overflow-hidden bg-white border border-stone-200/70 flex ${
        compact ? 'rounded-xl' : 'rounded-2xl shadow-sm'
      }`}
      style={{ borderLeftWidth: compact ? 4 : 5, borderLeftColor: category.accent }}
    >
      <div
        className={`shrink-0 flex items-center justify-center ${compact ? 'w-6' : 'w-8 sm:w-9'}`}
        style={{ backgroundColor: `${category.accent}18` }}
        aria-hidden
      >
        <span
          className={`font-extrabold tracking-[0.18em] uppercase whitespace-nowrap ${
            compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
          }`}
          style={{
            color: category.accent,
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
          }}
        >
          {category.label}
        </span>
      </div>

      <div
        className={`flex-1 min-w-0 min-h-0 flex flex-col justify-evenly ${
          compact ? 'px-1.5 py-1 gap-0.5' : 'px-2.5 py-1.5 sm:px-3 sm:py-2 gap-1'
        }`}
      >
        {category.criteria.map((criterion) => {
          const value = scores[criterion.id]
          const done = value != null
          return (
            <div
              key={criterion.id}
              className="flex items-center gap-1.5 min-w-0"
            >
              <span
                className={`flex shrink-0 items-center justify-center rounded-full border transition-colors ${
                  compact ? 'size-3.5' : 'size-4'
                } ${
                  done
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-stone-300 bg-white'
                }`}
                aria-hidden
              >
                {done ? (
                  <Check className={compact ? 'size-2' : 'size-2.5'} strokeWidth={3} />
                ) : null}
              </span>

              <span
                className={`font-medium text-stone-800 truncate min-w-0 flex-1 basis-[34%] max-w-[42%] ${
                  compact ? 'text-[10px] leading-tight' : 'text-[11px] sm:text-xs leading-tight'
                }`}
                title={criterion.label}
              >
                {criterion.label}
              </span>

              <div className="flex flex-nowrap gap-0.5 sm:gap-1 justify-end ml-auto">
                {criterion.options.map((opt) => (
                  <ScoreButton
                    key={opt}
                    value={opt}
                    options={criterion.options}
                    selected={value === opt}
                    onSelect={(v) => onScore(criterion.id, v)}
                    compact={compact}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
