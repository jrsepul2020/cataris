import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Maximize2 } from 'lucide-react'
import { AmateurRadar } from '../../components/AmateurRadar'
import { BrandMark } from '../../components/BrandMark'
import { CatarisPromoBlock } from '../../components/CatarisPromoBlock'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import { SensoryRadar } from '../../components/SensoryRadar'
import {
  type AmateurScoreMap,
} from '../../data/amateurCriteria'
import { getOrgPin } from '../../lib/orgPin'
import { enterProjection, printReport } from '../../lib/printReport'
import {
  adminPath,
  formatTastingDate,
  gestionPath,
  proApi,
  tastingKindFlags,
  tastingKindLabel,
  wineLabel,
  type ProAdminAuth,
  type ProAdminView,
  type ProParticipantAdmin,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'
import type { ScoreMap } from '../../types'

function buildRanking(view: ProAdminView, participants: ProParticipantAdmin[]) {
  return view.wines
    .map((w) => {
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
      return { wine: w, avg, n: nums.length }
    })
    .filter((r) => r.avg != null)
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
}

function wineAvg(
  view: ProAdminView,
  sampleId: string,
  participants: ProParticipantAdmin[],
): number | null {
  const ids = new Set(participants.map((p) => p.id))
  const nums = view.scores
    .filter((s) => s.sample_id === sampleId && s.completed && ids.has(s.participant_id))
    .map((s) => s.total)
  if (nums.length === 0) return null
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
}

function avgCriteriaMap(
  view: ProAdminView,
  sampleId: string,
  participants: ProParticipantAdmin[],
): Record<string, number> | null {
  const ids = new Set(participants.map((p) => p.id))
  const rows = view.scores.filter(
    (s) => s.sample_id === sampleId && s.completed && ids.has(s.participant_id),
  )
  if (rows.length === 0) return null
  const sums: Record<string, number> = {}
  const counts: Record<string, number> = {}
  for (const row of rows) {
    const crit = row.criteria ?? {}
    for (const [k, v] of Object.entries(crit)) {
      if (typeof v !== 'number' || Number.isNaN(v)) continue
      sums[k] = (sums[k] ?? 0) + v
      counts[k] = (counts[k] ?? 0) + 1
    }
  }
  const out: Record<string, number> = {}
  for (const k of Object.keys(sums)) {
    out[k] = Math.round((sums[k] / counts[k]) * 10) / 10
  }
  return Object.keys(out).length > 0 ? out : null
}

export function ProInformeAdmin() {
  const { adminToken, tastingId } = useParams()
  const navigate = useNavigate()
  const [view, setView] = useState<ProAdminView | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const auth: ProAdminAuth | null = useMemo(() => {
    if (adminToken) return { kind: 'token', adminToken }
    const pin = getOrgPin()
    if (tastingId && pin) return { kind: 'pin', pin, tastingId }
    return null
  }, [adminToken, tastingId])

  const backPath = adminToken
    ? adminPath(adminToken)
    : tastingId
      ? gestionPath(tastingId)
      : '/pro'

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no configurado')
      setLoading(false)
      return
    }
    if (!auth) {
      setError('PIN_REQUIRED')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setView(await proApi.adminOpenWith(auth))
    } catch (e) {
      setView(null)
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    if (!auth && tastingId && !getOrgPin()) {
      navigate('/pro', { replace: true })
      return
    }
    void load()
  }, [auth, load, navigate, tastingId])

  const proParts = useMemo(
    () => (view?.participants ?? []).filter((p) => !p.revoked && p.taster_mode === 'pro'),
    [view],
  )
  const amateurParts = useMemo(
    () => (view?.participants ?? []).filter((p) => !p.revoked && p.taster_mode === 'amateur'),
    [view],
  )
  const proRank = useMemo(
    () => (view ? buildRanking(view, proParts) : []),
    [view, proParts],
  )
  const amateurRank = useMemo(
    () => (view ? buildRanking(view, amateurParts) : []),
    [view, amateurParts],
  )

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-white">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !view) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-white">
        <div className="text-center">
          <p className="font-bold">No se pudo abrir el informe</p>
          <p className="mt-1 text-sm text-stone-500">{error}</p>
          <Link to={backPath} className="mt-4 inline-flex text-sm font-bold text-brand">
            Volver
          </Link>
        </div>
      </div>
    )
  }

  const active = view.participants.filter((p) => !p.revoked)
  const { showPro, showAmateur, isMixed } = tastingKindFlags(view.tasting_kind)

  return (
    <div className="min-h-dvh bg-white text-stone-900">
      <div className="print:hidden sticky top-0 z-10 border-b bg-white/95 backdrop-blur px-4 py-3 flex flex-wrap gap-2 justify-between items-center">
        <Link
          to={backPath}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="size-4" />
          Volver al dashboard
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => enterProjection()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold"
          >
            <Maximize2 className="size-3.5" />
            Proyectar
          </button>
          <button
            type="button"
            onClick={() => printReport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white"
          >
            <Download className="size-3.5" />
            Descargar / imprimir PDF
          </button>
        </div>
      </div>

      <article className="max-w-3xl mx-auto px-5 py-10 space-y-8 print:max-w-none print:px-0 print:py-4">
        <div className="print:hidden">
          <DataRetentionNotice variant="admin" />
        </div>
        <header className="text-center space-y-3">
          <BrandMark className="mx-auto size-16" />
          <p className="text-[11px] font-extrabold tracking-[0.25em] uppercase text-brand">
            Informe de cata · CATARIS PRO
          </p>
          <h1 className="text-3xl sm:text-5xl font-black leading-tight">{view.name}</h1>
          <p className="text-base font-bold text-stone-700">
            {view.tasting_date
              ? formatTastingDate(view.tasting_date)
              : new Date(view.created_at).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
          </p>
          <p className="text-sm text-stone-500">
            {tastingKindLabel(view.tasting_kind)} ·{' '}
            {view.status === 'open' ? 'Abierta' : 'Cerrada'}
            {view.closed_at
              ? ` · cerrada ${new Date(view.closed_at).toLocaleDateString('es-ES')}`
              : ''}
          </p>
        </header>

        {view.notes?.trim() ? (
          <section className="rounded-xl border border-stone-100 bg-stone-50/80 px-4 py-4 text-left">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-2">
              Notas de la cata
            </h2>
            <p className="text-sm sm:text-base text-stone-700 whitespace-pre-wrap">
              {view.notes.trim()}
            </p>
          </section>
        ) : null}

        <CatarisPromoBlock />

        <section>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
            Vinos catados
          </h2>
          <ol className="space-y-3">
            {view.wines.map((w, i) => {
              const avgPro = showPro ? wineAvg(view, w.sample_id, proParts) : null
              const avgAm = showAmateur ? wineAvg(view, w.sample_id, amateurParts) : null
              return (
                <li
                  key={w.sample_id}
                  className="rounded-xl border border-stone-100 px-4 py-3"
                >
                  <div className="flex gap-3 items-start justify-between">
                    <div className="flex gap-3 min-w-0">
                      <span className="text-stone-300 font-black tabular-nums w-6">
                        {i + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="font-black text-lg">{wineLabel(w)}</p>
                        <p className="text-sm text-stone-500">
                          {[w.winery, w.variety, w.vintage, w.code ? `#${w.code}` : null]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      {showPro && (
                        <p className="text-sm">
                          <span className="text-[10px] font-extrabold uppercase text-stone-400">
                            Media pro
                          </span>
                          <span className="ml-2 text-xl font-black tabular-nums text-[#b33a2e]">
                            {avgPro == null ? '—' : avgPro.toLocaleString('es-ES')}
                          </span>
                          <span className="text-xs text-stone-400">/100</span>
                        </p>
                      )}
                      {showAmateur && (
                        <p className="text-sm">
                          <span className="text-[10px] font-extrabold uppercase text-stone-400">
                            Media party
                          </span>
                          <span className="ml-2 text-xl font-black tabular-nums text-[#b33a2e]">
                            {avgAm == null ? '—' : avgAm.toLocaleString('es-ES')}
                          </span>
                          <span className="text-xs text-stone-400">/35</span>
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {(showPro || showAmateur) && (
          <section className={`grid gap-6 ${showPro && showAmateur ? 'sm:grid-cols-2' : ''}`}>
            {showPro && (
              <RankBlock
                title={isMixed ? 'Clasificación profesionales' : 'Clasificación'}
                max={100}
                rows={proRank}
              />
            )}
            {showAmateur && (
              <RankBlock
                title={isMixed ? 'Clasificación aficionados' : 'Clasificación'}
                max={35}
                rows={amateurRank}
              />
            )}
          </section>
        )}

        {(showPro || showAmateur) && (
          <section className="space-y-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400">
              {showPro
                ? 'Estudio organoléptico (medias)'
                : 'Perfiles de cata (medias)'}
            </h2>
            {view.wines.map((w) => {
              const proAvg = showPro
                ? avgCriteriaMap(view, w.sample_id, proParts)
                : null
              const amAvg = showAmateur
                ? avgCriteriaMap(view, w.sample_id, amateurParts)
                : null
              if (!proAvg && !amAvg) {
                return (
                  <div key={w.sample_id} className="rounded-xl border border-stone-100 p-4">
                    <p className="font-black">{wineLabel(w)}</p>
                    <p className="mt-1 text-sm text-stone-400">Sin fichas completadas aún.</p>
                  </div>
                )
              }
              return (
                <div
                  key={w.sample_id}
                  className="rounded-xl border border-stone-100 p-4 space-y-4 break-inside-avoid"
                >
                  <p className="font-black text-lg">{wineLabel(w)}</p>
                  <div
                    className={`grid gap-6 ${proAvg && amAvg ? 'sm:grid-cols-2' : ''}`}
                  >
                    {proAvg && (
                      <div>
                        {isMixed && (
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                            Perfil profesional (media)
                          </p>
                        )}
                        <SensoryRadar scores={proAvg as ScoreMap} />
                      </div>
                    )}
                    {amAvg && (
                      <div>
                        {isMixed && (
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                            Perfil aficionado (media)
                          </p>
                        )}
                        <AmateurRadar scores={amAvg as AmateurScoreMap} />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </section>
        )}

        <section>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
            Asistentes ({active.length})
          </h2>
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-100">
            {active.map((p) => {
              const done = view.scores.filter(
                (s) => s.participant_id === p.id && s.completed,
              ).length
              return (
                <li key={p.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="font-bold min-w-0">
                    {p.display_name}
                    {isMixed && (
                      <span className="ml-2 text-[10px] uppercase tracking-wide text-stone-400">
                        {p.taster_mode === 'amateur'
                          ? 'Aficionado'
                          : p.taster_mode === 'pro'
                            ? 'Profesional'
                            : 'Sin modo'}
                      </span>
                    )}
                    {p.email && (
                      <span className="mt-0.5 block text-xs font-semibold text-stone-500 truncate">
                        {p.email}
                        {p.marketing_opt_in ? ' · opt-in comercial' : ''}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-stone-500 font-semibold shrink-0">
                    {done}/{view.wines.length} fichas
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
            Notas destacadas
          </h2>
          {view.scores.filter((s) => s.completed && s.notes?.trim()).length === 0 ? (
            <p className="text-sm text-stone-400">Sin notas escritas.</p>
          ) : (
            <ul className="space-y-2">
              {view.scores
                .filter((s) => s.completed && s.notes?.trim())
                .slice(0, 40)
                .map((s) => {
                  const p = view.participants.find((x) => x.id === s.participant_id)
                  const w = view.wines.find((x) => x.sample_id === s.sample_id)
                  return (
                    <li
                      key={`${s.participant_id}-${s.sample_id}`}
                      className="rounded-xl bg-stone-50 px-4 py-3 text-sm"
                    >
                      <p className="font-bold text-stone-800">
                        {p?.display_name} · {w ? wineLabel(w) : 'Vino'} · {s.total} pts
                      </p>
                      <p className="mt-1 text-stone-600">{s.notes}</p>
                    </li>
                  )
                })}
            </ul>
          )}
        </section>

        <CatarisPromoBlock />

        <p className="text-center text-[10px] text-stone-400 print:mt-4">
          Generado con CATARIS PRO · {new Date().toLocaleString('es-ES')} · Puedes enviar este
          PDF por WhatsApp a los asistentes.
        </p>
      </article>
    </div>
  )
}

function RankBlock({
  title,
  max,
  rows,
}: {
  title: string
  max: number
  rows: ReturnType<typeof buildRanking>
}) {
  return (
    <div>
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-1">
        {title}
      </h2>
      <p className="text-[11px] text-stone-400 mb-3">Máximo {max}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-stone-400">Sin medias aún.</p>
      ) : (
        <ol className="space-y-1.5">
          {rows.map((r, i) => (
            <li
              key={r.wine.sample_id}
              className="flex justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-sm"
            >
              <span className="font-bold">
                <span className="text-stone-400 tabular-nums mr-1">{i + 1}.</span>
                {wineLabel(r.wine)}
              </span>
              <span className="font-black tabular-nums text-[#b33a2e]">
                {r.avg?.toLocaleString('es-ES')}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
