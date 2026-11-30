import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, CircleDashed, Clock3, Wine } from 'lucide-react'
import {
  nextPendingWineId,
  proApi,
  wineLabel,
  wineStatus,
  type ProSession,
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
    className: 'bg-[#e3f5ea] text-[#1f7a4a]',
    Icon: CheckCircle2,
  },
}

export function ProCataPanel() {
  const { token = '' } = useParams()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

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

  const highlightId = session.can_edit ? nextPendingWineId(session) : null
  const allDone = session.wines.every((w) => wineStatus(session, w.sample_id) === 'done')

  return (
    <div className="min-h-dvh bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8 pb-14">
          <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
            CATARIS PRO
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
            {session.tasting_name}
          </h1>
          <p className="mt-2 text-sm text-brand-muted/90">
            Hola, <span className="font-bold text-white">{session.display_name}</span>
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
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-4">
        {allDone && (
          <section className="rounded-3xl bg-gradient-to-br from-[#8e2440] to-[#5c1528] text-white p-6 sm:p-8 shadow-lg">
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#f7c9d4]">
              Cata finalizada
            </p>
            <h2 className="mt-2 text-2xl font-black">Gracias por participar</h2>
            <p className="mt-2 text-sm text-[#f7c9d4] leading-relaxed">
              Gracias por participar en esta experiencia CATARIS PRO. La organización
              publicará próximamente los resultados.
            </p>
            {session.can_edit && (
              <p className="mt-3 text-sm text-white/80">
                Mientras la cata siga abierta, puedes revisar y modificar tus puntuaciones.
              </p>
            )}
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
                          {score?.completed ? score.total : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>

        {!session.can_edit && (
          <p className="text-center text-sm text-stone-500 pt-2">
            La cata está cerrada. Solo puedes consultar tus puntuaciones.
          </p>
        )}
      </main>
    </div>
  )
}
