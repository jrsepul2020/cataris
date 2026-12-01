import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BrandMark } from '../../components/BrandMark'
import { proApi, tastingKindLabel, type ProJoinPeek } from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

export function ProJoin() {
  const { joinToken = '' } = useParams()
  const navigate = useNavigate()
  const [peek, setPeek] = useState<ProJoinPeek | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setPeek(await proApi.peekJoin(joinToken))
    } catch (e) {
      setPeek(null)
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'JOIN_TOKEN_INVALID'
          ? 'Este enlace de grupo no es válido o ha sido regenerado.'
          : msg,
      )
    } finally {
      setLoading(false)
    }
  }, [joinToken])

  useEffect(() => {
    void load()
  }, [load])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setFormError('Escribe tu nombre (mínimo 2 caracteres).')
      return
    }
    setSaving(true)
    try {
      const res = await proApi.joinTasting(joinToken, trimmed)
      // Guardar token personal en esta sesión de navegador (por si vuelve)
      try {
        sessionStorage.setItem(
          `pro_join_${res.tasting_id}`,
          JSON.stringify({ access_token: res.access_token, display_name: res.display_name }),
        )
      } catch {
        /* ignore */
      }
      navigate(`/cata/${res.access_token}`, { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error'
      setFormError(
        msg === 'TASTING_CLOSED'
          ? 'La cata está cerrada.'
          : msg === 'PARTICIPANTS_REQUIRED'
            ? 'Se ha alcanzado el máximo de catadores.'
          : msg === 'PARTICIPANT_NAME_INVALID'
            ? 'Nombre no válido.'
            : msg,
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !peek) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="max-w-md text-center rounded-3xl bg-white border p-8">
          <BrandMark className="mx-auto size-16" />
          <p className="mt-4 font-black text-lg">No se puede unir a la cata</p>
          <p className="mt-2 text-sm text-stone-500">{error}</p>
        </div>
      </div>
    )
  }

  const kindHint =
    peek.tasting_kind === 'pro'
      ? 'Cata profesional (ficha OIV)'
      : peek.tasting_kind === 'party'
        ? 'Cata Party (guiada para aficionados)'
        : 'Cata mixta (profesional o aficionado)'

  return (
    <div className="min-h-dvh bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-lg mx-auto px-5 pt-12 pb-16 text-center">
          <BrandMark className="mx-auto size-24 shadow-xl ring-2 ring-white/30" />
          <p className="mt-5 text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
            CATARIS · {tastingKindLabel(peek.tasting_kind)}
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight leading-tight">
            {peek.tasting_name}
          </h1>
          <p className="mt-3 text-sm text-white/90 font-semibold">{kindHint}</p>
          <p className="mt-2 text-xs text-brand-muted">
            {peek.participant_count} {peek.participant_count === 1 ? 'persona' : 'personas'} ya unidas
          </p>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-5 -mt-8 pb-16">
        {!peek.can_join ? (
          <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-8 text-center">
            <p className="font-black text-stone-900">No se admiten más catadores</p>
            <p className="mt-2 text-sm text-stone-500">
              {peek.status === 'closed'
                ? 'La cata está cerrada.'
                : 'Se ha alcanzado el límite de participantes.'}
            </p>
          </section>
        ) : (
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="text-lg font-black text-stone-900 text-center">
                Escribe tu nombre para empezar
              </h2>
              <p className="mt-2 text-sm text-stone-500 text-center leading-relaxed">
                Este enlace es compartido. Cada móvil registra su nombre y entra a su propia cata.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="label">Tu nombre</span>
              <input
                className="field text-lg font-bold"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. María López"
                autoComplete="name"
                autoFocus
                maxLength={80}
                required
              />
            </label>

            {formError && (
              <p className="text-sm font-semibold text-rose-700 text-center">{formError}</p>
            )}

            <button
              type="submit"
              disabled={saving || name.trim().length < 2}
              className="w-full min-h-12 rounded-xl bg-brand text-sm font-extrabold text-white disabled:opacity-40"
            >
              {saving ? 'Entrando…' : 'Entrar a la cata'}
            </button>
          </form>
        )}
      </main>
    </div>
  )
}
