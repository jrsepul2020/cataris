import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Maximize2 } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { enterProjection } from '../../lib/printReport'
import {
  AMATEUR_TAGS,
  tagLabel,
  type AmateurTagId,
} from '../../data/amateurCriteria'
import {
  formatTastingDate,
  proApi,
  tastingKindFlags,
  tastingKindLabel,
  wineLabel,
  type ProAdminView,
  type ProParticipantAdmin,
  type TasterMode,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

function modeLabel(mode: TasterMode | null): string {
  if (mode === 'pro') return 'Profesional'
  if (mode === 'amateur') return 'Aficionado'
  return 'Sin elegir'
}

function buildMatrix(view: ProAdminView, participants: ProParticipantAdmin[]) {
  return view.wines.map((w) => {
    const cells = participants.map((p) => {
      const sc = view.scores.find(
        (s) => s.participant_id === p.id && s.sample_id === w.sample_id,
      )
      return sc?.completed ? sc.total : null
    })
    const nums = cells.filter((n): n is number => n != null)
    const avg =
      nums.length > 0
        ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
        : null
    return { wine: w, cells, avg }
  })
}

export function ProResultados() {
  const { resultsToken = '' } = useParams()
  const [view, setView] = useState<ProAdminView | null>(null)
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
      setView(await proApi.openResults(resultsToken))
    } catch (e) {
      setView(null)
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [resultsToken])

  useEffect(() => {
    void load()
  }, [load])

  const proParts = useMemo(
    () => (view?.participants ?? []).filter((p) => p.taster_mode === 'pro'),
    [view],
  )
  const amateurParts = useMemo(
    () => (view?.participants ?? []).filter((p) => p.taster_mode === 'amateur'),
    [view],
  )
  const proRanking = useMemo(() => {
    if (!view) return []
    return buildMatrix(view, proParts)
      .filter((r) => r.avg != null)
      .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
  }, [view, proParts])
  const amateurRanking = useMemo(() => {
    if (!view) return []
    return buildMatrix(view, amateurParts)
      .filter((r) => r.avg != null)
      .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
  }, [view, amateurParts])

  const kindFlags = useMemo(
    () => tastingKindFlags(view?.tasting_kind),
    [view?.tasting_kind],
  )

  const tagCloud = useMemo(() => {
    if (!view || !kindFlags.showAmateur) return []
    const counts = new Map<string, number>()
    for (const s of view.scores) {
      if (!s.completed) continue
      const part = view.participants.find((p) => p.id === s.participant_id)
      if (part?.taster_mode !== 'amateur') continue
      for (const t of s.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([id, count]) => ({
        id,
        count,
        label: tagLabel(id),
        icon: AMATEUR_TAGS.find((t) => t.id === id)?.icon ?? '',
      }))
      .sort((a, b) => b.count - a.count)
  }, [view, kindFlags.showAmateur])

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !view) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="max-w-md text-center rounded-3xl bg-white border p-8">
          <BrandMark className="mx-auto size-16" />
          <p className="mt-4 font-black text-lg">Resultados no disponibles</p>
          <p className="mt-2 text-sm text-stone-500">
            {error === 'RESULTS_TOKEN_INVALID'
              ? 'Este enlace de resultados no es válido o ha sido regenerado.'
              : error}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-14">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => enterProjection()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
            >
              <Maximize2 className="size-3.5" />
              Pantalla completa
            </button>
          </div>
          <div className="text-center">
            <BrandMark className="mx-auto size-20 shadow-xl ring-2 ring-white/30" />
            <p className="mt-5 text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              Resultados finales
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black">{view.name}</h1>
            <p className="mt-2 text-sm text-brand-muted">
              {tastingKindLabel(view.tasting_kind)}
              {view.tasting_date ? ` · ${formatTastingDate(view.tasting_date)}` : ''}
              {' · '}
              {view.status === 'closed' ? 'Cata cerrada' : 'Cata en curso'}
              {view.closed_at && ` · ${new Date(view.closed_at).toLocaleDateString('es-ES')}`}
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-5">
        {kindFlags.showPro && proRanking.length > 0 && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              {kindFlags.isMixed ? 'Clasificación profesionales' : 'Clasificación'}
            </h2>
            <p className="text-xs text-stone-400 mt-1 mb-3">Máximo 100 puntos</p>
            <ol className="space-y-2">
              {proRanking.map((r, i) => (
                <li
                  key={r.wine.sample_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3"
                >
                  <span className="font-bold text-stone-900">
                    <span className="text-stone-400 mr-2 tabular-nums">{i + 1}.</span>
                    {wineLabel(r.wine)}
                  </span>
                  <span className="text-xl font-black tabular-nums text-[#b33a2e]">
                    {r.avg?.toLocaleString('es-ES')}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {kindFlags.showAmateur && amateurRanking.length > 0 && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              {kindFlags.isMixed ? 'Clasificación aficionados' : 'Clasificación'}
            </h2>
            <p className="text-xs text-stone-400 mt-1 mb-3">Máximo 35 puntos</p>
            <ol className="space-y-2">
              {amateurRanking.map((r, i) => (
                <li
                  key={r.wine.sample_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3"
                >
                  <span className="font-bold text-stone-900">
                    <span className="text-stone-400 mr-2 tabular-nums">{i + 1}.</span>
                    {wineLabel(r.wine)}
                  </span>
                  <span className="text-xl font-black tabular-nums text-[#b33a2e]">
                    {r.avg?.toLocaleString('es-ES')}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {kindFlags.showAmateur && tagCloud.length > 0 && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500 mb-3">
              Etiquetas más mencionadas
            </h2>
            <div className="flex flex-wrap gap-2">
              {tagCloud.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700"
                >
                  {t.icon} {t.label}
                  <span className="tabular-nums text-stone-400">×{t.count}</span>
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Puntuaciones y notas
            </h2>
          </div>
          {view.scores.filter((s) => {
            if (!s.completed) return false
            const p = view.participants.find((x) => x.id === s.participant_id)
            if (p?.taster_mode === 'pro') return kindFlags.showPro
            if (p?.taster_mode === 'amateur') return kindFlags.showAmateur
            return kindFlags.isMixed
          }).length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-stone-500">
              Aún no hay puntuaciones publicadas.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {view.scores
                .filter((s) => {
                  if (!s.completed) return false
                  const p = view.participants.find((x) => x.id === s.participant_id)
                  if (p?.taster_mode === 'pro') return kindFlags.showPro
                  if (p?.taster_mode === 'amateur') return kindFlags.showAmateur
                  return kindFlags.isMixed
                })
                .map((s) => {
                  const p = view.participants.find((x) => x.id === s.participant_id)
                  const w = view.wines.find((x) => x.sample_id === s.sample_id)
                  const tags = (s.tags ?? []) as AmateurTagId[]
                  return (
                    <li key={`${s.participant_id}-${s.sample_id}`} className="px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-bold text-stone-900">
                          {p?.display_name} · {w ? wineLabel(w) : 'Vino'}
                          {kindFlags.isMixed && (
                            <span className="ml-2 text-[10px] font-extrabold uppercase tracking-wide text-stone-400">
                              {modeLabel(p?.taster_mode ?? null)}
                            </span>
                          )}
                        </p>
                        <p className="text-xl font-black tabular-nums text-[#b33a2e]">
                          {s.total}
                        </p>
                      </div>
                      {kindFlags.showAmateur && tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {tags.map((id) => {
                            const def = AMATEUR_TAGS.find((t) => t.id === id)
                            return (
                              <span
                                key={id}
                                className="inline-flex items-center gap-1 rounded-full bg-[#fbe7ec] px-2 py-0.5 text-[11px] font-bold text-[#8e2440]"
                              >
                                {def?.icon} {def?.label ?? id}
                              </span>
                            )
                          })}
                        </div>
                      )}
                      {s.notes?.trim() && (
                        <p className="mt-2 text-sm text-stone-600 bg-stone-50 rounded-xl px-3 py-2">
                          {s.notes}
                        </p>
                      )}
                    </li>
                  )
                })}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
