import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function RegistrarMuestras() {
  const { samples, addSample, deleteSample, getScoreForSample } = useApp()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [winery, setWinery] = useState('')
  const [variety, setVariety] = useState('')
  const [vintage, setVintage] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const trimmed = code.trim()
    if (!trimmed) {
      setError('El código de muestra es obligatorio.')
      return
    }
    if (samples.some((s) => s.code === trimmed)) {
      setError('Ya existe una muestra con ese código.')
      return
    }
    setSaving(true)
    try {
      await addSample({
        code: trimmed,
        name: name.trim() || `Muestra ${trimmed}`,
        category: category.trim() || null,
        winery: winery.trim() || null,
        variety: variety.trim() || null,
        vintage: vintage.trim() || null,
        notes: notes.trim() || null,
      })
      setCode('')
      setName('')
      setCategory('')
      setWinery('')
      setVariety('')
      setVintage('')
      setNotes('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-[#1a432e] text-white px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center gap-2 max-w-3xl mx-auto">
          <Link
            to="/"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-emerald-200/70">
              CATARIS
            </p>
            <h1 className="text-xl font-extrabold">Registrar muestras</h1>
          </div>
        </div>
      </header>

      <div className="px-4 sm:px-6 -mt-4 pb-8 max-w-3xl mx-auto w-full space-y-5">
        <form
          onSubmit={onSubmit}
          className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 sm:p-6 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Código / nº muestra *" htmlFor="code">
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. 9653"
                className="field"
                inputMode="numeric"
              />
            </Field>
            <Field label="Nombre del vino" htmlFor="name">
              <input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Tinto reserva"
                className="field"
              />
            </Field>
            <Field label="Categoría" htmlFor="category">
              <input
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ej. Vinos Tranquilos"
                className="field"
                list="wine-categories"
              />
              <datalist id="wine-categories">
                <option value="Vinos Tranquilos" />
                <option value="Espumosos" />
                <option value="Generosos" />
                <option value="Dulces" />
                <option value="Rosados" />
              </datalist>
            </Field>
            <Field label="Bodega / Empresa" htmlFor="winery">
              <input
                id="winery"
                value={winery}
                onChange={(e) => setWinery(e.target.value)}
                placeholder="Ej. Bodegas del Condado"
                className="field"
              />
            </Field>
            <Field label="Variedad" htmlFor="variety">
              <input
                id="variety"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                placeholder="Tempranillo…"
                className="field"
              />
            </Field>
            <Field label="Añada" htmlFor="vintage">
              <input
                id="vintage"
                value={vintage}
                onChange={(e) => setVintage(e.target.value)}
                placeholder="2024"
                className="field"
                inputMode="numeric"
              />
            </Field>
          </div>
          <Field label="Notas internas" htmlFor="notes">
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="field resize-none"
              placeholder="Observaciones opcionales del registro"
            />
          </Field>

          {error && (
            <p className="text-sm text-rose-600 font-medium">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1a432e] text-white px-5 py-3 text-sm font-bold hover:brightness-110 disabled:opacity-60"
          >
            <Plus className="size-4" />
            Añadir muestra
          </button>
        </form>

        <section>
          <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider mb-3">
            Listado ({samples.length})
          </h2>
          <ul className="space-y-2">
            {samples.map((s) => {
              const scored = getScoreForSample(s.id)
              return (
                <li
                  key={s.id}
                  className="rounded-2xl bg-white border border-stone-200/70 px-4 py-3 flex items-center gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-stone-900">
                      Muestra {s.code}
                      {s.name ? (
                        <span className="font-semibold text-stone-600">
                          {' '}
                          · {s.name}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-stone-500 truncate">
                      {[s.winery, s.category, s.variety, s.vintage]
                        .filter(Boolean)
                        .join(' · ') || 'Sin categoría'}
                      {scored?.completed
                        ? ` · ${scored.total} pts`
                        : scored
                          ? ' · En curso'
                          : ' · Pendiente'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `¿Eliminar la muestra ${s.code}? Se borrarán sus puntuaciones.`,
                        )
                      ) {
                        void deleteSample(s.id)
                      }
                    }}
                    className="size-9 grid place-items-center rounded-xl text-rose-500 hover:bg-rose-50"
                    aria-label={`Eliminar ${s.code}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              )
            })}
            {samples.length === 0 && (
              <li className="text-sm text-stone-400 text-center py-8">
                Aún no hay muestras registradas.
              </li>
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1.5" htmlFor={htmlFor}>
      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
        {label}
      </span>
      {children}
    </label>
  )
}
