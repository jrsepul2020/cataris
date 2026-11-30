import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Shield } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { adminLink, participantLink, proApi } from '../../lib/proTasting'
import { wineName } from '../../lib/useSampleRows'
import { isSupabaseConfigured } from '../../lib/supabase'

const DEFAULT_NAMES = ['Catador 1', 'Catador 2', 'Catador 3']

export function ProAdminCreate() {
  const { samples } = useApp()
  const navigate = useNavigate()
  const [name, setName] = useState('Concurso Privado CATARIS')
  const [bootstrap, setBootstrap] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [names, setNames] = useState(DEFAULT_NAMES)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const sorted = useMemo(
    () => [...samples].sort((a, b) => a.sort_order - b.sort_order),
    [samples],
  )

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 3) return prev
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
    if (selected.length !== 3) {
      setError('Selecciona exactamente 3 vinos ya registrados.')
      return
    }
    if (names.some((n) => !n.trim())) {
      setError('Los tres nombres de catador son obligatorios.')
      return
    }
    setSaving(true)
    try {
      const created = await proApi.createTasting({
        bootstrapSecret: bootstrap,
        name: name.trim(),
        sampleIds: selected,
        participantNames: names.map((n) => n.trim()),
      })
      // Guardar tokens emitidos una sola vez (el hash ya está en servidor)
      sessionStorage.setItem(
        `pro_admin_${created.tasting_id}`,
        JSON.stringify({
          admin_token: created.admin_token,
          participants: created.participants,
        }),
      )
      navigate(`/pro/admin/${created.admin_token}`, { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error'
      setError(
        msg === 'BOOTSTRAP_INVALID' || msg === 'BOOTSTRAP_REQUIRED'
          ? 'Secreto de arranque incorrecto.'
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
            to="/"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              CATARIS PRO
            </p>
            <h1 className="mt-1 text-2xl font-black">Nueva cata privada</h1>
            <p className="mt-1 text-sm text-brand-muted/90">
              3 catadores · 3 vinos existentes · enlaces por WhatsApp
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
            <Shield className="size-5" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider">Datos de la cata</h2>
          </div>
          <label className="block space-y-1.5">
            <span className="label">Nombre</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Secreto de arranque</span>
            <input
              className="field"
              type="password"
              value={bootstrap}
              onChange={(e) => setBootstrap(e.target.value)}
              placeholder="Definido en la migración SQL"
              required
              autoComplete="off"
            />
            <span className="text-[11px] text-stone-400">
              Por defecto en la migración: cataris-pro-bootstrap-2026
            </span>
          </label>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Vinos ({selected.length}/3)
          </h2>
          <p className="text-xs text-stone-500">
            Elige tres muestras ya registradas. No se duplican.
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
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Catadores
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {names.map((n, i) => (
              <label key={i} className="block space-y-1.5">
                <span className="label">Catador {i + 1}</span>
                <input
                  className="field"
                  value={n}
                  onChange={(e) =>
                    setNames((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  required
                />
              </label>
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
          Tras crear, se mostrará el enlace de administración y los tres enlaces de catador.
          Guárdalos: los tokens solo se muestran en claro en ese momento.
          Ejemplo de enlace: {participantLink('…')} · Admin: {adminLink('…')}
        </p>
      </form>
    </div>
  )
}
