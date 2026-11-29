import type { CategoryDef, CriterionId, ScoreMap } from '../types'
import {
  CATEGORIES,
  QUALITY_HEADERS,
  optionColumnIndex,
  toneForColumn,
} from '../data/criteria'

const TONE_IDLE: Record<string, string> = {
  excelente: 'bg-emerald-200/70 text-emerald-950 border-emerald-300/60',
  muy_bueno: 'bg-lime-100 text-lime-950 border-lime-200',
  bueno: 'bg-amber-50 text-amber-950 border-amber-200/70',
  adecuado: 'bg-orange-100 text-orange-950 border-orange-200/70',
  insuficiente: 'bg-rose-100 text-rose-950 border-rose-200/70',
}

const TONE_ACTIVE: Record<string, string> = {
  excelente: 'bg-[#1a432e] text-white border-[#1a432e] shadow-md scale-[1.03]',
  muy_bueno: 'bg-lime-600 text-white border-lime-600 shadow-md scale-[1.03]',
  bueno: 'bg-amber-500 text-white border-amber-500 shadow-md scale-[1.03]',
  adecuado: 'bg-orange-500 text-white border-orange-500 shadow-md scale-[1.03]',
  insuficiente: 'bg-rose-600 text-white border-rose-600 shadow-md scale-[1.03]',
}

const HEADER_BG: Record<string, string> = {
  excelente: 'bg-[#1a432e] text-white',
  muy_bueno: 'bg-lime-600 text-white',
  bueno: 'bg-amber-400 text-amber-950',
  adecuado: 'bg-orange-400 text-orange-950',
  insuficiente: 'bg-rose-500 text-white',
}

export function ScoringGrid({
  scores,
  onScore,
}: {
  scores: ScoreMap
  onScore: (id: CriterionId, value: number) => void
}) {
  return (
    <div className="h-full min-h-0 flex flex-col rounded-2xl bg-white border border-stone-200/80 overflow-hidden shadow-sm">
      <div className="shrink-0 flex border-b border-stone-200">
        <div className="w-[5.5rem] xl:w-28 shrink-0 bg-stone-100" />
        <div className="w-[9.5rem] xl:w-44 shrink-0 bg-stone-100 flex items-end px-2 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Criterio
          </span>
        </div>
        <div className="flex-1 grid grid-cols-5">
          {QUALITY_HEADERS.map((h) => (
            <div
              key={h.id}
              className={`flex items-center justify-center px-1 py-2.5 text-center ${HEADER_BG[h.tone]}`}
            >
              <span className="text-[10px] xl:text-xs font-extrabold uppercase tracking-wide leading-tight">
                {h.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        {CATEGORIES.map((cat) => (
          <CategoryBlock
            key={cat.id}
            category={cat}
            scores={scores}
            onScore={onScore}
          />
        ))}
      </div>
    </div>
  )
}

function CategoryBlock({
  category,
  scores,
  onScore,
}: {
  category: CategoryDef
  scores: ScoreMap
  onScore: (id: CriterionId, value: number) => void
}) {
  return (
    <div className="flex-1 min-h-0 flex border-b border-stone-100 last:border-b-0">
      <div
        className="w-[5.5rem] xl:w-28 shrink-0 flex items-center justify-center border-r border-stone-100"
        style={{ backgroundColor: `${category.accent}22` }}
      >
        <span
          className="text-xs xl:text-sm font-extrabold tracking-[0.22em] uppercase whitespace-nowrap"
          style={{
            color: category.accent,
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
          }}
        >
          {category.label}
        </span>
      </div>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {category.criteria.map((criterion) => {
          const selected = scores[criterion.id]
          const cells: (number | null)[] = [null, null, null, null, null]
          for (const opt of criterion.options) {
            const col = optionColumnIndex(opt, criterion.options)
            cells[col] = opt
          }

          return (
            <div
              key={criterion.id}
              className="flex-1 min-h-0 flex items-stretch border-b border-stone-50 last:border-b-0"
            >
              <div className="w-[9.5rem] xl:w-44 shrink-0 flex items-center px-2 xl:px-3 border-r border-stone-50">
                <span className="text-xs xl:text-sm font-semibold text-stone-800 leading-snug line-clamp-2">
                  {criterion.label}
                </span>
              </div>
              <div className="flex-1 grid grid-cols-5 gap-1 p-1 xl:gap-1.5 xl:p-1.5">
                {cells.map((opt, col) => {
                  const tone = toneForColumn(col)
                  if (opt == null) {
                    return (
                      <div
                        key={`${criterion.id}-empty-${col}`}
                        className="rounded-xl bg-stone-50/50"
                      />
                    )
                  }
                  const isOn = selected === opt
                  return (
                    <button
                      key={`${criterion.id}-${opt}`}
                      type="button"
                      onClick={() => onScore(criterion.id, opt)}
                      aria-pressed={isOn}
                      className={`
                        w-full h-full min-h-[2.5rem] rounded-xl border
                        text-base xl:text-xl font-extrabold tabular-nums
                        transition-all duration-100 active:scale-95 touch-manipulation
                        ${isOn ? TONE_ACTIVE[tone] : TONE_IDLE[tone]}
                      `}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
