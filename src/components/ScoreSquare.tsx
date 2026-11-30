import type { QualityTone } from '../data/criteria'
import { TONE_ACTIVE, TONE_IDLE } from '../data/tones'

/**
 * Celda que ocupa todo su hueco del grid y pinta el botón más grande posible.
 * Normal: casi cuadrado (ancho hasta 1,3× el alto).
 * `wide`: todo el alto de la celda y ancho hasta 2,4× el alto.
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
                  width: 'min(100cqw, 240cqh)',
                  height: '100cqh',
                  fontSize: 'clamp(1rem, 44cqh, 2.1rem)',
                }
              : {
                  width: 'min(100cqw, 130cqh)',
                  height: '100cqmin',
                  fontSize: 'clamp(0.75rem, 33cqmin, 1.6rem)',
                }
          }
        >
          {value}
        </button>
      )}
    </div>
  )
}
