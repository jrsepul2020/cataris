import type { QualityTone } from '../data/criteria'
import { TONE_ACTIVE, TONE_IDLE } from '../data/tones'

/**
 * Celda de puntuación.
 * Normal (móvil): casi cuadrado.
 * `wide` (escritorio): ocupa la celda pero con tope para no verse gigante en monitores grandes.
 */
export function ScoreSquare({
  value,
  tone,
  selected,
  onSelect,
  wide = false,
}: {
  value: number | null
  tone: QualityTone
  selected: boolean
  onSelect: () => void
  wide?: boolean
}) {
  return (
    <div
      className="min-w-0 min-h-0 flex items-center justify-center"
      style={{ containerType: 'size' }}
    >
      {value != null && (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          className={`border-2 tabular-nums leading-none
            transition-colors duration-100 active:scale-95 touch-manipulation
            ${wide ? 'rounded-lg font-extrabold' : 'rounded-[22%] font-bold'}
            ${selected ? TONE_ACTIVE[tone] : TONE_IDLE[tone]}`}
          style={
            wide
              ? {
                  width: 'min(100cqw, 145cqh)',
                  height: 'min(100cqh, 3.25rem)',
                  maxHeight: '3.25rem',
                  fontSize: 'clamp(0.8rem, 26cqh, 1.15rem)',
                }
              : {
                  width: 'min(100cqw, 130cqh)',
                  height: '100cqmin',
                  fontSize: 'clamp(0.75rem, 33cqmin, 1.45rem)',
                }
          }
        >
          {value}
        </button>
      )}
    </div>
  )
}
