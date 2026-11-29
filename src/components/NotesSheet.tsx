import { useEffect, useState } from 'react'
import { StickyNote, X } from 'lucide-react'

export function NotesFab({
  hasNotes,
  onOpen,
  className = '',
}: {
  hasNotes: boolean
  onOpen: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`fixed z-50 right-3 bottom-3 sm:right-5 sm:bottom-5 size-14 rounded-full bg-[#1a432e] text-white shadow-lg shadow-emerald-950/25 grid place-items-center hover:brightness-110 active:scale-95 transition ${className}`}
      aria-label="Notas de cata"
    >
      <StickyNote className="size-6" />
      {hasNotes && (
        <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-amber-400 ring-2 ring-[#1a432e]" />
      )}
    </button>
  )
}

export function NotesSheet({
  open,
  initialValue,
  sampleCode,
  onClose,
  onSave,
}: {
  open: boolean
  initialValue: string
  sampleCode: string
  onClose: () => void
  onSave: (notes: string) => void
}) {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 safe-bottom">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-stone-400">
              Notas de cata
            </p>
            <h2 className="text-lg font-extrabold text-stone-900">
              Muestra {sampleCode}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-9 grid place-items-center rounded-xl hover:bg-stone-100"
            aria-label="Cerrar notas"
          >
            <X className="size-5" />
          </button>
        </div>

        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={7}
          placeholder="Aromas, defectos, impresiones…"
          className="field resize-none min-h-[10rem]"
          autoFocus
        />

        <div className="mt-4 flex gap-2">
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
            className="flex-1 rounded-xl bg-[#1a432e] text-white px-4 py-3 text-sm font-bold"
          >
            Guardar notas
          </button>
        </div>
      </div>
    </div>
  )
}
