import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { useApp } from '../../context/AppContext'
import { getOrgPin, setOrgPin } from '../../lib/orgPin'
import { gestionPath, participantLink, proApi } from '../../lib/proTasting'
import { wineName } from '../../lib/useSampleRows'
import { isSupabaseConfigured } from '../../lib/supabase'

const MAX_TASTERS = 50
const MAX_WINES = 30

export function ProAdminCreate() {
  const { samples } = useApp()
  const navigate = useNavigate()
  const [name, setName] = useState('Concurso Privado CATARIS')
  const [pin, setPin] = useState(() => getOrgPin() ?? '')
  const [selected, setSelected] = useState<string[]>([])
  const [names, setNames] = useState(['Catador 1', 'Catador 2', 'Catador 3'])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const sorted = useMemo(
    () => [...samples].sort((a, b) => a.sort_order - b.sort_order),
    [samples],
  )

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_WINES) return prev
      return [...prev, id]
    })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      return
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('El PIN debe tener 4 dígitos.')
      return
    }
    if (selected.length < 1) {
      setError('Selecciona al menos un vino ya registrado.')
      return
    }
    if (names.length < 1 || names.some((n) => !n.trim())) {
      setError('Indica el nombre de cada catador.')
      return
    }
    setSaving(true)
    try {
      const created = await proApi.createTasting({
        pin,
        name: name.trim(),
        sampleIds: selected,
        participantNames: names.map((n) => n.trim()),
      })
      setOrgPin(pin)
      sessionStorage.setItem(
        `pro_admin_${created.tasting_id}`,
        JSON.stringify({
          admin_token: created.admin_token,
          participants: created.participants,
        }),
      )
      navigate(gestionPath(created.tasting_id), { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error'
      setError(
        msg === 'PIN_INVALID' || msg === 'PIN_REQUIRED'
          ? 'PIN incorrecto.'
          : msg,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-14 flex items-start gap-3">
          <Link
            to="/pro"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver al listado"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <BrandMark className="size-12 shadow-md ring-2 ring-white/20" />
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              CATARIS PRO
            </p>
            <h1 className="mt-1 text-2xl font-black">Nueva cata privada</h1>
            <p className="mt-1 text-sm text-brand-muted/90">
              Catadores y vinos a tu medida · enlaces cortos por WhatsApp
            </p>
          </div>
        </div>
      </header>

      <form
        onSubmit={onSubmit}
        className="max-w-3xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-5"
      >
        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-brand">
            <BrandMark className="size-7" size="sm" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider">Datos de la cata</h2>
          </div>
          <label className="block space-y-1.5">
            <span className="label">Nombre</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="block space-y-1.5 max-w-[10rem]">
            <span className="label">PIN (4 dígitos)</span>
            <input
              className="field text-center text-xl font-black tracking-[0.35em] tabular-nums"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              required
              autoComplete="off"
            />
            <span className="text-[11px] text-stone-400">Por defecto: 2468</span>
          </label>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Vinos ({selected.length}/{MAX_WINES})
          </h2>
          <p className="text-xs text-stone-500">
            Elige las muestras ya registradas. No se duplican.
          </p>
          <ul className="divide-y divide-stone-100 max-h-80 overflow-y-auto rounded-xl border border-stone-100">
            {sorted.map((s) => {
              const on = selected.includes(s.id)
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 ${
                      on ? 'bg-brand-soft' : ''
                    }`}
                  >
                    <span
                      className={`grid size-5 place-items-center rounded border text-[10px] font-black ${
                        on ? 'bg-brand border-brand text-white' : 'border-stone-300 text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-stone-900 truncate">{wineName(s)}</span>
                      <span className="block text-xs text-stone-500 truncate">
                        {[s.winery, s.vintage, s.code ? `#${s.code}` : null].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Catadores ({names.length})
            </h2>
            <button
              type="button"
              disabled={names.length >= MAX_TASTERS}
              onClick={() =>
                setNames((prev) => [...prev, `Catador ${prev.length + 1}`])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
              Añadir
            </button>
          </div>
          <div className="space-y-2">
            {names.map((n, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className="field flex-1"
                  value={n}
                  onChange={(e) =>
                    setNames((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  placeholder={`Catador ${i + 1}`}
                  required
                />
                <button
                  type="button"
                  disabled={names.length <= 1}
                  onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
                  className="size-11 shrink-0 grid place-items-center rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                  aria-label={`Quitar catador ${i + 1}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-sm font-semibold">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto rounded-xl bg-[#8e2440] px-6 py-3.5 text-sm font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-60"
        >
          {saving ? 'Creando…' : 'Crear cata y generar enlaces'}
        </button>

        <p className="text-[11px] text-stone-400 leading-relaxed">
          Los enlaces serán cortos, p. ej. {participantLink('K7mQ2nXp9Ra')}
        </p>
      </form>
    </div>
  )
}
