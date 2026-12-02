import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { useApp } from '../../context/AppContext'
import { getOrgPin, setOrgPin } from '../../lib/orgPin'
import {
  gestionPath,
  joinLink,
  participantLink,
  proApi,
  PRO_MAX_WINES,
  todayIsoDate,
  type TastingKind,
} from '../../lib/proTasting'
import { wineName } from '../../lib/useSampleRows'
import { isSupabaseConfigured } from '../../lib/supabase'
import { appVersionLine } from '../../lib/version'
import {
  SHEET_KIND_CATEGORY,
  SHEET_KIND_LABEL,
  sheetKindFromCategory,
} from '../../data/criteria'
import type { WineSheetKind } from '../../types'

const MAX_TASTERS = 50
const MAX_WINES = PRO_MAX_WINES

const KINDS: Array<{ id: TastingKind; title: string; desc: string }> = [
  {
    id: 'mixed',
    title: 'Mixta',
    desc: 'Cada persona elige si cata como profesional (OIV) o aficionado (Party).',
  },
  {
    id: 'pro',
    title: 'Profesional',
    desc: 'Solo ficha OIV. Ideal para concursos y catadores formados.',
  },
  {
    id: 'party',
    title: 'Party',
    desc: 'Solo cata guiada 1–5. Ideal para aficionados y eventos divertidos.',
  },
]

