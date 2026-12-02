import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Plus, Trash2, Wine } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Card, PageBody, PageHeader } from '../components/PageHeader'
import { ScoreValue, StatusChip } from '../components/Chips'
import { useSampleRows, wineName } from '../lib/useSampleRows'
import {
  SHEET_KIND_CATEGORY,
  SHEET_KIND_LABEL,
  sheetKindFromCategory,
} from '../data/criteria'
import type { WineSheetKind } from '../types'

const BASE_CATEGORIES = ['Vinos Tranquilos', 'Espumosos', 'Generosos', 'Rosados', 'Dulces']

const VARIETIES = [
  'Tempranillo',
  'Garnacha',
  'Monastrell',
  'Mencía',
  'Bobal',
  'Graciano',
  'Cabernet Sauvignon',
  'Merlot',
  'Syrah',
  'Pinot Noir',
  'Albariño',
  'Verdejo',
  'Godello',
  'Viura / Macabeo',
  'Xarel·lo',
  'Parellada',
  'Chardonnay',
  'Sauvignon Blanc',
  'Palomino Fino',
  'Pedro Ximénez',
  'Moscatel',
]

const CURRENT_YEAR = new Date().getFullYear()
const VINTAGES = Array.from({ length: CURRENT_YEAR - 1950 + 1 }, (_, i) => String(CURRENT_YEAR - i))

