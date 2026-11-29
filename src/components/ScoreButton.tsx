import { optionTone } from '../data/criteria'

const TONE_CLASS = {
  high: 'bg-emerald-100 text-emerald-800 border-emerald-200/80',
  mid: 'bg-amber-100 text-amber-900 border-amber-200/80',
  low: 'bg-rose-100 text-rose-800 border-rose-200/80',
} as const

const SELECTED = {
  high: 'bg-[#1a432e] text-white border-[#1a432e] shadow-sm',
  mid: 'bg-amber-600 text-white border-amber-600 shadow-sm',
  low: 'bg-rose-600 text-white border-rose-600 shadow-sm',
} as const

export function ScoreButton({
  value,
  options,
  selected,
  onSelect,
  compact = false,
}: {
  value: number
  options: number[]
  selected: boolean
  onSelect: (v: number) => void
  compact?: boolean
}) {
  const tone = optionTone(value, options)
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      aria-pressed={selected}
      className={`
        shrink-0 rounded-lg border font-bold tabular-nums
        transition-all duration-100 active:scale-95
        touch-manipulation select-none
        ${compact
          ? 'min-w-[1.85rem] h-7 px-1 text-[11px] rounded-md'
          : 'min-w-[2.35rem] h-9 sm:h-10 px-1.5 text-sm rounded-xl'}
        ${selected ? SELECTED[tone] : TONE_CLASS[tone]}
      `}
    >
      {value}
    </button>
  )
}
