import { Check, Save } from 'lucide-react'
import { TOTAL_CRITERIA } from '../data/criteria'

export function SaveScoreButton({
  done,
  saving,
  saved,
  pending,
  onSave,
  className = '',
  totalCriteria = TOTAL_CRITERIA,
}: {
  done: number
  saving: boolean
  saved: boolean
  /** Ficha completa con cambios sin grabar: parpadea para invitar a pulsar */
  pending: boolean
  onSave: () => void
  className?: string
  totalCriteria?: number
}) {
  const complete = done === totalCriteria
  const missing = totalCriteria - done

  let label: React.ReactNode
  if (!complete) label = `Faltan ${missing} ${missing === 1 ? 'criterio' : 'criterios'}`
  else if (saving) label = 'Guardando…'
  else if (saved || !pending)
    label = (
      <>
        <Check className="size-5 shrink-0" /> Puntuación grabada
      </>
    )
  else
    label = (
      <>
        <Save className="size-5 shrink-0" /> Grabar puntuación
      </>
    )

  const tone = !complete
    ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
    : pending
      ? 'bg-brand text-white hover:bg-brand-dark save-ready'
      : 'bg-[#14532d] text-white'

  return (
    <button
      type="button"
      onClick={onSave}
      disabled={!complete || saving}
      aria-disabled={!complete}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-extrabold uppercase tracking-wide transition-colors active:scale-[0.98] ${tone} ${className}`}
    >
      {label}
    </button>
  )
}
