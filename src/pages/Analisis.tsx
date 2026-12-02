import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, PlusCircle, StickyNote } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Card, PageBody, PageHeader } from '../components/PageHeader'
import { MedalChip, StatusChip } from '../components/Chips'
import { SensoryRadar, qualityRatio } from '../components/SensoryRadar'
import {
  calcCompleted,
  calcTotal,
  categoriesForSheet,
  criteriaForSheet,
  getMedal,
  optionColumnIndex,
  sheetKindFromCategory,
  totalCriteriaForSheet,
  toneForColumn,
} from '../data/criteria'
import { CATEGORY_COLOR, TONE_ACTIVE, TONE_IDLE } from '../data/tones'
import { wineName } from '../lib/useSampleRows'
import type { CriterionId, ScoreMap } from '../types'

const CATEGORY_NAME: Record<string, string> = {
  vista: 'Vista',
  olfato: 'Olfato',
  sabor: 'Sabor',
  global: 'Global',
}

export function Analisis() {
  const { samples, scores, settings, getScoreForSample, setCriterion, setNotes } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [compare, setCompare] = useState(false)

  const selectedId = useMemo(() => {
    const fromUrl = searchParams.get('muestra')
    if (fromUrl && samples.some((s) => s.id === fromUrl)) return fromUrl
    const scored = samples.find((s) => {
      const kind = sheetKindFromCategory(s.category)
      return calcCompleted(getScoreForSample(s.id)?.criteria ?? {}, kind) > 0
    })
    return (scored ?? samples[0])?.id
  }, [searchParams, samples, getScoreForSample])

  const index = samples.findIndex((s) => s.id === selectedId)
  const sample = samples[index]
  const sheetKind = sheetKindFromCategory(sample?.category)
  const categories = categoriesForSheet(sheetKind)
  const allCriteria = criteriaForSheet(sheetKind)
  const totalCriteria = totalCriteriaForSheet(sheetKind)
  const score = sample ? getScoreForSample(sample.id) : undefined
  const criteria: ScoreMap = score?.criteria ?? {}
  const done = calcCompleted(criteria, sheetKind)
  const total = calcTotal(criteria)
  const complete = done === totalCriteria
  const medal = getMedal(total, complete, settings.medalThresholds)

  /** Media por criterio de las demás muestras completas del mismo tipo de ficha */
  const average = useMemo(() => {
    const others = scores.filter((s) => {
      if (s.sample_id === selectedId) return false
      const sm = samples.find((x) => x.id === s.sample_id)
      const kind = sheetKindFromCategory(sm?.category)
      if (kind !== sheetKind) return false
      return calcCompleted(s.criteria, kind) === totalCriteriaForSheet(kind)
    })
    if (others.length === 0) return null
    const avg: Partial<Record<CriterionId, number>> = {}
    for (const c of allCriteria) {
      avg[c.id] = others.reduce((sum, s) => sum + qualityRatio(c.id, s.criteria[c.id]), 0) / others.length
    }
    return { ratios: avg, count: others.length }
  }, [scores, selectedId, samples, sheetKind, allCriteria])

  const [draft, setDraft] = useState(score?.notes ?? '')
  const [notesSaved, setNotesSaved] = useState(false)
  useEffect(() => {
    setDraft(score?.notes ?? '')
    setNotesSaved(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])
  const notesDirty = draft !== (score?.notes ?? '')

  function select(id: string) {
    setSearchParams({ muestra: id }, { replace: true })
  }

  async function saveNotes() {
    if (!sample) return
    await setNotes(sample.id, draft.trim())
    setDraft(draft.trim())
    setNotesSaved(true)
    setTimeout(() => setNotesSaved(false), 2000)
  }

  if (!sample) {
    return (
      <div className="min-h-full bg-[#f4f3ef]">
        <PageHeader eyebrow="Análisis" title="Análisis sensorial" />
        <PageBody>
          <Card bodyClassName="px-6 py-12 text-center">
            <p className="text-stone-600">Aún no hay muestras registradas.</p>
            <Link
              to="/registrar"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
            >
              <PlusCircle className="size-4" /> Registrar vino
            </Link>
          </Card>
        </PageBody>
      </div>
    )
  }

  const meta = [sample.winery, sample.variety, sample.vintage].filter(Boolean).join(' · ')

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2 min-w-0">
            <span className="shrink-0">Análisis</span>
            <span className="min-w-0 truncate rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] tracking-[0.12em] text-white">
              {sample.category || 'Sin categoría'}
            </span>
          </span>
        }
        title={wineName(sample)}
        titleClassName="text-2xl sm:text-[2rem] line-clamp-2 min-h-[2.5em]"
        subtitle={meta || 'Bodega sin indicar'}
        subtitleClassName="truncate"
        actions={
          <Link
            to={`/ficha?muestra=${sample.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-brand shadow-lg shadow-black/15 hover:bg-brand-soft transition"
          >
            <ClipboardList className="size-4" />
            <span className="hidden sm:inline">Abrir ficha</span>
            <span className="sm:hidden">Ficha</span>
          </Link>
        }
      />

      <PageBody>
        {/* Selector de muestra */}
        <Card bodyClassName="p-3 sm:p-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => index > 0 && select(samples[index - 1].id)}
            disabled={index <= 0}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-35"
            aria-label="Muestra anterior"
          >
            <ChevronLeft className="size-5" />
          </button>
          <div className="relative min-w-0 flex-1 h-11 rounded-xl border border-stone-200 bg-stone-50 hover:bg-white focus-within:border-brand-focus focus-within:bg-white">
            <div className="pointer-events-none absolute inset-0 flex items-center gap-2 pl-3 pr-2">
              <span className="shrink-0 text-[11px] font-bold tabular-nums text-stone-400">
                {index + 1}/{samples.length}
              </span>
              <span className="min-w-0 flex-1 text-xs sm:text-[13px] font-bold leading-tight text-stone-800 line-clamp-2">
                {wineName(sample)}
              </span>
              <ChevronDown className="size-4 shrink-0 text-stone-400" />
            </div>
            <select
              value={sample.id}
              onChange={(e) => select(e.target.value)}
              className="absolute inset-0 w-full opacity-0 cursor-pointer text-base"
              aria-label="Muestra a analizar"
            >
              {samples.map((s, i) => {
                const kind = sheetKindFromCategory(s.category)
                const need = totalCriteriaForSheet(kind)
                const d = calcCompleted(getScoreForSample(s.id)?.criteria ?? {}, kind)
                const state = d === need ? '✓' : d > 0 ? `${d}/${need}` : 'sin catar'
                return (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {wineName(s)} — {state}
                  </option>
                )
              })}
            </select>
          </div>
          <button
            type="button"
            onClick={() => index < samples.length - 1 && select(samples[index + 1].id)}
            disabled={index >= samples.length - 1}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-35"
            aria-label="Muestra siguiente"
          >
            <ChevronRight className="size-5" />
          </button>
        </Card>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 min-w-0 space-y-5">
            <Card
              title="Perfil organoléptico"
              action={
                average && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={compare}
                      onChange={(e) => setCompare(e.target.checked)}
                      className="size-4 accent-brand"
                    />
                    Media de la sesión
                  </label>
                )
              }
              bodyClassName="p-2 sm:p-5"
            >
              <SensoryRadar
                categories={categories}
                scores={criteria}
                compare={compare && average ? average.ratios : undefined}
              />
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 px-3 pb-2 text-xs font-semibold text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-5 rounded-sm bg-[#8e2440]/25 ring-2 ring-[#8e2440]" />
                  Esta muestra
                </span>
                {compare && average && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-5 border-t-2 border-dashed border-stone-500" />
                    Media de {average.count} {average.count === 1 ? 'muestra' : 'muestras'}
                  </span>
                )}
                {categories.map((cat) => (
                  <span key={cat.id} className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: CATEGORY_COLOR[cat.id] }} />
                    {CATEGORY_NAME[cat.id]}
                  </span>
                ))}
              </div>
            </Card>

            <Card title="Resumen por fases" bodyClassName="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-4 mb-4 border-b border-stone-100">
                <div className="flex items-baseline gap-1.5">
                  <span className={`text-5xl font-black tabular-nums ${total > 0 ? 'text-[#b33a2e]' : 'text-stone-300'}`}>
                    {total}
                  </span>
                  <span className="text-sm font-semibold text-stone-400">/ 100</span>
                </div>
                <StatusChip
                  status={complete ? 'done' : done > 0 ? 'progress' : 'todo'}
                  done={done}
                  totalCriteria={totalCriteria}
                />
                {settings.showMedal && <MedalChip medal={medal} />}
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                {categories.map((cat) => {
                  const max = cat.criteria.reduce((s, c) => s + Math.max(...c.options), 0)
                  const got = cat.criteria.reduce((s, c) => s + (criteria[c.id] ?? 0), 0)
                  const pct = Math.round((got / max) * 100)
                  return (
                    <div key={cat.id}>
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-extrabold" style={{ color: CATEGORY_COLOR[cat.id] }}>
                          {CATEGORY_NAME[cat.id]}
                        </span>
                        <span className="tabular-nums font-bold text-stone-700">
                          {got}
                          <span className="text-stone-400 font-semibold"> / {max}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, background: CATEGORY_COLOR[cat.id] }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-5 min-w-0 space-y-5">
            <Card
              title="Puntuaciones"
              action={<span className="text-xs font-semibold text-stone-400">Se guardan al pulsar</span>}
            >
              <div className="divide-y divide-stone-100">
                {categories.map((cat) => (
                  <div key={cat.id}>
                    <p
                      className="px-4 sm:px-5 py-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-white"
                      style={{ background: CATEGORY_COLOR[cat.id] }}
                    >
                      {cat.label}
                    </p>
                    {cat.criteria.map((c) => (
                      <div key={c.id} className="px-4 sm:px-5 py-2.5 space-y-1.5">
                        <span className="block text-sm font-bold text-stone-800 leading-tight">
                          {c.label}
                        </span>
                        <div className="grid grid-cols-5 gap-1.5">
                          {c.options.map((v) => {
                            const col = optionColumnIndex(v, c.options)
                            const tone = toneForColumn(col)
                            const active = criteria[c.id] === v
                            return (
                              <button
                                key={v}
                                type="button"
                                onClick={() => void setCriterion(sample.id, c.id, v)}
                                aria-pressed={active}
                                style={{ gridColumnStart: col + 1 }}
                                className={`h-10 rounded-lg border text-sm font-bold tabular-nums transition active:scale-95 ${
                                  active ? TONE_ACTIVE[tone] : TONE_IDLE[tone]
                                }`}
                              >
                                {v}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Notas de cata" bodyClassName="p-4 sm:p-5 space-y-3">
              <div className="relative">
                <StickyNote className="pointer-events-none absolute left-3 top-3 size-4 text-amber-500" />
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={6}
                  placeholder="Aromas, sabores, descriptores, impresión general…"
                  className="w-full resize-y rounded-xl border border-amber-200 bg-[#fffbf1] pl-9 pr-3 py-2.5 text-base sm:text-sm leading-relaxed text-stone-800 outline-none focus:border-amber-400 focus:bg-white"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                {notesSaved && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
                    <Check className="size-4" /> Notas guardadas
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setDraft(score?.notes ?? '')}
                  disabled={!notesDirty}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-600 hover:bg-stone-50 disabled:opacity-40"
                >
                  Deshacer
                </button>
                <button
                  type="button"
                  onClick={() => void saveNotes()}
                  disabled={!notesDirty}
                  className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-brand-dark disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none"
                >
                  Guardar notas
                </button>
              </div>
            </Card>
          </div>
        </div>
      </PageBody>
    </div>
  )
}
