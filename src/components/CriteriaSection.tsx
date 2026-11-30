import type { CategoryDef, CriterionId, ScoreMap } from '../types'
import { optionColumnIndex, toneForColumn } from '../data/criteria'
import { CATEGORY_COLOR } from '../data/tones'
import { ScoreSquare } from './ScoreSquare'

export function CriteriaSection({
  category,
  scores,
  onScore,
}: {
  category: CategoryDef
  scores: ScoreMap
  onScore: (id: CriterionId, value: number) => void
}) {
  return (
    <section className="h-full min-h-0 flex">
      <div
        className="w-5 sm:w-9 shrink-0 flex items-center justify-center"
        style={{ backgroundColor: CATEGORY_COLOR[category.id] }}
        aria-hidden
      >
        <span
          className="text-[9px] sm:text-xs font-black tracking-[0.18em] uppercase whitespace-nowrap text-white"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          {category.label}
        </span>
      </div>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {category.criteria.map((criterion) => {
          const value = scores[criterion.id]
          const cells: (number | null)[] = [null, null, null, null, null]
          for (const opt of criterion.options) {
            cells[optionColumnIndex(opt, criterion.options)] = opt
          }
          return (
            <div
              key={criterion.id}
              className="flex-1 min-h-0 flex items-stretch border-b border-stone-100 last:border-b-0"
            >
              <span
                className="w-[5.4rem] sm:w-40 shrink-0 self-center pl-1.5 sm:pl-4 pr-1 text-[11px] sm:text-base font-extrabold text-stone-900 leading-[1.15] line-clamp-2"
                title={criterion.label}
              >
                {criterion.label}
              </span>

              <div className="flex-1 min-w-0 grid grid-cols-5 gap-1 sm:gap-2.5 py-[3px] sm:py-1.5 pr-1 sm:pr-3">
                {cells.map((opt, col) => (
                  <ScoreSquare
                    key={col}
                    value={opt}
                    tone={toneForColumn(col)}
                    selected={opt != null && value === opt}
                    onSelect={() => opt != null && onScore(criterion.id, opt)}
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
