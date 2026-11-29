import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { CATEGORIES, TOTAL_CRITERIA, calcCompleted, calcTotal } from '../data/criteria'
import { CriteriaSection } from '../components/CriteriaSection'
import { ScoringGrid } from '../components/ScoringGrid'
import { FichaSidebar } from '../components/FichaSidebar'
import { NotesFab, NotesSheet } from '../components/NotesSheet'
import { MedalBadge } from '../components/MedalBadge'
import { getMedal } from '../data/criteria'
import type { CriterionId } from '../types'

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

  const [index, setIndex] = useState(0)
  const [notesOpen, setNotesOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const sample = samples[index]
  const score = sample ? getScoreForSample(sample.id) : undefined
  const criteria = score?.criteria ?? {}
  const notes = score?.notes ?? ''
  const done = calcCompleted(criteria)
  const total = calcTotal(criteria)
  const medal = getMedal(
    total,
    done === TOTAL_CRITERIA,
    settings.medalThresholds,
  )

  const canPrev = index > 0
  const canNext = index < samples.length - 1

  async function handleSave() {
    if (!sample) return
    setSaving(true)
    try {
      await saveScore(sample.id)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  if (samples.length === 0) {
    return (
      <div className="h-full grid place-items-center p-8 text-center bg-[#f3f4f2]">
        <div>
          <p className="text-lg font-bold text-stone-800">No hay muestras</p>
          <p className="mt-1 text-sm text-stone-500">
            Registra muestras con categoría y nombre para empezar a catar.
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

  return (
    <div className="ficha-screen flex flex-col h-full max-h-full overflow-hidden bg-[#eef0ed]">
      <header className="shrink-0 bg-[#1a432e] text-white px-3 sm:px-4 py-2">
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver al panel"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <p className="text-base sm:text-lg font-extrabold tracking-tight">
              Ficha de cata
            </p>
            <p className="text-[11px] text-emerald-100/70 truncate md:hidden">
              Muestra {sample.code}
              {sample.category ? ` · ${sample.category}` : ''}
            </p>
          </div>
        </div>
      </header>

      {/* —— Tablet / PC (landscape o ≥ md) —— */}
      <div className="hidden md:flex flex-1 min-h-0 gap-3 p-3 overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 relative">
          <ScoringGrid
            scores={criteria}
            onScore={(id, value) => void setCriterion(sample.id, id, value)}
          />
          <NotesFab
            hasNotes={Boolean(notes.trim())}
            onOpen={() => setNotesOpen(true)}
            className="!absolute !right-3 !bottom-3 !size-12"
          />
        </div>

        <div className="w-[280px] xl:w-[320px] shrink-0 min-h-0">
          <FichaSidebar
            sample={sample}
            scores={criteria}
            thresholds={settings.medalThresholds}
            showMedal={settings.showMedal}
            index={index}
            totalSamples={samples.length}
            saving={saving}
            saved={saved}
            canPrev={canPrev}
            canNext={canNext}
            onPrev={() => setIndex((i) => Math.max(0, i - 1))}
            onNext={() => setIndex((i) => Math.min(samples.length - 1, i + 1))}
            onSave={() => void handleSave()}
            onReset={() => {
              if (window.confirm('¿Reiniciar la puntuación de esta muestra?')) {
                void resetScore(sample.id)
              }
            }}
          />
        </div>
      </div>

      {/* —— Móvil portrait —— */}
      <div className="md:hidden flex-1 min-h-0 flex flex-col gap-1.5 p-1.5 overflow-hidden">
        <div className="shrink-0 rounded-xl bg-white border border-stone-200/70 flex items-center justify-between px-1 py-1">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="size-9 grid place-items-center rounded-lg text-stone-600 disabled:opacity-25"
            aria-label="Muestra anterior"
          >
            <ChevronLeft className="size-5" />
          </button>
          <div className="text-center min-w-0 px-1">
            <p className="text-sm font-extrabold text-[#1a432e] truncate">
              Muestra {sample.code}
            </p>
            <p className="text-[10px] text-stone-500 truncate">
              {sample.category || sample.name || `${index + 1} / ${samples.length}`}
            </p>
          </div>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => setIndex((i) => Math.min(samples.length - 1, i + 1))}
            className="size-9 grid place-items-center rounded-lg text-stone-600 disabled:opacity-25"
            aria-label="Muestra siguiente"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        <div className="shrink-0 rounded-xl bg-white border border-stone-200/70 px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-wider text-stone-400">
              Puntuación total
            </p>
            <p
              className={`text-3xl font-extrabold tabular-nums leading-none ${
                total > 0 ? 'text-rose-600' : 'text-stone-300'
              }`}
            >
              {total}
            </p>
            <p className="text-[10px] text-stone-500 mt-0.5">
              {done} de {TOTAL_CRITERIA}
            </p>
          </div>
          {settings.showMedal && <MedalBadge medal={medal} compact />}
        </div>

        {(sample.category || sample.name) && (
          <div className="shrink-0 rounded-xl bg-white/80 border border-stone-200/60 px-3 py-1.5 text-[11px] text-stone-600 truncate">
            <span className="font-bold text-stone-800">
              {sample.category || 'Sin categoría'}
            </span>
            {sample.name ? ` · ${sample.name}` : ''}
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-4 gap-1 overflow-hidden">
          {CATEGORIES.map((cat) => (
            <CriteriaSection
              key={cat.id}
              category={cat}
              scores={criteria}
              compact
              onScore={(id: CriterionId, value: number) =>
                void setCriterion(sample.id, id, value)
              }
            />
          ))}
        </div>

        <div className="shrink-0 flex gap-2">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-extrabold uppercase ${
              saved ? 'bg-emerald-600 text-white' : 'bg-[#1a432e] text-white'
            }`}
          >
            {saved ? 'Guardado' : saving ? 'Guardando…' : 'Grabar puntuación'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Reiniciar la puntuación de esta muestra?')) {
                void resetScore(sample.id)
              }
            }}
            className="size-10 grid place-items-center rounded-xl text-rose-600 bg-rose-50"
            aria-label="Reiniciar"
          >
            <RotateCcw className="size-4" />
          </button>
        </div>

        <NotesFab
          hasNotes={Boolean(notes.trim())}
          onOpen={() => setNotesOpen(true)}
        />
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