export function ProAdminCreate() {
  const { samples, addSample } = useApp()
  const navigate = useNavigate()
  const [name, setName] = useState('Concurso Privado CATARIS')
  const [tastingDate, setTastingDate] = useState(() => todayIsoDate())
  const [notes, setNotes] = useState('')
  const [pin, setPin] = useState(() => getOrgPin() ?? '')
  const [kind, setKind] = useState<TastingKind>('pro')
  const [openJoin, setOpenJoin] = useState(true)
  const [selected, setSelected] = useState<string[]>([])
  const [names, setNames] = useState<string[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showAddWine, setShowAddWine] = useState(false)
  const [wineNameInput, setWineNameInput] = useState('')
  const [wineWinery, setWineWinery] = useState('')
  const [wineVintage, setWineVintage] = useState('')
  const [wineVariety, setWineVariety] = useState('')
  const [wineSheetKind, setWineSheetKind] = useState<WineSheetKind>('tranquilo')
  const [addingWine, setAddingWine] = useState(false)
  const [wineMsg, setWineMsg] = useState('')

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

  async function addWineInline() {
    setWineMsg('')
    setError('')
    const trimmed = wineNameInput.trim()
    if (!trimmed) {
      setWineMsg('Indica el nombre del vino.')
      return
    }
    if (selected.length >= MAX_WINES) {
      setWineMsg(`Máximo ${MAX_WINES} vinos por cata.`)
      return
    }
    setAddingWine(true)
    try {
      const created = await addSample({
        code: null,
        name: trimmed,
        winery: wineWinery.trim() || null,
        vintage: wineVintage.trim() || null,
        variety: wineVariety.trim() || null,
        category: SHEET_KIND_CATEGORY[wineSheetKind],
        notes: null,
      })
      setSelected((prev) =>
        prev.includes(created.id) || prev.length >= MAX_WINES
          ? prev
          : [...prev, created.id],
      )
      setWineNameInput('')
      setWineWinery('')
      setWineVintage('')
      setWineVariety('')
      setWineSheetKind('tranquilo')
      setShowAddWine(false)
      setWineMsg(`Añadido y seleccionado: ${trimmed}`)
      setTimeout(() => setWineMsg(''), 2500)
    } catch (err) {
      setWineMsg(err instanceof Error ? err.message : 'No se pudo añadir el vino.')
    } finally {
      setAddingWine(false)
    }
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
      setError('Añade o selecciona al menos un vino.')
      return
    }
    if (!openJoin) {
      if (names.length < 1 || names.some((n) => !n.trim())) {
        setError('Indica el nombre de cada catador o activa el enlace compartido.')
        return
      }
    }
    setSaving(true)
    try {
      const created = await proApi.createTasting({
        pin,
        name: name.trim(),
        sampleIds: selected,
        participantNames: openJoin
          ? names.map((n) => n.trim()).filter(Boolean)
          : names.map((n) => n.trim()),
        tastingKind: kind,
        openJoin,
        tastingDate: tastingDate || todayIsoDate(),
        notes: notes.trim() || null,
      })
      setOrgPin(pin)
      const session = JSON.stringify({
        admin_token: created.admin_token,
        join_token: created.join_token,
        participants: created.participants,
      })
      try {
        sessionStorage.setItem(`pro_admin_${created.tasting_id}`, session)
      } catch {
        /* ignore */
      }
      try {
        localStorage.setItem(`pro_admin_${created.tasting_id}`, session)
      } catch {
        /* ignore */
      }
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
          <BrandMark
            size="lg"
            alt="CATARIS PRO"
            className="size-16 sm:size-20 shadow-xl ring-2 ring-white/30"
          />
          <div className="min-w-0 pt-0.5">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-none">
              CATARIS PRO
            </h1>
            <p className="mt-1.5 text-sm font-semibold text-brand-accent">
              Nueva cata privada
            </p>
            <p className="mt-1 text-sm text-brand-muted/90">
              Mixta, profesional o Party · enlace de grupo o individuales
            </p>
            <p className="mt-1 text-[11px] font-semibold text-white/70 tabular-nums">
              {appVersionLine()}
            </p>
          </div>
        </div>
      </header>

      <form
        onSubmit={onSubmit}
        className="max-w-3xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-5"
      >
        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Datos de la cata
          </h2>
          <label className="block space-y-1.5">
            <span className="label">Nombre</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="label">Fecha de la cata</span>
              <input
                type="date"
                className="field"
                value={tastingDate}
                onChange={(e) => setTastingDate(e.target.value)}
                required
              />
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
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="label">Notas / comentarios</span>
            <textarea
              className="field min-h-[5.5rem] resize-y"
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 4000))}
              placeholder="Lugar, contexto, objetivos, observaciones…"
              maxLength={4000}
            />
          </label>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Tipo de cata
          </h2>
          <div className="space-y-2">
            {KINDS.map((opt) => {
              const active = kind === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKind(opt.id)}
                  className={`w-full text-left rounded-2xl border-2 p-4 transition ${
                    active
                      ? 'border-brand bg-brand-soft ring-2 ring-brand/20'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <p className="font-black text-stone-900">{opt.title}</p>
                  <p className="mt-1 text-sm text-stone-500">{opt.desc}</p>
                </button>
              )
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Cómo invitar
          </h2>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setOpenJoin(true)}
              className={`w-full text-left rounded-2xl border-2 p-4 transition ${
                openJoin
                  ? 'border-brand bg-brand-soft ring-2 ring-brand/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <p className="font-black text-stone-900">Enlace compartido (recomendado)</p>
              <p className="mt-1 text-sm text-stone-500">
                Un solo enlace para WhatsApp. Cada móvil escribe su nombre al entrar.
                Ideal para 20 profesionales sin crear 20 enlaces.
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenJoin(false)
                setNames((prev) =>
                  prev.length > 0 ? prev : ['Catador 1', 'Catador 2', 'Catador 3'],
                )
              }}
              className={`w-full text-left rounded-2xl border-2 p-4 transition ${
                !openJoin
                  ? 'border-brand bg-brand-soft ring-2 ring-brand/20'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <p className="font-black text-stone-900">Enlaces individuales</p>
              <p className="mt-1 text-sm text-stone-500">
                Defines los nombres ahora y generas un enlace por catador.
              </p>
            </button>
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Vinos ({selected.length}/{MAX_WINES})
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Añade vinos nuevos o elige del catálogo.
              </p>
            </div>
            <button
              type="button"
              disabled={selected.length >= MAX_WINES}
              onClick={() => {
                setShowAddWine((v) => !v)
                setWineMsg('')
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
              {showAddWine ? 'Cerrar' : 'Añadir vino'}
            </button>
          </div>

          {showAddWine && (
            <div className="rounded-xl border border-brand/20 bg-brand-soft/40 p-4 space-y-3">
              <p className="text-xs font-bold text-brand">Nuevo vino para esta cata</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="label">Tipo de ficha *</span>
                  <div className="flex flex-wrap gap-2">
                    {(['tranquilo', 'espumoso'] as WineSheetKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setWineSheetKind(kind)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border transition ${
                          wineSheetKind === kind
                            ? 'border-brand bg-brand text-white'
                            : 'border-stone-200 bg-white text-stone-700'
                        }`}
                      >
                        {SHEET_KIND_LABEL[kind]}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="label">Nombre *</span>
                  <input
                    className="field"
                    value={wineNameInput}
                    onChange={(e) => setWineNameInput(e.target.value)}
                    placeholder="Ej. Revolosa Sauvignon Blanc"
                    autoComplete="off"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="label">Bodega</span>
                  <input
                    className="field"
                    value={wineWinery}
                    onChange={(e) => setWineWinery(e.target.value)}
                    placeholder="Ej. Revolosa"
                    autoComplete="off"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="label">Añada</span>
                  <input
                    className="field"
                    value={wineVintage}
                    onChange={(e) => setWineVintage(e.target.value)}
                    placeholder="Ej. 2023"
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </label>
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="label">Variedad</span>
                  <input
                    className="field"
                    value={wineVariety}
                    onChange={(e) => setWineVariety(e.target.value)}
                    placeholder="Ej. Garnacha blanca"
                    autoComplete="off"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={addingWine || !wineNameInput.trim()}
                onClick={() => void addWineInline()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
              >
                <Plus className="size-3.5" />
                {addingWine ? 'Guardando…' : 'Guardar y seleccionar'}
              </button>
            </div>
          )}

          {wineMsg && (
            <p className="text-xs font-semibold text-brand">{wineMsg}</p>
          )}

          {sorted.length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-200 px-4 py-6 text-center text-sm text-stone-500">
              Aún no hay vinos. Pulsa «Añadir vino» para crear el primero.
            </p>
          ) : (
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
                          on
                            ? 'bg-brand border-brand text-white'
                            : 'border-stone-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-stone-900 truncate">
                          {wineName(s)}
                          <span className="ml-1 text-[10px] font-bold text-stone-400">
                            · {SHEET_KIND_LABEL[sheetKindFromCategory(s.category)]}
                          </span>
                        </span>
                        <span className="block text-xs text-stone-500 truncate">
                          {[s.winery, s.vintage, s.variety, s.code ? `#${s.code}` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-stone-200/70 p-5 sm:p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                {openJoin ? 'Nombres previos (opcional)' : `Catadores (${names.length})`}
              </h2>
              {openJoin && (
                <p className="mt-1 text-xs text-stone-500">
                  Puedes dejarlo vacío: se apuntarán con el enlace de grupo.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={names.length >= MAX_TASTERS}
              onClick={() => setNames((prev) => [...prev, `Catador ${prev.length + 1}`])}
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
                  required={!openJoin}
                />
                <button
                  type="button"
                  disabled={!openJoin && names.length <= 1}
                  onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
                  className="size-11 shrink-0 grid place-items-center rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                  aria-label={`Quitar catador ${i + 1}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {openJoin && names.length === 0 && (
              <p className="text-sm text-stone-400">Sin nombres previos · solo enlace de grupo.</p>
            )}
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
          className="w-full sm:w-auto rounded-xl bg-brand px-6 py-3.5 text-sm font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-60"
        >
          {saving ? 'Creando…' : 'Crear cata'}
        </button>

        <p className="text-[11px] text-stone-400 leading-relaxed">
          {openJoin
            ? `Tras crear, copia el enlace de grupo (p. ej. ${joinLink('K7mQ2nXp9Ra')}).`
            : `Los enlaces individuales serán cortos, p. ej. ${participantLink('K7mQ2nXp9Ra')}.`}
        </p>
      </form>
    </div>
  )
}
