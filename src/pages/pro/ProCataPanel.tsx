import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, CheckCircle2, CircleDashed, Clock3, Download, MessageSquareHeart, Radar, Wine } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import {
  nextPendingWineId,
  proApi,
  wineLabel,
  wineStatus,
  type ProSession,
  type TasterMode,
  type WineEvalStatus,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

const STATUS_UI: Record<
  WineEvalStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  todo: {
    label: 'Pendiente',
    className: 'bg-stone-100 text-stone-500',
    Icon: CircleDashed,
  },
  progress: {
    label: 'En curso',
    className: 'bg-[#fff1dc] text-[#b0650d]',
    Icon: Clock3,
  },
  done: {
    label: 'Completada',
    className: 'bg-brand-soft text-brand',
    Icon: CheckCircle2,
  },
}

export function ProCataPanel() {
  const { token = '' } = useParams()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [picked, setPicked] = useState<TasterMode | null>(null)
  const [savingMode, setSavingMode] = useState(false)
  const [modeError, setModeError] = useState('')

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      setSession(await proApi.openSession(token))
    } catch (e) {
      setSession(null)
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'TOKEN_REVOKED'
          ? 'Este enlace ha sido revocado por la organización.'
          : msg === 'TOKEN_INVALID'
            ? 'Enlace no válido o caducado.'
            : msg,
      )
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  // Cata profesional o Party: fijar modo automáticamente (sin pantalla de elección)
  useEffect(() => {
    if (!session || session.taster_mode || !session.can_edit) return
    const kind = session.tasting_kind ?? 'mixed'
    if (kind !== 'pro' && kind !== 'party') return
    const mode: TasterMode = kind === 'pro' ? 'pro' : 'amateur'
    let cancelled = false
    setSavingMode(true)
    void (async () => {
      try {
        await proApi.setTasterMode(token, mode)
        if (!cancelled) await load()
      } catch {
        /* si falla, el usuario puede reintentar vía UI mixta no aplica; se queda cargando/error en panel */
      } finally {
        if (!cancelled) setSavingMode(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [session, token, load])

  async function confirmMode() {
    if (!picked || !session?.can_edit) return
    setSavingMode(true)
    setModeError('')
    try {
      await proApi.setTasterMode(token, picked)
      await load()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      setModeError(
        msg === 'MODE_LOCKED'
          ? 'Ya has empezado a puntuar; no puedes cambiar de modo.'
          : msg === 'TASTING_CLOSED'
            ? 'La cata está cerrada.'
            : msg,
      )
    } finally {
      setSavingMode(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="text-center">
          <div className="mx-auto size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <p className="mt-3 text-sm text-stone-500">Abriendo tu cata…</p>
        </div>
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef] p-6">
        <div className="max-w-md rounded-3xl bg-white border border-stone-200 p-8 text-center shadow-sm">
          <p className="text-lg font-black text-stone-900">No se puede abrir la cata</p>
          <p className="mt-2 text-sm text-stone-500">{error || 'Sesión no disponible'}</p>
        </div>
      </div>
    )
  }

  // Primera pantalla: elegir Profesional / Aficionado (solo catas mixtas)
  if (!session.taster_mode) {
    const kind = session.tasting_kind ?? 'mixed'
    if (kind === 'pro' || kind === 'party' || savingMode) {
      return (
        <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
          <div className="text-center">
            <div className="mx-auto size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
            <p className="mt-3 text-sm text-stone-500">Preparando tu cata…</p>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-dvh bg-[#f4f3ef]">
        <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
          <div className="max-w-lg mx-auto px-5 pt-12 pb-16 text-center">
            <BrandMark className="mx-auto size-24 shadow-xl ring-2 ring-white/30" />
            <p className="mt-5 text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              CATARIS
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Hola, {session.display_name}
            </h1>
            <p className="mt-3 text-base text-white/90 font-semibold">
              Hoy vamos a catar vinos.
            </p>
            <p className="mt-2 text-sm text-brand-muted">{session.tasting_name}</p>
          </div>
        </header>

        <main className="max-w-lg mx-auto px-5 -mt-8 pb-16">
          <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-6 sm:p-8">
            <p className="text-sm font-bold text-stone-600 text-center">
              Indica si eres profesional o aficionado
            </p>

            <div className="mt-5 space-y-3">
              {(
                [
                  {
                    id: 'pro' as const,
                    title: 'Profesional',
                    desc: 'Ficha OIV completa. Criterios técnicos y puntuación hasta 100.',
                  },
                  {
                    id: 'amateur' as const,
                    title: 'Aficionado',
                    desc: 'Cata guiada sencilla. 7 criterios del 1 al 5, etiquetas y notas.',
                  },
                ] as const
              ).map((opt) => {
                const active = picked === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!session.can_edit}
                    onClick={() => setPicked(opt.id)}
                    className={`w-full text-left rounded-2xl border-2 p-4 transition ${
                      active
                        ? 'border-[#8e2440] bg-[#fdf2f5] ring-2 ring-[#8e2440]/20'
                        : 'border-stone-200 hover:border-stone-300 bg-white'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 size-6 shrink-0 rounded-md border-2 grid place-items-center ${
                          active
                            ? 'border-[#8e2440] bg-[#8e2440] text-white'
                            : 'border-stone-300 bg-white'
                        }`}
                        aria-hidden
                      >
                        {active && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <div>
                        <p className="font-black text-stone-900">{opt.title}</p>
                        <p className="mt-1 text-sm text-stone-500 leading-relaxed">{opt.desc}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {modeError && (
              <p className="mt-4 text-sm font-semibold text-rose-700 text-center">{modeError}</p>
            )}

            {!session.can_edit ? (
              <p className="mt-5 text-center text-sm text-stone-500">
                La cata está cerrada y aún no se eligió un modo para este enlace.
              </p>
            ) : (
              <button
                type="button"
                disabled={!picked || savingMode}
                onClick={() => void confirmMode()}
                className="mt-6 w-full min-h-12 rounded-xl bg-[#8e2440] text-sm font-extrabold text-white disabled:opacity-40"
              >
                {savingMode ? 'Guardando…' : 'Continuar'}
              </button>
            )}
          </section>
        </main>
      </div>
    )
  }

  const highlightId = session.can_edit ? nextPendingWineId(session) : null
  const allDone = session.wines.every((w) => wineStatus(session, w.sample_id) === 'done')
  const isAmateur = session.taster_mode === 'amateur'
  const maxPts = isAmateur ? 35 : 100

  return (
    <div className="min-h-dvh bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8 pb-14 flex items-start gap-3">
          <BrandMark className="size-14 shadow-lg ring-2 ring-white/25" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              CATARIS {isAmateur ? '· Cata amateur' : 'PRO'}
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
              {session.tasting_name}
            </h1>
            <p className="mt-2 text-sm text-brand-muted/90">
              Hola, <span className="font-bold text-white">{session.display_name}</span>
              <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                {isAmateur ? 'Aficionado' : 'Profesional'}
              </span>
              {session.status === 'closed' && (
                <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                  Cata cerrada
                </span>
              )}
            </p>
            <p className="mt-4 text-[15px] font-semibold text-white/90">
              Hoy cataremos estos vinos.
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-4">
        <DataRetentionNotice
          variant="taster"
          downloadHref={`/cata/${token}/informe`}
        />

        {allDone && (
          <section className="rounded-3xl bg-gradient-to-br from-[#8e2440] to-[#5c1528] text-white p-6 sm:p-8 shadow-lg space-y-4">
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#f7c9d4]">
                Cata finalizada
              </p>
              <h2 className="mt-2 text-2xl font-black">Gracias por participar</h2>
              <p className="mt-2 text-sm text-[#f7c9d4] leading-relaxed">
                Gracias por participar en esta experiencia CATARIS. La organización
                publicará próximamente los resultados.
              </p>
              {session.can_edit && (
                <p className="mt-3 text-sm text-white/80">
                  Mientras la cata siga abierta, puedes revisar y modificar tus puntuaciones.
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 flex-wrap">
              <Link
                to={`/cata/${token}/graficos`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-[#8e2440] hover:bg-[#fff5f7]"
              >
                <Radar className="size-4.5" />
                {isAmateur ? 'Ver mi perfil de cata' : 'Ver gráficos organolépticos'}
              </Link>
              <Link
                to={`/cata/${token}/informe`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-[#8e2440] hover:bg-[#fff5f7]"
              >
                <Download className="size-4.5" />
                Descargar mi informe
              </Link>
              {!session.feedback_submitted && (
                <Link
                  to={`/cata/${token}/encuesta`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 border border-white/25 px-4 py-3 text-sm font-bold text-white hover:bg-white/25"
                >
                  <MessageSquareHeart className="size-4.5" />
                  Ayúdanos a mejorar
                </Link>
              )}
            </div>
          </section>
        )}

        <ul className="space-y-3">
          {session.wines.map((w) => {
            const st = wineStatus(session, w.sample_id)
            const score = session.scores.find((s) => s.sample_id === w.sample_id)
            const { label, className, Icon } = STATUS_UI[st]
            const highlighted = highlightId === w.sample_id
            return (
              <li key={w.sample_id}>
                <Link
                  to={`/cata/${token}/ficha/${w.sample_id}`}
                  className={`block rounded-2xl border bg-white p-4 sm:p-5 transition shadow-sm ${
                    highlighted
                      ? 'border-[#8e2440] ring-2 ring-[#8e2440]/25 pro-wine-pulse'
                      : 'border-stone-200/80 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`grid size-11 shrink-0 place-items-center rounded-xl ${
                        highlighted ? 'bg-[#8e2440] text-white' : 'bg-[#fbe7ec] text-[#8e2440]'
                      }`}
                    >
                      <Wine className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-stone-900 truncate">
                          {wineLabel(w)}
                        </h2>
                        {highlighted && (
                          <span className="rounded-full bg-[#8e2440] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                            Siguiente
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-stone-500 truncate">
                        {w.winery?.trim() || 'Bodega sin indicar'}
                        {w.vintage ? ` · ${w.vintage}` : ''}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${className}`}
                        >
                          <Icon className="size-3.5" />
                          {label}
                        </span>
                        <span
                          className={`text-2xl font-black tabular-nums ${
                            score?.completed ? 'text-[#b33a2e]' : 'text-stone-300'
                          }`}
                        >
                          {score?.completed ? (
                            <>
                              {score.total}
                              <span className="text-xs font-bold text-stone-400 ml-0.5">
                                /{maxPts}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>

        {!allDone && (
          <div className="pt-2 text-center">
            <Link
              to={`/cata/${token}/informe`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-brand hover:underline"
            >
              <Download className="size-4" />
              Descargar mi informe
            </Link>
          </div>
        )}

        {!session.can_edit && (
          <p className="text-center text-sm text-stone-500 pt-2">
            La cata está cerrada. Solo puedes consultar tus puntuaciones.
          </p>
        )}
      </main>
    </div>
  )
}
