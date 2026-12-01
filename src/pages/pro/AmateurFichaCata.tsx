import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import {
  AMATEUR_CRITERIA,
  AMATEUR_MAX,
  AMATEUR_MAX_TOTAL,
  AMATEUR_TAG_LIMIT,
  AMATEUR_TAGS,
  amateurComplete,
  amateurDone,
  amateurTotal,
  type AmateurCriterionId,
  type AmateurScoreMap,
  type AmateurTagId,
} from '../../data/amateurCriteria'
import { proApi, wineLabel, type ProSession, type ProWine } from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

export function AmateurFichaCata() {
  const { token = '', sampleId = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [scores, setScores] = useState<AmateurScoreMap>({})
  const [tags, setTags] = useState<AmateurTagId[]>([])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [savedSig, setSavedSig] = useState('')

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const s = await proApi.openSession(token)
      if (!s.taster_mode) {
        navigate(`/cata/${token}`, { replace: true })
        return
      }
      if (s.taster_mode !== 'amateur') {
        setError('Esta ficha es para modo aficionado.')
        setSession(s)
        return
      }
      setSession(s)
      const existing = s.scores.find((x) => x.sample_id === sampleId)
      const c = (existing?.criteria ?? {}) as AmateurScoreMap
      const t = (existing?.tags ?? []).filter((id): id is AmateurTagId =>
        AMATEUR_TAGS.some((x) => x.id === id),
      )
      setScores(c)
      setTags(t)
      setNotes(existing?.notes ?? '')
      if (existing?.completed) {
        setSavedSig(sig(c, t, existing.notes ?? ''))
        setSaved(true)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [token, sampleId, navigate])

  useEffect(() => {
    void load()
  }, [load])

  const wine: ProWine | undefined = useMemo(
    () => session?.wines.find((w) => w.sample_id === sampleId),
    [session, sampleId],
  )

  const done = amateurDone(scores)
  const total = amateurTotal(scores)
  const ready = amateurComplete(scores, tags)
  const signature = sig(scores, tags, notes)
  const pending = ready && signature !== savedSig
  const canEdit = session?.can_edit === true

  function setCriterion(id: AmateurCriterionId, value: number) {
    if (!canEdit) return
    setScores((prev) => ({ ...prev, [id]: value }))
    setSaved(false)
  }

  function toggleTag(id: AmateurTagId) {
    if (!canEdit) return
    setTags((prev) => {
      if (prev.includes(id)) return prev.filter((t) => t !== id)
      if (prev.length >= AMATEUR_TAG_LIMIT) return prev
      return [...prev, id]
    })
    setSaved(false)
  }

  async function handleSave() {
    if (!canEdit || !ready) return
    setSaving(true)
    try {
      await proApi.upsertScore({
        token,
        sampleId,
        criteria: scores,
        notes,
        total,
        medal: '',
        completed: true,
        tags,
      })
      setSavedSig(signature)
      setSaved(true)
      navigate(`/cata/${token}`, { replace: true })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al guardar'
      window.alert(
        msg === 'TASTING_CLOSED'
          ? 'La cata está cerrada. Ya no se pueden modificar puntuaciones.'
          : msg === 'TOKEN_REVOKED'
            ? 'Tu enlace ha sido revocado.'
            : msg === 'MODE_REQUIRED'
              ? 'Elige primero si eres profesional o aficionado.'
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

  if (error || !session || !wine) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="text-center">
          <p className="font-bold text-stone-800">No se puede abrir la ficha</p>
          <p className="mt-1 text-sm text-stone-500">{error || 'Vino no pertenece a esta cata'}</p>
          <Link to={`/cata/${token}`} className="mt-4 inline-flex text-sm font-bold text-brand">
            Volver al panel
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#f4f3ef] flex flex-col">
      <header className="shrink-0 bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white px-3 sm:px-5 py-3">
        <div className="max-w-xl mx-auto flex items-center gap-2">
          <Link
            to={`/cata/${token}`}
            className="size-10 shrink-0 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-accent truncate">
              Cata amateur · {session.display_name}
            </p>
            <h1 className="text-lg sm:text-xl font-black leading-tight truncate">
              {wineLabel(wine)}
            </h1>
            <p className="text-xs text-brand-muted truncate">
              {wine.winery?.trim() || 'Bodega sin indicar'}
            </p>
          </div>
          <div className="shrink-0 w-14 text-right">
            <p
              className={`text-2xl font-black tabular-nums leading-none ${
                total > 0 ? 'text-white' : 'text-white/40'
              }`}
            >
              {total}
            </p>
            <p className="text-[10px] font-bold text-white/70">/{AMATEUR_MAX_TOTAL}</p>
          </div>
        </div>
      </header>

      {!canEdit && (
        <p className="shrink-0 bg-amber-50 text-amber-900 text-center text-xs font-semibold py-2 border-b border-amber-100">
          Cata cerrada — solo consulta. No se pueden guardar cambios.
        </p>
      )}

      <main className="flex-1 max-w-xl mx-auto w-full px-4 sm:px-5 py-5 pb-28 space-y-4">
        {AMATEUR_CRITERIA.map((c) => {
          const value = scores[c.id]
          return (
            <section
              key={c.id}
              className="rounded-2xl bg-white border border-stone-200/80 p-4 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl leading-none" aria-hidden>
                  {c.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-black text-stone-900">{c.label}</h2>
                  <p className="mt-0.5 text-sm font-semibold text-stone-700">{c.question}</p>
                  <p className="mt-1 text-xs text-stone-500 leading-relaxed">{c.tip}</p>
                  <div className="mt-3 flex gap-2">
                    {Array.from({ length: AMATEUR_MAX }, (_, i) => i + 1).map((n) => {
                      const active = value === n
                      return (
                        <button
                          key={n}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setCriterion(c.id, n)}
                          className={`size-10 rounded-xl text-sm font-black tabular-nums transition ${
                            active
                              ? 'bg-[#8e2440] text-white shadow-sm'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          } disabled:opacity-60`}
                          aria-label={`${c.label}: ${n}`}
                          aria-pressed={active}
                        >
                          {n}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          )
        })}

        <section className="rounded-2xl bg-white border border-stone-200/80 p-4 shadow-sm">
          <h2 className="font-black text-stone-900">
            📝 ¿Qué te ha parecido este vino?
          </h2>
          <p className="mt-1 text-xs text-stone-500 leading-relaxed">
            Describe libremente aromas, recuerdos, emociones o situaciones en las que
            disfrutarías este vino.
          </p>
          <textarea
            value={notes}
            onChange={(e) => {
              if (!canEdit) return
              setNotes(e.target.value)
              setSaved(false)
            }}
            readOnly={!canEdit}
            rows={4}
            className="mt-3 w-full resize-none rounded-xl border border-amber-200 bg-[#fffbf1] px-3 py-2.5 text-sm"
            placeholder="Me recuerda a…"
          />
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/80 p-4 shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-black text-stone-900">Elige tres etiquetas</h2>
            <span className="text-xs font-bold text-stone-500 tabular-nums">
              {tags.length}/{AMATEUR_TAG_LIMIT}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            ¿Cómo describirías el perfil de este vino?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {AMATEUR_TAGS.map((t) => {
              const active = tags.includes(t.id)
              const blocked = !active && tags.length >= AMATEUR_TAG_LIMIT
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!canEdit || blocked}
                  onClick={() => toggleTag(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold transition ${
                    active
                      ? 'bg-[#8e2440] text-white'
                      : blocked
                        ? 'bg-stone-50 text-stone-300'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  } disabled:cursor-not-allowed`}
                  aria-pressed={active}
                >
                  <span aria-hidden>{t.icon}</span>
                  {t.label}
                </button>
              )
            })}
          </div>
        </section>
      </main>

      <div
        className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white/95 backdrop-blur px-4 py-3"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-xl mx-auto flex items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-stone-500">
              {done}/{AMATEUR_CRITERIA.length} criterios
              {tags.length < AMATEUR_TAG_LIMIT
                ? ` · faltan ${AMATEUR_TAG_LIMIT - tags.length} etiquetas`
                : ''}
            </p>
            <p className="text-lg font-black tabular-nums text-[#b33a2e]">
              {total}
              <span className="text-sm font-bold text-stone-400"> / {AMATEUR_MAX_TOTAL}</span>
            </p>
          </div>
          <button
            type="button"
            disabled={!canEdit || !ready || saving || (saved && !pending)}
            onClick={() => void handleSave()}
            className="ml-auto min-h-12 rounded-xl bg-[#8e2440] px-5 text-sm font-extrabold text-white disabled:opacity-40"
          >
            {saving ? 'Guardando…' : saved && !pending ? 'Guardado' : 'Guardar puntuación'}
          </button>
        </div>
      </div>
    </div>
  )
}

function sig(scores: AmateurScoreMap, tags: AmateurTagId[], notes: string): string {
  const c = AMATEUR_CRITERIA.map((x) => `${x.id}:${scores[x.id] ?? ''}`).join('|')
  const t = [...tags].sort().join(',')
  return `${c}#${t}#${notes}`
}
