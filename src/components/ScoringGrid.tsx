import type { CategoryDef, CriterionId, ScoreMap } from '../types'
import {
  CATEGORIES,
  QUALITY_HEADERS,
  optionColumnIndex,
  toneForColumn,
} from '../data/criteria'
import { CATEGORY_COLOR, TONE_HEADER } from '../data/tones'
import { ScoreSquare } from './ScoreSquare'

const CAT_COL = 'w-9 xl:w-10'
const LABEL_COL = 'w-28 lg:w-32 xl:w-36'
/** Cluster de 5 botones: juntos, sin estirar a todo el ancho */
const SCORE_TRACK =
  'grid w-full max-w-[26rem] xl:max-w-[28rem] grid-cols-5 gap-2 xl:gap-2.5'

export function ScoringGrid({
  scores,
  onScore,
  categories = CATEGORIES,
  flush = false,
}: {
  scores: ScoreMap
  onScore: (id: CriterionId, value: number) => void
  categories?: CategoryDef[]
  /** Sin marco propio: va dentro de un contenedor compartido con la barra lateral */
  flush?: boolean
}) {
  return (
    <div
      className={`h-full min-h-0 flex flex-col overflow-hidden ${
        flush
          ? 'bg-transparent'
          : 'rounded-2xl bg-white border border-stone-200/80'
      }`}
    >
      <div className="shrink-0 flex border-b-2 border-stone-100">
        <div className={`${CAT_COL} shrink-0`} />
        <div className={`${LABEL_COL} shrink-0 flex items-center px-2.5`}>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
            Criterio
          </span>
        </div>
        <div className="flex-1 min-w-0 flex items-center justify-start pl-2 pr-6 xl:pr-10 py-1.5">
          <div className={SCORE_TRACK}>
            {QUALITY_HEADERS.map((h) => (
              <div
                key={h.id}
                className={`flex items-center justify-center rounded-lg py-1.5 px-1 text-center ${TONE_HEADER[h.tone]}`}
              >
                <span className="text-[9px] lg:text-[10px] xl:text-[11px] font-extrabold uppercase tracking-wide leading-tight">
                  {h.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        {categories.map((cat) => (
          <CategoryBlock key={cat.id} category={cat} scores={scores} onScore={onScore} />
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
    <div
      className="min-h-0 flex border-b-2 border-stone-100 last:border-b-0"
      style={{ flex: `${category.criteria.length} 1 0%` }}
    >
      <div
        className={`${CAT_COL} shrink-0 flex items-center justify-center`}
        style={{ backgroundColor: CATEGORY_COLOR[category.id] }}
      >
        <span
          className="text-[11px] xl:text-xs font-black tracking-[0.18em] uppercase whitespace-nowrap text-white"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          {category.label}
        </span>
      </div>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {category.criteria.map((criterion) => {
          const selected = scores[criterion.id]
          const cells: (number | null)[] = [null, null, null, null, null]
          for (const opt of criterion.options) {
            cells[optionColumnIndex(opt, criterion.options)] = opt
          }

          return (
            <div
              key={criterion.id}
              className="flex-1 min-h-0 flex items-stretch border-b border-stone-100 last:border-b-0"
            >
              <div className={`${LABEL_COL} shrink-0 flex items-center px-2.5`}>
                <span className="text-[13px] xl:text-sm font-extrabold text-stone-900 leading-snug line-clamp-2">
                  {criterion.label}
                </span>
              </div>
              <div className="flex-1 min-w-0 flex items-center justify-start pl-2 pr-6 xl:pr-10 py-1">
                <div className={SCORE_TRACK}>
                  {cells.map((opt, col) => (
                    <ScoreSquare
                      key={col}
                      wide
                      value={opt}
                      tone={toneForColumn(col)}
                      selected={opt != null && selected === opt}
                      onSelect={() => opt != null && onScore(criterion.id, opt)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
