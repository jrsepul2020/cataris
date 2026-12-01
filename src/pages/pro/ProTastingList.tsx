import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Plus, RefreshCw, Trash2, Wine } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { getOrgPin, setOrgPin } from '../../lib/orgPin'
import {
  gestionPath,
  proApi,
  type ProTastingListItem,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

export function ProTastingList() {
  const [pin, setPin] = useState(() => getOrgPin() ?? '')
  const [unlocked, setUnlocked] = useState(() => !!getOrgPin())
  const [items, setItems] = useState<ProTastingListItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async (orgPin: string) => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await proApi.listTastings(orgPin)
      setItems(res.tastings ?? [])
      setOrgPin(orgPin)
      setUnlocked(true)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'PIN_INVALID' || msg === 'PIN_REQUIRED'
          ? 'PIN incorrecto.'
          : msg,
      )
      setUnlocked(false)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const saved = getOrgPin()
    if (saved) void load(saved)
  }, [load])

  async function onUnlock(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{4}$/.test(pin)) {
      setError('El PIN debe tener 4 dígitos.')
      return
    }
    await load(pin)
  }

  async function deleteTasting(t: ProTastingListItem) {
    const orgPin = getOrgPin() ?? pin
    if (!orgPin) return
    if (
      !window.confirm(
        `¿Eliminar «${t.name}» y TODOS sus datos?\n\nSe borrarán catadores, puntuaciones, notas, feedback y enlaces. No se puede deshacer.`,
      )
    )
      return
    const typed = window.prompt(
      `Para confirmar, escribe el nombre exacto de la cata:\n\n${t.name}`,
    )
    if (typed == null) return
    if (typed.trim() !== t.name) {
      window.alert('El nombre no coincide. No se ha eliminado nada.')
      return
    }
    setBusyId(t.tasting_id)
    setError('')
    try {
      await proApi.deleteTasting({
        kind: 'pin',
        pin: orgPin,
        tastingId: t.tasting_id,
      })
      sessionStorage.removeItem(`pro_admin_${t.tasting_id}`)
      setItems((prev) => prev.filter((x) => x.tasting_id !== t.tasting_id))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar')
    } finally {
      setBusyId('')
    }
  }

  if (!unlocked) {
    return (
      <div className="min-h-full bg-[#f4f3ef]">
        <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-14 flex items-start gap-4">
            <BrandMark className="size-16 sm:size-20 shadow-lg ring-2 ring-white/25" />
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
                CATARIS PRO
              </p>
              <h1 className="mt-2 text-2xl sm:text-3xl font-black">Catas privadas</h1>
              <p className="mt-2 text-sm text-brand-muted/90">
                Introduce el PIN de organización para ver y gestionar tus catas.
              </p>
            </div>
          </div>
        </header>

        <form
          onSubmit={(e) => void onUnlock(e)}
          className="max-w-md mx-auto px-4 -mt-8 pb-16"
        >
          <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-brand">
              <Lock className="size-5" />
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Acceso organizador
              </h2>
            </div>
            <label className="block space-y-1.5 max-w-[10rem]">
              <span className="label">PIN (4 dígitos)</span>
              <input
                className="field tracking-[0.35em] font-black text-center text-lg"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                required
              />
            </label>
            {error && <p className="text-sm font-semibold text-rose-700">{error}</p>}
            <button
              type="submit"
              disabled={loading || pin.length !== 4}
              className="w-full min-h-12 rounded-xl bg-[#8e2440] text-sm font-extrabold text-white disabled:opacity-40"
            >
              {loading ? 'Abriendo…' : 'Ver mis catas'}
            </button>
          </section>
        </form>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-14 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <BrandMark className="size-14 shadow-lg ring-2 ring-white/25" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
                CATARIS PRO
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-black">Catas privadas</h1>
              <p className="mt-1 text-sm text-brand-muted/90">
                {items.length} {items.length === 1 ? 'cata' : 'catas'} · resultados en vivo
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load(getOrgPin() ?? pin)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <Link
              to="/pro/nueva"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-3 py-2 text-xs font-extrabold hover:brightness-110"
            >
              <Plus className="size-3.5" />
              Nueva cata
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-4">
        {error && (
          <p className="rounded-2xl bg-rose-50 border border-rose-100 px-4 py-3 text-sm font-semibold text-rose-800">
            {error}
          </p>
        )}

        {loading && items.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200/70 p-10 grid place-items-center">
            <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <section className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-8 text-center">
            <BrandMark className="mx-auto size-16 opacity-90" />
            <h2 className="mt-3 text-lg font-black text-stone-900">Aún no hay catas privadas</h2>
            <p className="mt-2 text-sm text-stone-500 max-w-sm mx-auto">
              Crea la primera, envía los enlaces por WhatsApp y vuelve aquí para seguir la
              evolución y los resultados.
            </p>
            <Link
              to="/pro/nueva"
              className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-4 py-2.5 text-sm font-extrabold text-white"
            >
              <Plus className="size-4" />
              Crear cata privada
            </Link>
          </section>
        ) : (
          <ul className="space-y-3">
            {items.map((t) => {
              const maxScores = t.wine_count * t.participant_count
              const pct =
                maxScores > 0
                  ? Math.round((t.completed_scores / maxScores) * 100)
                  : 0
              return (
                <li
                  key={t.tasting_id}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      to={gestionPath(t.tasting_id)}
                      className="flex min-w-0 flex-1 items-start gap-3 hover:opacity-90 transition"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#fbe7ec] text-[#8e2440]">
                        <Wine className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-black text-stone-900 truncate">
                            {t.name}
                          </h2>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                              t.status === 'open'
                                ? 'bg-brand-soft text-brand'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            {t.status === 'open' ? 'Abierta' : 'Cerrada'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {new Date(t.created_at).toLocaleString('es-ES')}
                          {t.closed_at &&
                            ` · cerrada ${new Date(t.closed_at).toLocaleString('es-ES')}`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-stone-600">
                          <span>{t.wine_count} vinos</span>
                          <span>{t.participant_count} catadores</span>
                          <span>
                            {t.completed_scores}/{maxScores || 0} fichas · {pct}%
                          </span>
                          {(t.pro_count > 0 || t.amateur_count > 0) && (
                            <span className="text-stone-400">
                              {t.pro_count} pro · {t.amateur_count} amateur
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      title="Eliminar cata"
                      disabled={busyId === t.tasting_id}
                      onClick={() => void deleteTasting(t)}
                      className="shrink-0 grid size-10 place-items-center rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <p className="text-center text-xs text-stone-400 pt-2">
          Los resultados se ven en vivo. No hace falta pagar ni esperar al cierre.
        </p>
      </main>
    </div>
  )
}
