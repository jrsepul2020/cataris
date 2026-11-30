import type { ReactNode } from 'react'
import { ArrowRight, CheckCircle2, LogOut, Play, Wine } from 'lucide-react'
import type { Sample } from '../types'
import { wineName } from '../lib/useSampleRows'

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center p-4"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
      }}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        className="absolute inset-0 bg-brand-dark/60 backdrop-blur-[2px]"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div className="modal-pop relative w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden">
        {children}
      </div>
    </div>
  )
}

export function SavedModal({
  wine,
  total,
  medalLabel,
  hasNext,
  onNext,
  onExit,
  onClose,
}: {
  wine: string
  total: number
  medalLabel?: string
  hasNext: boolean
  onNext: () => void
  onExit: () => void
  onClose: () => void
}) {
  return (
    <Modal onClose={onClose}>
      <div className="px-6 pt-7 pb-5 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#e3f5ea] text-[#15803d]">
          <CheckCircle2 className="size-9" />
        </span>
        <h2 className="mt-4 text-2xl font-black text-stone-900">Puntuación grabada</h2>
        <p className="mt-1 text-sm text-stone-500 truncate">{wine}</p>
        <div className="mt-4 inline-flex items-baseline gap-2 rounded-2xl bg-[#fff5f3] px-5 py-2.5">
          <span className="text-4xl font-black tabular-nums text-[#b33a2e]">{total}</span>
          <span className="text-sm font-semibold text-stone-500">puntos</span>
          {medalLabel && (
            <span className="ml-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-800">
              {medalLabel}
            </span>
          )}
        </div>
        <p className="mt-5 text-[15px] font-semibold text-stone-700">
          {hasNext
            ? '¿Quieres catar la siguiente muestra disponible o salir?'
            : 'No quedan muestras pendientes de catar.'}
        </p>
      </div>
      <div className="flex flex-col-reverse sm:flex-row gap-2 border-t border-stone-100 bg-stone-50/70 p-4">
        <button
          type="button"
          onClick={onExit}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3.5 text-sm font-bold text-stone-700 hover:bg-stone-50"
        >
          <LogOut className="size-4" />
          Salir
        </button>
        {hasNext && (
          <button
            type="button"
            onClick={onNext}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803d] px-4 py-3.5 text-sm font-extrabold text-white shadow-md shadow-[#15803d]/25 hover:bg-[#166534]"
          >
            Siguiente
            <ArrowRight className="size-4" />
          </button>
        )}
      </div>
    </Modal>
  )
}

export function NextWineModal({
  sample,
  showCode,
  position,
  onStart,
  onClose,
}: {
  sample: Sample
  showCode: boolean
  position: string
  onStart: () => void
  onClose: () => void
}) {
  const details: [string, string | null | undefined][] = [
    ['Categoría', sample.category],
    ['Variedad', sample.variety],
    ['Añada', sample.vintage],
    ['Código', showCode ? sample.code : null],
  ]
  const shown = details.filter(([, v]) => v)

  return (
    <Modal onClose={onClose}>
      <div className="relative bg-gradient-to-br from-[#8e2440] to-[#5c1528] px-6 pt-6 pb-7 text-white">
        <Wine className="pointer-events-none absolute -right-3 -bottom-5 size-32 rotate-12 text-white/[0.08]" />
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#f7c9d4]">
          Siguiente muestra · {position}
        </p>
        <h2 className="mt-2 text-2xl sm:text-[1.7rem] font-black leading-tight">{wineName(sample)}</h2>
        {sample.winery && <p className="mt-1 text-[15px] font-semibold text-[#f7c9d4]">{sample.winery}</p>}
      </div>

      {(shown.length > 0 || sample.notes) && (
        <div className="px-6 py-5">
          {shown.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              {shown.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-400">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-stone-800">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {sample.notes && (
            <p className="mt-4 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-600">{sample.notes}</p>
          )}
        </div>
      )}

      <div className="flex gap-2 border-t border-stone-100 bg-stone-50/70 p-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-stone-200 bg-white px-4 py-3.5 text-sm font-bold text-stone-600 hover:bg-stone-50"
        >
          Ahora no
        </button>
        <button
          type="button"
          onClick={onStart}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803d] px-4 py-3.5 text-base font-black uppercase tracking-wide text-white shadow-md shadow-[#15803d]/25 hover:bg-[#166534]"
        >
          <Play className="size-5 fill-current" />
          Iniciar cata
        </button>
      </div>
    </Modal>
  )
}
