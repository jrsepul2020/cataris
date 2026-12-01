import { useEffect, useState } from 'react'
import { StickyNote, X } from 'lucide-react'

export function NotesFab({
  hasNotes,
  onOpen,
  className = '',
  iconOnly = false,
}: {
  hasNotes: boolean
  onOpen: () => void
  className?: string
  iconOnly?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`relative inline-flex items-center justify-center gap-2 h-10 rounded-full bg-white text-brand text-sm font-bold shadow-lg shadow-black/20 hover:bg-stone-50 active:scale-95 transition ${
        iconOnly ? 'w-11 rounded-xl' : 'pl-3 pr-4'
      } ${className}`}
      aria-label="Notas de cata"
      title="Notas de cata"
    >
      <StickyNote className="size-5" />
      {!iconOnly && 'Notas'}
      {hasNotes && (
        <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-[#b09a62] ring-2 ring-white" />
      )}
    </button>
  )
}

/** Zona visible real (descuenta el teclado en iOS/Android) */
function useVisualViewport(active: boolean) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null)

  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    const update = () => setBox({ top: vv.offsetTop, height: vv.height })
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [active])

  return box
}

export function NotesSheet({
  open,
  initialValue,
  title,
  onClose,
  onSave,
}: {
  open: boolean
  initialValue: string
  title: string
  onClose: () => void
  onSave: (notes: string) => void
}) {
  const [value, setValue] = useState(initialValue)
  const box = useVisualViewport(open)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  if (!open) return null

  return (
    <div
      className="fixed inset-x-0 z-[60] flex items-start sm:items-center justify-center px-3 pb-4 sm:p-6"
      style={{
        top: box?.top ?? 0,
        height: box?.height ?? '100dvh',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
      }}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/45"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div className="relative w-full sm:max-w-lg max-h-full flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center gap-3 bg-[#fff1d6] px-4 py-3 sm:px-5 sm:py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f6d48f] text-[#7a4a0c]">
            <StickyNote className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black text-[#5c3a08] leading-tight">Notas de cata</h2>
            <p className="text-xs font-semibold text-[#8a5410] truncate">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-9 shrink-0 grid place-items-center rounded-xl text-[#7a4a0c] hover:bg-[#f6d48f]/50"
            aria-label="Cerrar notas"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-5">
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Aromas, boca, defectos, impresiones…"
            className="field flex-1 resize-none min-h-[6.5rem] sm:min-h-[12rem] text-base"
            autoFocus
          />

          <div className="shrink-0 mt-3 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-600"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(value)
                onClose()
              }}
              className="flex-1 rounded-xl bg-brand text-white px-4 py-3 text-sm font-bold hover:bg-brand-dark"
            >
              Guardar notas
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
