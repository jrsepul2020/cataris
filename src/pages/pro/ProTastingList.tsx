import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Pencil, Plus, RefreshCw, Trash2, Wine } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import { getOrgPin, setOrgPin } from '../../lib/orgPin'
import {
  formatTastingDate,
  gestionPath,
  proApi,
  tastingKindLabel,
  todayIsoDate,
  type ProTastingListItem,
  type TastingKind,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'
import { appVersionLine } from '../../lib/version'

const EDIT_KINDS: Array<{ id: TastingKind; label: string }> = [
  { id: 'mixed', label: 'Mixta' },
  { id: 'pro', label: 'Profesional' },
  { id: 'party', label: 'Party' },
]

export function ProTastingList() {
  const [pin, setPin] = useState(() => getOrgPin() ?? '')
  const [unlocked, setUnlocked] = useState(() => !!getOrgPin())
  const [items, setItems] = useState<ProTastingListItem[]>([])
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editKind, setEditKind] = useState<TastingKind>('mixed')
  const [editDate, setEditDate] = useState(() => todayIsoDate())
  const [editNotes, setEditNotes] = useState('')

  const load = useCallback(async (orgPin: string) => {
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await proApi.listTastings(orgPin)
      setItems(res.tastings ?? [])
      setOrgPin(orgPin)
      setUnlocked(true)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'PIN_INVALID' || msg === 'PIN_REQUIRED'
          ? 'PIN incorrecto.'
          : msg,
      )
      setUnlocked(false)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const saved = getOrgPin()
    if (saved) void load(saved)
  }, [load])

  async function onUnlock(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{4}$/.test(pin)) {
      setError('El PIN debe tener 4 dígitos.')
      return
    }
    await load(pin)
  }

  function startEdit(t: ProTastingListItem) {
    setError('')
    setEditingId(t.tasting_id)
    setEditName(t.name)
    setEditKind(t.tasting_kind ?? 'mixed')
    setEditDate(t.tasting_date?.slice(0, 10) || todayIsoDate())
    setEditNotes(t.notes ?? '')
  }

  function cancelEdit() {
    setEditingId(null)
    setEditName('')
    setEditKind('mixed')
    setEditDate(todayIsoDate())
    setEditNotes('')
  }

  async function saveEdit(tastingId: string) {
    const orgPin = getOrgPin() ?? pin
    const name = editName.trim()
    if (name.length < 3) {
      setError('El nombre debe tener al menos 3 caracteres.')
      return
    }
    if (!editDate) {
      setError('Indica la fecha de la cata.')
      return
    }
    setBusyId(tastingId)
    setError('')
    try {
      const notes = editNotes.trim()
      await proApi.updateTasting(
        { kind: 'pin', pin: orgPin, tastingId },
        {
          name,
          tastingKind: editKind,
          tastingDate: editDate,
          notes,
        },
      )
      setItems((prev) =>
        prev.map((item) =>
          item.tasting_id === tastingId
            ? {
                ...item,
                name,
                tasting_kind: editKind,
                tasting_date: editDate,
                notes,
              }
            : item,
        ),
      )
      cancelEdit()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'NAME_INVALID'
          ? 'Nombre no válido (mínimo 3 caracteres).'
          : msg === 'KIND_INVALID'
            ? 'Tipo de cata no válido.'
            : msg === 'TASTING_NOT_FOUND'
              ? 'La cata ya no existe.'
              : msg,
      )
    } finally {
      setBusyId(null)
    }
  }

  async function deleteTasting(t: ProTastingListItem) {
    const orgPin = getOrgPin() ?? pin
    const first = window.confirm(
      `¿Eliminar «${t.name}»?\n\nSe borrarán catadores, puntuaciones, notas y enlaces de acceso. Los vinos del catálogo se conservan.\n\nEsta acción no se puede deshacer.`,
    )
    if (!first) return
    const second = window.confirm(
      `Confirma de nuevo: eliminar definitivamente «${t.name}» y todos sus datos.`,
    )
    if (!second) return

    setBusyId(t.tasting_id)
    setError('')
    try {
      await proApi.deleteTasting({
        kind: 'pin',
        pin: orgPin,
        tastingId: t.tasting_id,
      })
      setItems((prev) => prev.filter((item) => item.tasting_id !== t.tasting_id))
      if (editingId === t.tasting_id) cancelEdit()
      try {
        localStorage.removeItem(`pro_admin_${t.tasting_id}`)
        sessionStorage.removeItem(`pro_admin_${t.tasting_id}`)
      } catch {
        /* ignore */
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      setError(
        msg === 'TASTING_NOT_FOUND'
          ? 'La cata ya no existe.'
          : msg === 'PIN_INVALID' || msg === 'PIN_REQUIRED'
            ? 'PIN incorrecto.'
            : msg,
      )
    } finally {
      setBusyId(null)
    }
  }

  if (!unlocked) {
    return (
      <div className="min-h-full bg-[#f4f3ef]">
        <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-14 flex items-start gap-4 sm:gap-5">
            <BrandMark
              size="lg"
              alt="CATARIS PRO"
              className="size-24 sm:size-28 shadow-xl ring-2 ring-white/30"
            />
            <div className="min-w-0 pt-0.5">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-none">
                CATARIS PRO
              </h1>
              <p className="mt-2 text-sm sm:text-lg font-semibold text-brand-accent">
                Catas privadas profesionales y party en el móvil
              </p>
              <p className="mt-3 text-sm text-brand-muted/90">
                Introduce el PIN de organización para ver y gestionar tus catas.
              </p>
            </div>
          </div>
        </header>

        <form
          onSubmit={(e) => void onUnlock(e)}
          className="max-w-md mx-auto px-4 -mt-8 pb-16"
        >
          <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-brand">
              <Lock className="size-5" />
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Acceso organizador
              </h2>
            </div>
            <label className="block space-y-1.5 max-w-[10rem]">
              <span className="label">PIN (4 dígitos)</span>
              <input
                className="field tracking-[0.35em] font-black text-center text-lg"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                required
              />
            </label>
            {error && <p className="text-sm font-semibold text-rose-700">{error}</p>}
            <button
              type="submit"
              disabled={loading || pin.length !== 4}
              className="w-full min-h-12 rounded-xl bg-[#8e2440] text-sm font-extrabold text-white disabled:opacity-40"
            >
              {loading ? 'Abriendo…' : 'Ver mis catas'}
            </button>
          </section>
        </form>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-14 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <BrandMark
              size="lg"
              alt="CATARIS PRO"
              className="size-20 sm:size-28 shadow-xl ring-2 ring-white/30"
            />
            <div className="min-w-0 pt-0.5">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-none">
                CATARIS PRO
              </h1>
              <p className="mt-1.5 text-sm sm:text-lg font-semibold text-brand-accent">
                Catas privadas · panel organizador
              </p>
              <p className="mt-2 text-sm text-brand-muted/90">
                {items.length} {items.length === 1 ? 'cata' : 'catas'} · editar o eliminar
              </p>
              <p className="mt-1 text-[11px] font-semibold text-white/70 tabular-nums">
                {appVersionLine()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load(getOrgPin() ?? pin)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <Link
              to="/pro/nueva"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-3 py-2 text-xs font-extrabold hover:brightness-110"
            >
              <Plus className="size-3.5" />
              Nueva cata
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-4">
        <DataRetentionNotice variant="admin" />

        {error && (
          <p className="rounded-2xl bg-rose-50 border border-rose-100 px-4 py-3 text-sm font-semibold text-rose-800">
            {error}
          </p>
        )}

        {loading && items.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200/70 p-10 grid place-items-center">
            <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <section className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-8 text-center">
            <BrandMark className="mx-auto size-16 opacity-90" />
            <h2 className="mt-3 text-lg font-black text-stone-900">Aún no hay catas privadas</h2>
            <p className="mt-2 text-sm text-stone-500 max-w-sm mx-auto">
              Crea la primera, envía los enlaces por WhatsApp y vuelve aquí para seguir la
              evolución y los resultados.
            </p>
            <Link
              to="/pro/nueva"
              className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-4 py-2.5 text-sm font-extrabold text-white"
            >
              <Plus className="size-4" />
              Crear cata privada
            </Link>
          </section>
        ) : (
          <ul className="space-y-3">
            {items.map((t) => {
              const maxScores = t.wine_count * t.participant_count
              const pct =
                maxScores > 0
                  ? Math.round((t.completed_scores / maxScores) * 100)
                  : 0
              const isEditing = editingId === t.tasting_id
              const busy = busyId === t.tasting_id
              return (
                <li
                  key={t.tasting_id}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#fbe7ec] text-[#8e2440]">
                      <Wine className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-3">
                      {isEditing ? (
                        <form
                          className="space-y-3"
                          onSubmit={(e) => {
                            e.preventDefault()
                            void saveEdit(t.tasting_id)
                          }}
                        >
                          <label className="block space-y-1.5">
                            <span className="label">Nombre de la cata</span>
                            <input
                              className="field"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              minLength={3}
                              maxLength={120}
                              required
                              autoFocus
                            />
                          </label>
                          <label className="block space-y-1.5 max-w-[12rem]">
                            <span className="label">Fecha de la cata</span>
                            <input
                              type="date"
                              className="field"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              required
                            />
                          </label>
                          <fieldset className="space-y-1.5">
                            <legend className="label">Tipo</legend>
                            <div className="flex flex-wrap gap-2">
                              {EDIT_KINDS.map((opt) => {
                                const active = editKind === opt.id
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setEditKind(opt.id)}
                                    className={`rounded-xl px-3 py-2 text-xs font-extrabold border transition ${
                                      active
                                        ? 'border-[#8e2440] bg-[#fbe7ec] text-[#8e2440]'
                                        : 'border-stone-200 bg-stone-50 text-stone-600'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                )
                              })}
                            </div>
                          </fieldset>
                          <label className="block space-y-1.5">
                            <span className="label">Notas / comentarios</span>
                            <textarea
                              className="field min-h-[4.5rem] resize-y"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value.slice(0, 4000))}
                              placeholder="Lugar, contexto, observaciones…"
                              maxLength={4000}
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="submit"
                              disabled={busy || editName.trim().length < 3}
                              className="min-h-10 rounded-xl bg-[#8e2440] px-4 text-sm font-extrabold text-white disabled:opacity-40"
                            >
                              {busy ? 'Guardando…' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              disabled={busy}
                              className="min-h-10 rounded-xl border border-stone-200 px-4 text-sm font-bold text-stone-600 disabled:opacity-40"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-black text-stone-900 break-words min-w-0">
                              {t.name}
                            </h2>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                                t.status === 'open'
                                  ? 'bg-brand-soft text-brand'
                                  : 'bg-stone-100 text-stone-500'
                              }`}
                            >
                              {t.status === 'open' ? 'Abierta' : 'Cerrada'}
                            </span>
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-stone-600">
                              {tastingKindLabel(t.tasting_kind)}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500">
                            {t.tasting_date
                              ? formatTastingDate(t.tasting_date)
                              : new Date(t.created_at).toLocaleDateString('es-ES')}
                            {t.closed_at &&
                              ` · cerrada ${new Date(t.closed_at).toLocaleDateString('es-ES')}`}
                          </p>
                          {t.notes?.trim() ? (
                            <p className="text-sm text-stone-600 whitespace-pre-wrap line-clamp-3">
                              {t.notes.trim()}
                            </p>
                          ) : null}
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-stone-600">
                            <span>{t.wine_count} vinos</span>
                            <span>{t.participant_count} catadores</span>
                            <span>
                              {t.completed_scores}/{maxScores || 0} fichas · {pct}%
                            </span>
                            {(t.pro_count > 0 || t.amateur_count > 0) && (
                              <span className="text-stone-400">
                                {t.pro_count} pro · {t.amateur_count} amateur
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <Link
                              to={gestionPath(t.tasting_id)}
                              className="inline-flex min-h-10 items-center rounded-xl bg-[#8e2440] px-3.5 text-xs font-extrabold text-white"
                            >
                              Abrir
                            </Link>
                            <button
                              type="button"
                              onClick={() => startEdit(t)}
                              disabled={busy}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-bold text-stone-700 disabled:opacity-40"
                            >
                              <Pencil className="size-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteTasting(t)}
                              disabled={busy}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-800 disabled:opacity-40"
                            >
                              <Trash2 className="size-3.5" />
                              {busy ? 'Eliminando…' : 'Eliminar'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <p className="text-center text-xs text-stone-400 pt-2">
          Eliminar borra catadores, puntuaciones y enlaces. Los vinos del catálogo se conservan.
        </p>
        <p className="text-center text-[11px] text-stone-400 tabular-nums">
          {appVersionLine()}
        </p>
      </main>
    </div>
  )
}
