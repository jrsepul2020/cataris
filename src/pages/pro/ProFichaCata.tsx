import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, StickyNote } from 'lucide-react'
import {
  proApi,
  wineLabel,
  type ProSession,
  type ProWine,
} from '../../lib/proTasting'
import {
  calcCompleted,
  calcTotal,
  categoriesForSheet,
  getMedal,
  medalLabel,
  sheetKindFromCategory,
  SHEET_KIND_LABEL,
  totalCriteriaForSheet,
} from '../../data/criteria'
import { ScoringGrid } from '../../components/ScoringGrid'
import { CriteriaSection } from '../../components/CriteriaSection'
import { SaveScoreButton } from '../../components/SaveScoreButton'
import { NotesSheet } from '../../components/NotesSheet'
import { medalTextClass } from '../../components/MedalBadge'
import { TOTAL_SCORE_COLOR } from '../../data/tones'
import type { CriterionId, ScoreMap } from '../../types'
import { isSupabaseConfigured } from '../../lib/supabase'
import { AmateurFichaCata } from './AmateurFichaCata'

export function ProFichaCata() {
  const { token = '', sampleId = '' } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState<ProSession | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [criteria, setCriteria] = useState<ScoreMap>({})
  const [notes, setNotes] = useState('')
  const [notesOpen, setNotesOpen] = useState(false)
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
      if (s.taster_mode === 'amateur') {
        setSession(s)
        setLoading(false)
        return
      }
      setSession(s)
      const existing = s.scores.find((x) => x.sample_id === sampleId)
      const c = (existing?.criteria ?? {}) as ScoreMap
      setCriteria(c)
      setNotes(existing?.notes ?? '')
      if (existing?.completed) {
        setSavedSig(sig(c))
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

  const sheetKind = sheetKindFromCategory(wine?.category)
  const categories = categoriesForSheet(sheetKind)
  const totalCriteria = totalCriteriaForSheet(sheetKind)
  const done = calcCompleted(criteria, sheetKind)
  const total = calcTotal(criteria)
  const medal = getMedal(total, done === totalCriteria)
  const signature = sig(criteria)
  const pending = done === totalCriteria && signature !== savedSig
  const canEdit = session?.can_edit === true

  function setCriterion(id: CriterionId, value: number) {
    if (!canEdit) return
    setCriteria((prev) => ({ ...prev, [id]: value }))
    setSaved(false)
  }

  async function handleSave() {
    if (!canEdit || done !== totalCriteria) return
    setSaving(true)
    try {
      await proApi.upsertScore({
        token,
        sampleId,
        criteria,
        notes,
        total,
        medal,
        completed: true,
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
            : msg,
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="h-dvh grid place-items-center bg-[#eef0ed]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (session?.taster_mode === 'amateur') {
    return <AmateurFichaCata />
  }

  if (error || !session || !wine) {
    return (
      <div className="h-dvh grid place-items-center p-6 bg-[#eef0ed]">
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
    <div className="ficha-screen flex flex-col h-dvh max-h-dvh overflow-hidden bg-[#eef0ed]">
      <header className="shrink-0 bg-brand text-white px-2 sm:px-4 py-1.5 md:py-2">
        <div className="flex items-center gap-2">
          <Link
            to={`/cata/${token}`}
            className="h-10 min-w-10 shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 md:px-3 text-sm font-bold hover:bg-white/20"
          >
            <ArrowLeft className="size-5" />
            <span className="hidden sm:inline">Panel</span>
          </Link>
          <div className="flex-1 min-w-0 text-center px-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-accent truncate">
              CATARIS PRO · {session.display_name}
            </p>
            <h1 className="text-base sm:text-xl md:text-2xl font-black leading-tight truncate">
              {wineLabel(wine)}
            </h1>
            <p className="text-xs md:text-sm font-semibold text-brand-muted truncate">
              {SHEET_KIND_LABEL[sheetKind]}
              {' · '}
              {wine.winery?.trim() || 'Bodega sin indicar'}
            </p>
          </div>
          <span className="w-10 sm:w-[4.5rem] shrink-0" aria-hidden />
        </div>
      </header>

      {!canEdit && (
        <p className="shrink-0 bg-amber-50 text-amber-900 text-center text-xs font-semibold py-2 border-b border-amber-100">
          Cata cerrada — solo consulta. No se pueden guardar cambios.
        </p>
      )}

      <div className="hidden desk:flex flex-1 min-h-0 p-4 lg:p-6 overflow-hidden w-full">
        <div className="mx-auto flex w-full max-w-[1280px] flex-1 min-h-0 min-w-0 rounded-2xl border border-stone-200/80 bg-white overflow-hidden shadow-sm">
          <div className="flex-1 min-w-0 min-h-0">
            <ScoringGrid
              flush
              categories={categories}
              scores={criteria}
              onScore={setCriterion}
            />
          </div>
          <aside className="w-[220px] xl:w-[260px] shrink-0 min-h-0 flex flex-col gap-3 border-l border-stone-200 bg-stone-50/80 p-4 overflow-hidden">
            <div className="shrink-0 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Total
                </p>
                <p
                  className={`font-black tabular-nums leading-none ${total > 0 ? TOTAL_SCORE_COLOR : 'text-stone-300'}`}
                  style={{ fontSize: 'clamp(2.25rem, 5vh, 3.25rem)' }}
                >
                  {total}
                </p>
              </div>
              <p className={`text-sm font-extrabold ${medalTextClass(medal)}`}>
                {done === totalCriteria ? medalLabel(medal) : `${done}/${totalCriteria}`}
              </p>
            </div>
            <div className="flex-1 min-h-0 flex flex-col">
              <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Notas de cata
              </label>
              <textarea
                value={notes}
                onChange={(e) => {
                  if (!canEdit) return
                  setNotes(e.target.value)
                  setSaved(false)
                }}
                readOnly={!canEdit}
                rows={6}
                className="mt-1.5 flex-1 min-h-0 w-full resize-none rounded-xl border border-amber-200 bg-[#fffbf1] px-3 py-2 text-sm"
                placeholder="Aromas, sabores, impresión…"
              />
            </div>
            <SaveScoreButton
              done={done}
              saving={saving}
              saved={saved}
              pending={pending && canEdit}
              onSave={() => void handleSave()}
              totalCriteria={totalCriteria}
              className="w-full min-h-12 text-sm"
            />
          </aside>
        </div>
      </div>

      <div className="desk:hidden flex-1 min-h-0 flex flex-col gap-1.5 p-1 overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl bg-white border border-stone-200/70">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="min-h-0 border-b-2 border-stone-200 last:border-b-0"
              style={{ flex: `${cat.criteria.length} 1 0%` }}
            >
              <CriteriaSection
                category={cat}
                scores={criteria}
                onScore={setCriterion}
              />
            </div>
          ))}
        </div>

        <div
          className="shrink-0 flex items-stretch gap-1.5 rounded-xl bg-white border border-stone-200/70 p-1.5"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="shrink-0 w-[4.75rem] rounded-lg bg-[#fff5f3] border-2 border-[#f3cfc9] flex flex-col items-center justify-center py-1">
            <span className={`text-[1.9rem] font-black tabular-nums leading-none ${total > 0 ? TOTAL_SCORE_COLOR : 'text-stone-300'}`}>
              {total}
            </span>
            <span className={`mt-0.5 text-[10px] font-extrabold uppercase tracking-wide ${done === totalCriteria ? medalTextClass(medal) : 'text-stone-400'}`}>
              {done === totalCriteria ? medalLabel(medal) : `${done}/${totalCriteria}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            className="relative shrink-0 w-[4.25rem] rounded-lg bg-[#fff1d6] border-2 border-[#f6d48f] text-[#8a5410] flex flex-col items-center justify-center gap-0.5"
          >
            <StickyNote className="size-5" />
            <span className="text-[11px] font-extrabold">Notas</span>
            {notes.trim() && (
              <span className="absolute top-1 right-1 size-2.5 rounded-full bg-[#e07b00] ring-2 ring-[#fff1d6]" />
            )}
          </button>
          <SaveScoreButton
            done={done}
            saving={saving}
            saved={saved}
            pending={pending && canEdit}
            onSave={() => void handleSave()}
            totalCriteria={totalCriteria}
            className="flex-1 min-w-0 min-h-14 px-2 text-xs leading-tight"
          />
        </div>
      </div>

      <NotesSheet
        open={notesOpen}
        initialValue={notes}
        title={wineLabel(wine)}
        onClose={() => setNotesOpen(false)}
        onSave={(value) => {
          if (canEdit) {
            setNotes(value)
            setSaved(false)
          }
          setNotesOpen(false)
        }}
      />
    </div>
  )
}

function sig(criteria: ScoreMap): string {
  return Object.keys(criteria)
    .sort()
    .map((k) => `${k}:${criteria[k as CriterionId]}`)
    .join('|')
}