export function RegistrarMuestras() {
  const { samples, addSample, deleteSample, settings } = useApp()
  const rows = useSampleRows()
  const { showCode } = settings

  const [name, setName] = useState('')
  const [winery, setWinery] = useState('')
  const [sheetKind, setSheetKind] = useState<WineSheetKind>('tranquilo')
  const [category, setCategory] = useState(SHEET_KIND_CATEGORY.tranquilo)
  const [customCategory, setCustomCategory] = useState(false)
  const [variety, setVariety] = useState('')
  const [vintage, setVintage] = useState('')
  const [code, setCode] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [added, setAdded] = useState<string | null>(null)

  function chooseSheet(kind: WineSheetKind) {
    setSheetKind(kind)
    if (!customCategory) setCategory(SHEET_KIND_CATEGORY[kind])
  }

  const categories = useMemo(() => {
    const extra = samples
      .map((s) => s.category?.trim())
      .filter((c): c is string => !!c && !BASE_CATEGORIES.includes(c))
    return [...BASE_CATEGORIES, ...new Set(extra)]
  }, [samples])

  const wineries = useMemo(
    () => [...new Set(samples.map((s) => s.winery?.trim()).filter(Boolean))] as string[],
    [samples],
  )

  function reset() {
    setName('')
    setWinery('')
    setSheetKind('tranquilo')
    setCategory(SHEET_KIND_CATEGORY.tranquilo)
    setCustomCategory(false)
    setVariety('')
    setVintage('')
    setCode('')
    setNotes('')
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const trimmedName = name.trim()
    const trimmedCode = code.trim()
    if (!trimmedName) {
      setError('Indica el nombre del vino.')
      return
    }
    if (trimmedCode && samples.some((s) => s.code === trimmedCode)) {
      setError(`Ya existe una muestra con el código ${trimmedCode}.`)
      return
    }
    const resolvedCategory =
      category.trim() || SHEET_KIND_CATEGORY[sheetKind]
    setSaving(true)
    try {
      const created = await addSample({
        code: trimmedCode || null,
        name: trimmedName,
        category: resolvedCategory,
        winery: winery.trim() || null,
        variety: variety.trim() || null,
        vintage: vintage || null,
        notes: notes.trim() || null,
      })
      setAdded(
        showCode
          ? `${trimmedName} · ${SHEET_KIND_LABEL[sheetKind]} (código ${created.code})`
          : `${trimmedName} · ${SHEET_KIND_LABEL[sheetKind]}`,
      )
      setTimeout(() => setAdded(null), 3500)
      reset()
    } finally {
      setSaving(false)
    }
  }

  const recent = [...rows].reverse()

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <PageHeader
        eyebrow="Muestras"
        title="Registrar vino"
        subtitle="Añade los vinos que se van a catar. Solo el nombre es obligatorio."
      />

      <PageBody>
        <div className="grid gap-5 sm:gap-6 lg:grid-cols-5">
          <form onSubmit={onSubmit} className="lg:col-span-3 min-w-0 space-y-5" noValidate>
            <Card title="El vino" bodyClassName="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
              <Field label="Nombre del vino" required htmlFor="name" className="sm:col-span-2">
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Vega Sicilia Único"
                  className="field text-base"
                  autoComplete="off"
                />
              </Field>
              <Field label="Bodega / Empresa" htmlFor="winery" className="sm:col-span-2">
                <input
                  id="winery"
                  value={winery}
                  onChange={(e) => setWinery(e.target.value)}
                  placeholder="Ej. Bodegas Vega Sicilia"
                  className="field text-base"
                  list="wineries"
                  autoComplete="off"
                />
                <datalist id="wineries">
                  {wineries.map((w) => (
                    <option key={w} value={w} />
                  ))}
                </datalist>
              </Field>
            </Card>

            <Card title="Clasificación" bodyClassName="p-4 sm:p-5 space-y-4">
              <Field label="Tipo de ficha" required>
                <div className="flex flex-wrap gap-2">
                  {(['tranquilo', 'espumoso'] as WineSheetKind[]).map((kind) => (
                    <Choice
                      key={kind}
                      active={sheetKind === kind}
                      onClick={() => chooseSheet(kind)}
                    >
                      {SHEET_KIND_LABEL[kind]}
                    </Choice>
                  ))}
                </div>
                <p className="mt-2 text-xs text-stone-500">
                  Define si se usa la ficha de tranquilo o la de espumoso (con efervescencia).
                </p>
              </Field>

              <Field label="Categoría">
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Choice
                      key={c}
                      active={!customCategory && category === c}
                      onClick={() => {
                        setCustomCategory(false)
                        setCategory(c)
                        setSheetKind(sheetKindFromCategory(c))
                      }}
                    >
                      {c}
                    </Choice>
                  ))}
                  <Choice
                    active={customCategory}
                    onClick={() => {
                      setCustomCategory(true)
                      setCategory('')
                    }}
                  >
                    Otra…
                  </Choice>
                </div>
                {customCategory && (
                  <input
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value)
                      setSheetKind(sheetKindFromCategory(e.target.value))
                    }}
                    placeholder="Escribe la categoría"
                    className="field text-base mt-2"
                    autoFocus
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Variedad" htmlFor="variety">
                  <input
                    id="variety"
                    value={variety}
                    onChange={(e) => setVariety(e.target.value)}
                    placeholder="Ej. Tempranillo"
                    className="field text-base"
                    list="varieties"
                    autoComplete="off"
                  />
                  <datalist id="varieties">
                    {VARIETIES.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Añada" htmlFor="vintage">
                  <div className="relative">
                    <select
                      id="vintage"
                      value={vintage}
                      onChange={(e) => setVintage(e.target.value)}
                      className="field text-base appearance-none pr-10"
                    >
                      <option value="">Sin añada</option>
                      {VINTAGES.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
                  </div>
                </Field>
              </div>
            </Card>

            <Card title="Detalles opcionales" bodyClassName="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
              {showCode && (
                <Field label="Código de muestra" htmlFor="code" hint="Opcional">
                  <input
                    id="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Automático si lo dejas vacío"
                    className="field text-base"
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </Field>
              )}
              <Field label="Notas internas" htmlFor="notes" className={showCode ? '' : 'sm:col-span-2'}>
                <input
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. DO Ribera del Duero"
                  className="field text-base"
                />
              </Field>
            </Card>

            {error && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={reset}
                className="rounded-xl border border-stone-200 bg-white px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Limpiar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-white px-6 py-3.5 text-sm font-extrabold shadow-md shadow-brand/25 hover:bg-brand-dark disabled:opacity-60"
              >
                <Plus className="size-4" />
                {saving ? 'Guardando…' : 'Añadir vino'}
              </button>
              {added && (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                  <Check className="size-4" /> {added} añadido
                </span>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 min-w-0">
            <Card
              title={`Vinos registrados (${rows.length})`}
              action={
                <Link to="/muestras" className="text-sm font-bold text-brand hover:underline">
                  Ver listado
                </Link>
              }
            >
              {recent.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-stone-500">
                  Aún no hay vinos registrados.
                </p>
              ) : (
                <ul className="divide-y divide-stone-100 max-h-[32rem] overflow-y-auto scrollbar-none">
                  {recent.map((r) => (
                    <li key={r.sample.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="hidden sm:grid size-9 shrink-0 place-items-center rounded-xl bg-[#fbe7ec] text-[#8e2440]">
                        <Wine className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-stone-900 truncate">{wineName(r.sample)}</p>
                        <p className="text-xs text-stone-500 truncate">
                          {[
                            r.sample.winery,
                            r.sample.vintage,
                            showCode && r.sample.code ? `#${r.sample.code}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Sin datos de bodega'}
                        </p>
                      </div>
                      {r.status === 'done' ? (
                        <ScoreValue total={r.total} className="text-lg" />
                      ) : (
                        <StatusChip
                          status={r.status}
                          done={r.done}
                          totalCriteria={r.totalCriteria}
                          compact
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Eliminar «${wineName(r.sample)}»? Se borrarán sus puntuaciones.`,
                            )
                          ) {
                            void deleteSample(r.sample.id)
                          }
                        }}
                        className="size-9 shrink-0 grid place-items-center rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label={`Eliminar ${wineName(r.sample)}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </PageBody>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  className = '',
  children,
}: {
  label: string
  htmlFor?: string
  required?: boolean
  hint?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-sm font-bold text-stone-700">
        {label}
        {required && <span className="text-[#b33a2e]">*</span>}
        {hint && <span className="text-xs font-medium text-stone-400">· {hint}</span>}
      </label>
      {children}
    </div>
  )
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3.5 py-2 text-sm font-semibold border transition ${
        active
          ? 'bg-brand border-brand text-white shadow-sm'
          : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
      }`}
    >
      {children}
    </button>
  )
}
