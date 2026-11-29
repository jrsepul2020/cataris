import { useEffect, useRef, useState } from 'react'
import { Check, StickyNote } from 'lucide-react'

export function NotesPanel({
  sampleId,
  value,
  onSave,
}: {
  sampleId: string
  value: string
  onSave: (notes: string) => Promise<void>
}) {
  const [draft, setDraft] = useState(value)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const timer = useRef<number | undefined>(undefined)

  // Al cambiar de muestra se carga la nota guardada de esa muestra
  useEffect(() => {
    setDraft(value)
    setStatus('idle')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleId])

  function schedule(next: string) {
    setDraft(next)
    setStatus('saving')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      await onSave(next)
      setStatus('saved')
    }, 700)
  }

  return (
    <section className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 flex items-center justify-between gap-2 mb-2">
        <h2 className="inline-flex items-center gap-2 text-lg xl:text-xl font-black text-[#1a432e]">
          <StickyNote className="size-5" />
          Notas de cata
        </h2>
        <span className="text-[11px] font-semibold text-stone-400">
          {status === 'saving' ? (
            'Guardando…'
          ) : status === 'saved' ? (
            <span className="inline-flex items-center gap-1 text-[#1f9d5c]">
              <Check className="size-3.5" /> Guardado
            </span>
          ) : null}
        </span>
      </div>
      <textarea
        value={draft}
        onChange={(e) => schedule(e.target.value)}
        placeholder="Aromas, boca, defectos, impresiones…"
        className="flex-1 min-h-[4.5rem] w-full resize-none rounded-xl border-2 border-[#d6e5da] bg-[#f7faf7] px-3 py-2.5 text-sm leading-relaxed text-stone-800 placeholder:text-stone-400 outline-none focus:border-[#1f9d5c] focus:bg-white"
      />
    </section>
  )
}
