import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Radar } from 'lucide-react'
import { AmateurRadar } from '../../components/AmateurRadar'
import { BrandMark } from '../../components/BrandMark'
import { SensoryRadar } from '../../components/SensoryRadar'
import {
  AMATEUR_TAGS,
  type AmateurScoreMap,
  type AmateurTagId,
} from '../../data/amateurCriteria'
import {
  proApi,
  wineLabel,
  wineStatus,
  type ProSession,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'
import type { ScoreMap } from '../../types'

export function ProGraficos() {
  const { token = '' } = useParams()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const s = await proApi.openSession(token)
      setSession(s)
      const firstDone = [...s.wines]
        .sort((a, b) => a.sort_order - b.sort_order)
        .find((w) => wineStatus(s, w.sample_id) === 'done')
      setActiveId(firstDone?.sample_id ?? s.wines[0]?.sample_id ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const completedWines = useMemo(() => {
    if (!session) return []
    return [...session.wines]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((w) => wineStatus(session, w.sample_id) === 'done')
  }, [session])

  const activeWine = completedWines.find((w) => w.sample_id === activeId) ?? completedWines[0]
  const activeScore = session?.scores.find((s) => s.sample_id === activeWine?.sample_id)
  const isAmateur = session?.taster_mode === 'amateur'

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="text-center">
          <p className="font-bold text-stone-800">No se pueden abrir los gráficos</p>
          <p className="mt-1 text-sm text-stone-500">{error}</p>
          <Link to={`/cata/${token}`} className="mt-4 inline-flex text-sm font-bold text-brand">
            Volver al panel
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-12 flex items-start gap-3">
          <Link
            to={`/cata/${token}`}
            className="size-10 shrink-0 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <BrandMark className="size-12 shadow-md ring-2 ring-white/20" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              {isAmateur ? 'Perfil de cata' : 'Perfil organoléptico'}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-black truncate">{session.tasting_name}</h1>
            <p className="mt-1 text-sm text-brand-muted">
              {session.display_name}
              {isAmateur ? ' · Cata amateur' : ' · Profesional'}
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 -mt-6 pb-16 space-y-4">
        {completedWines.length === 0 ? (
          <section className="rounded-2xl bg-white border border-stone-200/80 p-8 text-center shadow-sm">
            <Radar className="mx-auto size-10 text-stone-300" />
            <p className="mt-3 font-bold text-stone-800">Aún no hay fichas completadas</p>
            <p className="mt-1 text-sm text-stone-500">
              {isAmateur
                ? 'Cuando puntúes los vinos, aquí verás tu perfil de cata.'
                : 'Cuando puntúes los vinos, aquí verás su gráfico organoléptico.'}
            </p>
            <Link
              to={`/cata/${token}`}
              className="mt-5 inline-flex rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
            >
              Ir al panel
            </Link>
          </section>
        ) : (
          <>
            <section className="rounded-2xl bg-white border border-stone-200/80 p-3 shadow-sm">
              <p className="px-2 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                Elige un vino
              </p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {completedWines.map((w) => {
                  const sc = session.scores.find((s) => s.sample_id === w.sample_id)
                  const on = (activeWine?.sample_id ?? '') === w.sample_id
                  return (
                    <button
                      key={w.sample_id}
                      type="button"
                      onClick={() => setActiveId(w.sample_id)}
                      className={`shrink-0 max-w-[11rem] rounded-xl px-3 py-2.5 text-left transition ${
                        on
                          ? 'bg-brand text-white shadow-sm'
                          : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      <span className="block text-sm font-extrabold truncate">{wineLabel(w)}</span>
                      <span className={`block text-xs font-bold tabular-nums ${on ? 'text-white/80' : 'text-stone-500'}`}>
                        {sc?.total ?? '—'} pts
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {activeWine && activeScore && (
              <section className="rounded-2xl bg-white border border-stone-200/80 p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-black text-stone-900">{wineLabel(activeWine)}</h2>
                    <p className="text-sm text-stone-500">
                      {activeWine.winery?.trim() || 'Bodega sin indicar'}
                      {activeWine.vintage ? ` · ${activeWine.vintage}` : ''}
                    </p>
                  </div>
                  <p className="text-2xl font-black tabular-nums text-[#b33a2e]">
                    {activeScore.total}
                    <span className="text-sm font-bold text-stone-400 ml-1">
                      /{isAmateur ? 35 : 100}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-[#faf9f6] border border-stone-100 p-2 sm:p-3">
                  {isAmateur ? (
                    <AmateurRadar scores={activeScore.criteria as AmateurScoreMap} />
                  ) : (
                    <SensoryRadar scores={activeScore.criteria as ScoreMap} />
                  )}
                </div>

                {isAmateur && (activeScore.tags?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(activeScore.tags as AmateurTagId[]).map((id) => {
                      const def = AMATEUR_TAGS.find((t) => t.id === id)
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-full bg-[#fbe7ec] px-2.5 py-1 text-xs font-bold text-[#8e2440]"
                        >
                          {def?.icon} {def?.label ?? id}
                        </span>
                      )
                    })}
                  </div>
                )}

                {activeScore.notes?.trim() && (
                  <p className="text-sm text-stone-600 bg-stone-50 rounded-xl px-3 py-2.5 leading-relaxed">
                    {activeScore.notes}
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
