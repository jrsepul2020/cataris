import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  CATEGORIES,
  TOTAL_CRITERIA,
  calcCompleted,
  calcTotal,
  getMedal,
} from '../data/criteria'
import { CriteriaSection } from '../components/CriteriaSection'
import { ScoringGrid } from '../components/ScoringGrid'
import { FichaSidebar } from '../components/FichaSidebar'
import { NotesFab, NotesSheet } from '../components/NotesSheet'
import { MedalBadge } from '../components/MedalBadge'
import { SaveScoreButton } from '../components/SaveScoreButton'
import { TOTAL_SCORE_COLOR } from '../data/tones'
import type { CriterionId, ScoreMap } from '../types'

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

  const sample = samples[index]
  const score = sample ? getScoreForSample(sample.id) : undefined
  const criteria = score?.criteria ?? {}
  const notes = score?.notes ?? ''
  const done = calcCompleted(criteria)
  const total = calcTotal(criteria)
  const medal = getMedal(total, done === TOTAL_CRITERIA, settings.medalThresholds)
  const signature = criteriaSignature(criteria)
  const pending = done === TOTAL_CRITERIA && sample != null && savedSigs[sample.id] !== signature

  const canPrev = index > 0
  const canNext = index < samples.length - 1
  const goPrev = () => setIndex((i) => Math.max(0, i - 1))
  const goNext = () => setIndex((i) => Math.min(samples.length - 1, i + 1))

  async function handleSave() {
    if (!sample || done !== TOTAL_CRITERIA) return
    setSaving(true)
    try {
      await saveScore(sample.id)
      const next = { ...savedSigs, [sample.id]: signature }
      setSavedSigs(next)
      localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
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
            to="/muestras"
            className="mt-5 inline-flex rounded-xl bg-[#1a432e] text-white px-4 py-2.5 text-sm font-semibold"
          >
            Registrar muestras
          </Link>
        </div>
      </div>
    )
  }

  const wineName = sample.name?.trim() || `Muestra ${sample.code}`

  return (
    <div className="ficha-screen flex flex-col h-full max-h-full overflow-hidden bg-[#eef0ed]">
      <header className="shrink-0 bg-[#1a432e] text-white px-2 sm:px-4 py-1.5 md:py-2">
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/"
            className="size-9 md:size-10 shrink-0 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver al panel"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <button
            type="button"
            disabled={!canPrev}
            onClick={goPrev}
            className="size-10 md:size-12 shrink-0 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-25"
            aria-label="Muestra anterior"
          >
            <ChevronLeft className="size-6 md:size-7" />
          </button>
          <div className="flex-1 min-w-0 text-center px-1">
            <h1 className="text-base sm:text-xl md:text-2xl xl:text-3xl font-black leading-tight truncate">
              {wineName}
            </h1>
            <p className="text-xs md:text-sm font-semibold text-[#bfe3c9] truncate">
              {sample.winery?.trim() || 'Bodega sin indicar'}
            </p>
          </div>
          <button
            type="button"
            disabled={!canNext}
            onClick={goNext}
            className="size-10 md:size-12 shrink-0 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-25"
            aria-label="Muestra siguiente"
          >
            <ChevronRight className="size-6 md:size-7" />
          </button>
          <div className="md:hidden shrink-0 min-w-11 rounded-xl bg-white px-1.5 py-1 text-center">
            <p
              className={`text-xl font-black tabular-nums leading-none ${
                total > 0 ? TOTAL_SCORE_COLOR : 'text-stone-300'
              }`}
            >
              {total}
            </p>
            <p className="text-[9px] font-bold text-stone-400 tabular-nums">
              {done}/{TOTAL_CRITERIA}
            </p>
          </div>
          <div className="hidden md:block size-10 shrink-0" aria-hidden />
        </div>
      </header>

      {/* —— Tablet / escritorio: ficha 65 % · barra lateral 35 % —— */}
      <div className="hidden md:flex flex-1 min-h-0 gap-3 p-3 overflow-hidden">
        <div className="basis-[65%] grow-0 shrink-0 min-w-0 min-h-0">
          <ScoringGrid
            scores={criteria}
            onScore={(id, value) => void setCriterion(sample.id, id, value)}
          />
        </div>
        <div className="flex-1 min-w-0 min-h-0">
          <FichaSidebar
            sample={sample}
            scores={criteria}
            notes={notes}
            thresholds={settings.medalThresholds}
            showMedal={settings.showMedal}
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

      {/* —— Móvil —— */}
      <div className="md:hidden flex-1 min-h-0 flex flex-col gap-1.5 p-1 overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl bg-white border border-stone-200/70">
          {CATEGORIES.map((cat) => (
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

        <div className="shrink-0 flex items-center gap-1.5">
          <NotesFab
            hasNotes={Boolean(notes.trim())}
            onOpen={() => setNotesOpen(true)}
            iconOnly
            className="shrink-0 h-11! shadow-none! border border-stone-200"
          />
          {settings.showMedal && <MedalBadge medal={medal} compact inline />}
          <SaveScoreButton
            done={done}
            saving={saving}
            saved={saved}
            pending={pending}
            onSave={() => void handleSave()}
            className="flex-1 min-w-0 h-11 px-2 text-xs"
          />
          <button
            type="button"
            onClick={handleReset}
            className="size-11 shrink-0 grid place-items-center rounded-xl bg-[#ffd9dc] text-[#a8262f]"
            aria-label="Reiniciar puntuación"
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
      </div>

      <NotesSheet
        open={notesOpen}
        initialValue={notes}
        sampleCode={sample.code}
        onClose={() => setNotesOpen(false)}
        onSave={(value) => void setNotes(sample.id, value)}
      />
    </div>
  )
}
