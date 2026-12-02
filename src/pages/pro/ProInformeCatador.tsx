import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { CatarisPromoBlock } from '../../components/CatarisPromoBlock'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import { AMATEUR_TAGS, type AmateurTagId } from '../../data/amateurCriteria'
import { printReport } from '../../lib/printReport'
import { proApi, wineLabel, type ProSession } from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

export function ProInformeCatador() {
  const { token = '' } = useParams()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no configurado')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setSession(await proApi.openSession(token))
    } catch (e) {
      setSession(null)
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-white">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-white">
        <div className="text-center">
          <p className="font-bold">No se pudo abrir tu informe</p>
          <p className="mt-1 text-sm text-stone-500">{error}</p>
          <Link to={`/cata/${token}`} className="mt-4 inline-flex text-sm font-bold text-brand">
            Volver
          </Link>
        </div>
      </div>
    )
  }

  const isAmateur = session.taster_mode === 'amateur'
  const maxPts = isAmateur ? 35 : 100
  const completed = session.scores.filter((s) => s.completed)

  return (
    <div className="min-h-dvh bg-white text-stone-900">
      <div className="print:hidden sticky top-0 z-10 border-b bg-white/95 backdrop-blur px-4 py-3 flex flex-wrap gap-2 justify-between items-center">
        <Link
          to={`/cata/${token}`}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600"
        >
          <ArrowLeft className="size-4" />
          Volver
        </Link>
        <button
          type="button"
          onClick={() => printReport()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white"
        >
          <Download className="size-3.5" />
          Descargar / imprimir PDF
        </button>
      </div>

      <article className="max-w-2xl mx-auto px-5 py-10 space-y-8 print:py-4">
        <div className="print:hidden">
          <DataRetentionNotice variant="taster" />
        </div>
        <header className="text-center space-y-3">
          <BrandMark className="mx-auto size-16" />
          <p className="text-[11px] font-extrabold tracking-[0.25em] uppercase text-brand">
            Mi informe de cata · CATARIS
          </p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">
            {session.tasting_name}
          </h1>
          <p className="text-sm text-stone-500">
            Catador: <span className="font-bold text-stone-800">{session.display_name}</span>
            {' · '}
            {isAmateur ? 'Aficionado' : 'Profesional'}
          </p>
        </header>

        <section>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
            Vinos catados
          </h2>
          <ul className="space-y-3">
            {session.wines.map((w) => {
              const sc = session.scores.find((s) => s.sample_id === w.sample_id)
              const tags = (sc?.tags ?? []) as AmateurTagId[]
              return (
                <li key={w.sample_id} className="rounded-2xl border border-stone-100 p-4">
                  <div className="flex justify-between gap-3 items-start">
                    <div>
                      <p className="font-black text-lg">{wineLabel(w)}</p>
                      <p className="text-sm text-stone-500">
                        {[w.winery, w.vintage].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                    <p
                      className={`text-2xl font-black tabular-nums ${
                        sc?.completed ? 'text-[#b33a2e]' : 'text-stone-300'
                      }`}
                    >
                      {sc?.completed ? sc.total : '—'}
                      <span className="text-xs font-bold text-stone-400 ml-0.5">/{maxPts}</span>
                    </p>
                  </div>
                  {tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {tags.map((id) => {
                        const def = AMATEUR_TAGS.find((t) => t.id === id)
                        return (
                          <span
                            key={id}
                            className="rounded-full bg-[#fbe7ec] px-2 py-0.5 text-[11px] font-bold text-[#8e2440]"
                          >
                            {def?.icon} {def?.label ?? id}
                          </span>
                        )
                      })}
                    </div>
                  )}
                  {sc?.notes?.trim() && (
                    <p className="mt-2 text-sm text-stone-600 bg-stone-50 rounded-xl px-3 py-2">
                      {sc.notes}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          {completed.length === 0 && (
            <p className="mt-2 text-sm text-stone-400">Aún no has completado fichas.</p>
          )}
        </section>

        <CatarisPromoBlock />

        <p className="text-center text-[10px] text-stone-400">
          Generado con CATARIS · {new Date().toLocaleString('es-ES')}
        </p>
      </article>
    </div>
  )
}
