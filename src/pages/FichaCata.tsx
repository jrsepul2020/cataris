import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { NextWineModal, SavedModal } from '../components/SaveFlowModals'
import { ChevronLeft, Home, ChevronRight, RotateCcw, StickyNote } from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  calcCompleted,
  calcTotal,
  categoriesForSheet,
  getMedal,
  medalLabel,
  sheetKindFromCategory,
  SHEET_KIND_LABEL,
  totalCriteriaForSheet,
} from '../data/criteria'
import { CriteriaSection } from '../components/CriteriaSection'
import { ScoringGrid } from '../components/ScoringGrid'
import { FichaSidebar } from '../components/FichaSidebar'
import { NotesSheet } from '../components/NotesSheet'
import { medalTextClass } from '../components/MedalBadge'
import { SaveScoreButton } from '../components/SaveScoreButton'
import { TOTAL_SCORE_COLOR } from '../data/tones'
import type { CriterionId, ScoreMap } from '../types'
import { wineName as getWineName } from '../lib/useSampleRows'

const SAVED_SIGS_KEY = 'cataris_v2_saved_sigs'

function readSavedSigs(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SAVED_SIGS_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function criteriaSignature(criteria: ScoreMap): string {
  return Object.keys(criteria)
    .sort()
    .map((k) => `${k}:${criteria[k as CriterionId]}`)
    .join('|')
}

export function FichaCata() {
  const {
    samples,
    getScoreForSample,
    setCriterion,
    setNotes,
    resetScore,
    saveScore,
    settings,
  } = useApp()

  const [searchParams] = useSearchParams()
  const [index, setIndex] = useState(() =>
    Math.max(0, samples.findIndex((s) => s.id === searchParams.get('muestra'))),
  )
  const [notesOpen, setNotesOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [savedSigs, setSavedSigs] = useState<Record<string, string>>(readSavedSigs)
  const [flow, setFlow] = useState<null | 'saved' | 'next'>(null)
  const navigate = useNavigate()

  const sample = samples[index]
  const sheetKind = sheetKindFromCategory(sample?.category)
  const categories = categoriesForSheet(sheetKind)
  const totalCriteria = totalCriteriaForSheet(sheetKind)
  const score = sample ? getScoreForSample(sample.id) : undefined
  const criteria = score?.criteria ?? {}
  const notes = score?.notes ?? ''
  const done = calcCompleted(criteria, sheetKind)
  const total = calcTotal(criteria)
  const medal = getMedal(total, done === totalCriteria, settings.medalThresholds)
  const signature = criteriaSignature(criteria)
  const pending = done === totalCriteria && sample != null && savedSigs[sample.id] !== signature

  const canPrev = index > 0
  const canNext = index < samples.length - 1
  const goPrev = () => setIndex((i) => Math.max(0, i - 1))
  const goNext = () => setIndex((i) => Math.min(samples.length - 1, i + 1))

  /** Siguiente muestra sin completar a partir de la actual (da la vuelta al final) */
  const nextPendingIndex = (() => {
    for (let step = 1; step < samples.length; step++) {
      const i = (index + step) % samples.length
      const s = samples[i]
      const kind = sheetKindFromCategory(s.category)
      const c = getScoreForSample(s.id)?.criteria ?? {}
      if (calcCompleted(c, kind) < totalCriteriaForSheet(kind)) return i
    }
    return -1
  })()

  async function handleSave() {
    if (!sample || done !== totalCriteria) return
    setSaving(true)
    try {
      await saveScore(sample.id)
      const next = { ...savedSigs, [sample.id]: signature }
      setSavedSigs(next)
      localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      setFlow('saved')
    } finally {
      setSaving(false)
    }
  }

  function handleReset() {
    if (sample && window.confirm('¿Reiniciar la puntuación de esta muestra?')) {
      void resetScore(sample.id)
    }
  }

  if (samples.length === 0) {
    return (
      <div className="h-full grid place-items-center p-8 text-center bg-[#f3f4f2]">
        <div>
          <p className="text-lg font-bold text-stone-800">No hay muestras</p>
          <p className="mt-1 text-sm text-stone-500">
            Registra muestras con nombre y bodega para empezar a catar.
          </p>
          <Link
            to="/registrar"
            className="mt-5 inline-flex rounded-xl bg-brand text-white px-4 py-2.5 text-sm font-semibold"
          >
            Registrar muestras
          </Link>
        </div>
      </div>
    )
  }

  const wineName = getWineName(sample)

  return (
    <div className="ficha-screen flex flex-col h-full max-h-full overflow-hidden bg-[#eef0ed]">
      <header className="shrink-0 bg-brand text-white px-2 sm:px-4 py-1.5 md:py-2">
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/"
            className="h-9 md:h-10 min-w-9 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-1.5 md:px-3 text-sm font-semibold text-brand-muted hover:bg-white/10 hover:text-white"
            aria-label="Ir al panel principal"
            title="Panel principal"
          >
            <Home className="size-5" />
            <span className="hidden lg:inline">Panel</span>
          </Link>
          <span className="h-7 w-px shrink-0 bg-white/15 mx-0.5 md:mx-2" aria-hidden />
          <button
            type="button"
            disabled={!canPrev}
            onClick={goPrev}
            className="h-10 md:h-12 min-w-10 shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-white/10 md:pl-2 md:pr-4 text-sm font-bold hover:bg-white/20 disabled:opacity-25"
            aria-label="Muestra anterior"
          >
            <ChevronLeft className="size-6" />
            <span className="hidden md:inline">Anterior</span>
          </button>
          <div className="flex-1 min-w-0 text-center px-1">
            <h1 className="text-base sm:text-xl md:text-2xl xl:text-3xl font-black leading-tight truncate">
              {wineName}
            </h1>
            <p className="text-xs md:text-sm font-semibold text-[#bfe3c9] truncate">
              {SHEET_KIND_LABEL[sheetKind]}
              {' · '}
              {sample.winery?.trim() || 'Bodega sin indicar'}
              <span className="text-white/45 tabular-nums">
                {' · '}
                {index + 1}/{samples.length}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={!canNext}
            onClick={goNext}
            className="h-10 md:h-12 min-w-10 shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-white/10 md:pl-4 md:pr-2 text-sm font-bold hover:bg-white/20 disabled:opacity-25"
            aria-label="Muestra siguiente"
          >
            <span className="hidden md:inline">Siguiente</span>
            <ChevronRight className="size-6" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="desk:hidden size-9 sm:size-11 shrink-0 grid place-items-center rounded-xl text-[#ffb3ba] hover:bg-white/10"
            aria-label="Reiniciar puntuación"
            title="Reiniciar puntuación"
          >
            <RotateCcw className="size-4.5 sm:size-5" />
          </button>
          <span className="hidden desk:block h-7 w-px shrink-0 bg-white/15 mx-2" aria-hidden />
          <div className="hidden desk:block w-10 lg:w-[5.5rem] shrink-0" aria-hidden />
        </div>
      </header>

      {/* —— Horizontal (tablet / escritorio): ficha + lateral pegados —— */}
      <div className="hidden desk:flex flex-1 min-h-0 p-4 lg:p-6 overflow-hidden w-full">
        <div className="mx-auto flex w-full max-w-[1280px] flex-1 min-h-0 min-w-0 rounded-2xl border border-stone-200/80 bg-white overflow-hidden shadow-sm">
          <div className="flex-1 min-w-0 min-h-0">
            <ScoringGrid
              flush
              categories={categories}
              scores={criteria}
              onScore={(id, value) => void setCriterion(sample.id, id, value)}
            />
          </div>
          <div className="w-[220px] xl:w-[260px] shrink-0 min-h-0">
            <FichaSidebar
              flush
              sample={sample}
              scores={criteria}
              notes={notes}
              thresholds={settings.medalThresholds}
              showMedal={settings.showMedal}
              showCode={settings.showCode}
              index={index}
              totalSamples={samples.length}
              saving={saving}
              saved={saved}
              pending={pending}
              onSave={() => void handleSave()}
              onReset={handleReset}
              onSaveNotes={(value) => setNotes(sample.id, value)}
            />
          </div>
        </div>
      </div>

      {/* —— Móvil y tablet en vertical —— */}
      <div className="desk:hidden flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-3 p-1 sm:p-3 overflow-hidden">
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
                onScore={(id: CriterionId, value: number) =>
                  void setCriterion(sample.id, id, value)
                }
              />
            </div>
          ))}
        </div>

        <div className="shrink-0 flex items-stretch gap-1.5 rounded-xl bg-white border border-stone-200/70 p-1.5 shadow-[0_-4px_16px_-8px_rgb(0_0_0/0.15)]"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="shrink-0 w-[4.75rem] sm:w-28 rounded-lg bg-[#fff5f3] border-2 border-[#f3cfc9] flex flex-col items-center justify-center py-1">
            <span
              className={`text-[1.9rem] sm:text-5xl font-black tabular-nums leading-none ${
                total > 0 ? TOTAL_SCORE_COLOR : 'text-stone-300'
              }`}
            >
              {total}
            </span>
            <span
              className={`mt-0.5 text-[10px] sm:text-xs font-extrabold uppercase tracking-wide tabular-nums leading-none ${
                settings.showMedal && done === totalCriteria
                  ? medalTextClass(medal)
                  : 'text-stone-400'
              }`}
            >
              {settings.showMedal && done === totalCriteria
                ? medalLabel(medal)
                : `${done}/${totalCriteria}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            className="relative shrink-0 w-[4.25rem] sm:w-28 rounded-lg bg-[#fff1d6] border-2 border-[#f6d48f] text-[#8a5410] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition"
            aria-label="Notas de cata"
          >
            <StickyNote className="size-5 sm:size-6" />
            <span className="text-[11px] sm:text-sm font-extrabold">Notas</span>
            {notes.trim() && (
              <span className="absolute top-1 right-1 size-2.5 rounded-full bg-[#e07b00] ring-2 ring-[#fff1d6]" />
            )}
          </button>
          <SaveScoreButton
            done={done}
            saving={saving}
            saved={saved}
            pending={pending}
            onSave={() => void handleSave()}
            totalCriteria={totalCriteria}
            className="flex-1 min-w-0 min-h-14 sm:min-h-20 px-2 text-xs sm:text-lg leading-tight"
          />
        </div>
      </div>

      {flow === 'saved' && (
        <SavedModal
          wine={wineName}
          total={total}
          medalLabel={settings.showMedal ? medalLabel(medal) : undefined}
          hasNext={nextPendingIndex >= 0}
          onNext={() => setFlow('next')}
          onExit={() => navigate('/')}
          onClose={() => setFlow(null)}
        />
      )}
      {flow === 'next' && nextPendingIndex >= 0 && (
        <NextWineModal
          sample={samples[nextPendingIndex]}
          showCode={settings.showCode}
          position={`${nextPendingIndex + 1} de ${samples.length}`}
          onStart={() => {
            setIndex(nextPendingIndex)
            setFlow(null)
          }}
          onClose={() => setFlow(null)}
        />
      )}

      <NotesSheet
        open={notesOpen}
        initialValue={notes}
        title={wineName}
        onClose={() => setNotesOpen(false)}
        onSave={(value) => void setNotes(sample.id, value)}
      />
    </div>
  )
}
