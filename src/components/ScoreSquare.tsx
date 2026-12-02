import type { QualityTone } from '../data/criteria'
import { TONE_ACTIVE, TONE_IDLE } from '../data/tones'

/**
 * Celda de puntuación.
 * Normal (móvil): casi cuadrado.
 * `wide` (escritorio): botones grandes con tamaño mínimo garantizado.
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
      className={`min-w-0 flex items-center justify-center ${wide ? 'min-h-12' : 'min-h-0'}`}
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
                  width: '100%',
                  maxWidth: '4.75rem',
                  height: '3.1rem',
                  fontSize: '1.25rem',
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
