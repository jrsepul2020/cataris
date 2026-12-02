import type { QualityTone } from '../data/criteria'
import { TONE_ACTIVE, TONE_IDLE } from '../data/tones'

/**
 * Celda de puntuación.
 * Normal (móvil): casi cuadrado.
 * `wide` (escritorio): botones grandes que llenan la fila.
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
            ${wide ? 'rounded-xl font-black' : 'rounded-[22%] font-bold'}
            ${selected ? TONE_ACTIVE[tone] : TONE_IDLE[tone]}`}
          style={
            wide
              ? {
                  width: 'min(100cqw, 220cqh)',
                  height: 'min(92cqh, 4.75rem)',
                  fontSize: 'clamp(1rem, 38cqh, 1.85rem)',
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
