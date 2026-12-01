import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { proApi, type ProSession } from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

export function ProFeedback() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [easyUse, setEasyUse] = useState('')
  const [improve, setImprove] = useState('')
  const [missing, setMissing] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [formError, setFormError] = useState('')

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
      if (s.feedback_submitted) setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    if (!easyUse.trim() && !improve.trim() && !missing.trim()) {
      setFormError('Escribe al menos una respuesta (la encuesta es opcional, pero no puede ir vacía).')
      return
    }
    setSaving(true)
    try {
      await proApi.submitFeedback({
        token,
        easyUse,
        improve,
        missing,
      })
      setDone(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error'
      setFormError(
        msg === 'FEEDBACK_EMPTY'
          ? 'Escribe al menos una respuesta.'
          : msg === 'TOKEN_REVOKED'
            ? 'Tu enlace ha sido revocado.'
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

  if (error || !session) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="text-center">
          <p className="font-bold text-stone-800">No se puede abrir la encuesta</p>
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
        <div className="max-w-lg mx-auto px-4 sm:px-6 pt-6 pb-12 flex items-start gap-3">
          <Link
            to={`/cata/${token}`}
            className="size-10 shrink-0 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <BrandMark className="size-12 shadow-md ring-2 ring-white/20" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              Feedback
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-black">Ayúdanos a mejorar CATARIS</h1>
            <p className="mt-1 text-sm text-brand-muted">Opcional · {session.display_name}</p>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 sm:px-6 -mt-6 pb-16">
        {done ? (
          <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-8 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
              <Check className="size-7" strokeWidth={2.5} />
            </span>
            <h2 className="mt-4 text-xl font-black text-stone-900">¡Gracias!</h2>
            <p className="mt-2 text-sm text-stone-500 leading-relaxed">
              Tu opinión nos ayuda a mejorar la experiencia de cata.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={() => navigate(`/cata/${token}/graficos`)}
                className="rounded-xl bg-brand px-4 py-3 text-sm font-extrabold text-white"
              >
                Ver gráficos
              </button>
              <Link
                to={`/cata/${token}`}
                className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold text-stone-700"
              >
                Volver al panel
              </Link>
            </div>
          </section>
        ) : (
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 sm:p-7 space-y-5"
          >
            <p className="text-sm text-stone-500 leading-relaxed">
              🍷 Tu opinión es opcional, pero nos ayuda muchísimo. Puedes responder solo a lo que
              quieras.
            </p>

            <label className="block space-y-1.5">
              <span className="text-sm font-extrabold text-stone-900">
                1. ¿Te resultó fácil utilizar la aplicación?
              </span>
              <span className="block text-xs text-stone-500">
                Si encontraste alguna dificultad o hubo algo que no entendiste, cuéntanoslo.
              </span>
              <textarea
                className="field mt-1 min-h-[5.5rem] resize-y"
                value={easyUse}
                onChange={(e) => setEasyUse(e.target.value)}
                placeholder="Tu respuesta…"
                maxLength={2000}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-extrabold text-stone-900">
                2. ¿Qué es lo que cambiarías o mejorarías?
              </span>
              <span className="block text-xs text-stone-500">
                No importa si es una pequeña mejora o una gran idea.
              </span>
              <textarea
                className="field mt-1 min-h-[5.5rem] resize-y"
                value={improve}
                onChange={(e) => setImprove(e.target.value)}
                placeholder="Tu respuesta…"
                maxLength={2000}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-extrabold text-stone-900">
                3. ¿Qué echaste en falta?
              </span>
              <span className="block text-xs text-stone-500">
                ¿Hay alguna función o información que te hubiera gustado tener disponible?
              </span>
              <textarea
                className="field mt-1 min-h-[5.5rem] resize-y"
                value={missing}
                onChange={(e) => setMissing(e.target.value)}
                placeholder="Tu respuesta…"
                maxLength={2000}
              />
            </label>

            {formError && (
              <p className="rounded-xl bg-rose-50 border border-rose-100 px-3 py-2 text-sm font-semibold text-rose-800">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-12 rounded-xl bg-brand text-sm font-extrabold text-white disabled:opacity-40"
            >
              {saving ? 'Enviando…' : 'Enviar opiniones'}
            </button>

            <button
              type="button"
              onClick={() => navigate(`/cata/${token}`)}
              className="w-full text-sm font-bold text-stone-500 hover:text-stone-800"
            >
              Ahora no, volver al panel
            </button>
          </form>
        )}
      </main>
    </div>
  )
}
