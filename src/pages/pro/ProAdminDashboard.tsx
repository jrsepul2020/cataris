import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Link2,
  Lock,
  Plus,
  RefreshCw,
} from 'lucide-react'
import {
  adminLink,
  participantLink,
  proApi,
  wineLabel,
  type ProAdminView,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'

type IssuedLinks = Record<string, string>

export function ProAdminDashboard() {
  const { adminToken = '' } = useParams()
  const [view, setView] = useState<ProAdminView | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [links, setLinks] = useState<IssuedLinks>({})
  const [copied, setCopied] = useState('')
  const [busy, setBusy] = useState('')
  const [newName, setNewName] = useState('')

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no configurado')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await proApi.adminOpen(adminToken)
      setView(data)
      // Recuperar tokens emitidos en esta sesión de navegador (si se acaba de crear)
      try {
        const raw = sessionStorage.getItem(`pro_admin_${data.tasting_id}`)
        if (raw) {
          const parsed = JSON.parse(raw) as {
            participants?: Array<{ id: string; access_token: string }>
          }
          const map: IssuedLinks = {}
          for (const p of parsed.participants ?? []) map[p.id] = p.access_token
          setLinks((prev) => ({ ...map, ...prev }))
        }
      } catch {
        /* ignore */
      }
    } catch (e) {
      setView(null)
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [adminToken])

  useEffect(() => {
    void load()
  }, [load])

  const matrix = useMemo(() => {
    if (!view) return []
    return view.wines.map((w) => {
      const cells = view.participants.map((p) => {
        const sc = view.scores.find(
          (s) => s.participant_id === p.id && s.sample_id === w.sample_id,
        )
        return sc?.completed ? sc.total : null
      })
      const nums = cells.filter((n): n is number => n != null)
      const avg =
        nums.length > 0
          ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
          : null
      return { wine: w, cells, avg }
    })
  }, [view])

  const ranking = useMemo(() => {
    return [...matrix]
      .filter((r) => r.avg != null)
      .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
  }, [matrix])

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(''), 1800)
  }

  async function issue(participantId: string) {
    setBusy(participantId)
    try {
      const res = await proApi.issueLink(adminToken, participantId)
      setLinks((prev) => ({ ...prev, [participantId]: res.access_token }))
      // actualizar sessionStorage
      if (view) {
        const raw = sessionStorage.getItem(`pro_admin_${view.tasting_id}`)
        const parsed = raw ? JSON.parse(raw) : { admin_token: adminToken, participants: [] }
        const parts = Array.isArray(parsed.participants) ? parsed.participants : []
        const next = [
          ...parts.filter((p: { id: string }) => p.id !== participantId),
          { id: participantId, access_token: res.access_token, display_name: res.display_name },
        ]
        sessionStorage.setItem(
          `pro_admin_${view.tasting_id}`,
          JSON.stringify({ ...parsed, admin_token: adminToken, participants: next }),
        )
      }
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function revoke(participantId: string, name: string) {
    if (!window.confirm(`¿Revocar el enlace de «${name}»? Ya no podrá puntuar con el enlace actual.`))
      return
    setBusy(participantId)
    try {
      await proApi.revokeParticipant(adminToken, participantId)
      setLinks((prev) => {
        const next = { ...prev }
        delete next[participantId]
        return next
      })
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function addTaster() {
    const name = newName.trim()
    if (!name) return
    setBusy('add')
    try {
      const res = await proApi.addParticipant(adminToken, name)
      setLinks((prev) => ({ ...prev, [res.participant_id]: res.access_token }))
      if (view) {
        const raw = sessionStorage.getItem(`pro_admin_${view.tasting_id}`)
        const parsed = raw ? JSON.parse(raw) : { admin_token: adminToken, participants: [] }
        const parts = Array.isArray(parsed.participants) ? parsed.participants : []
        sessionStorage.setItem(
          `pro_admin_${view.tasting_id}`,
          JSON.stringify({
            ...parsed,
            admin_token: adminToken,
            participants: [
              ...parts,
              { id: res.participant_id, access_token: res.access_token, display_name: res.display_name },
            ],
          }),
        )
      }
      setNewName('')
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function closeTasting() {
    if (
      !window.confirm(
        '¿Cerrar la cata? Los catadores no podrán modificar puntuaciones. Esta acción se valida en el servidor.',
      )
    )
      return
    setBusy('close')
    try {
      await proApi.closeTasting(adminToken)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  function summaryText() {
    if (!view) return ''
    const lines = [
      `CATARIS PRO — ${view.name}`,
      `Estado: ${view.status === 'closed' ? 'Cerrada' : 'Abierta'}`,
      '',
      'Clasificación (media):',
      ...ranking.map(
        (r, i) => `${i + 1}. ${wineLabel(r.wine)} — ${r.avg?.toLocaleString('es-ES')} pts`,
      ),
      '',
      'Detalle por catador:',
      ...view.wines.flatMap((w) => {
        const row = matrix.find((m) => m.wine.sample_id === w.sample_id)!
        return [
          wineLabel(w),
          ...view.participants.map((p, i) => {
            const t = row.cells[i]
            return `  ${p.display_name}: ${t == null ? '—' : t}`
          }),
        ]
      }),
    ]
    return lines.join('\n')
  }

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !view) {
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="max-w-md text-center rounded-3xl bg-white border p-8">
          <p className="font-black text-lg">Acceso de administración no válido</p>
          <p className="mt-2 text-sm text-stone-500">
            {error === 'ADMIN_TOKEN_INVALID' ? 'Token incorrecto.' : error}
          </p>
          <Link to="/pro" className="mt-4 inline-flex text-sm font-bold text-brand">
            Crear una cata
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-14">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <Link to="/pro" className="size-10 grid place-items-center rounded-xl hover:bg-white/10 shrink-0">
                <ArrowLeft className="size-5" />
              </Link>
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
                  CATARIS PRO · Administración
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-black truncate">{view.name}</h1>
                <p className="mt-1 text-sm text-brand-muted">
                  {view.status === 'open' ? 'Cata abierta' : 'Cata cerrada'}
                  {view.closed_at &&
                    ` · ${new Date(view.closed_at).toLocaleString('es-ES')}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy(adminLink(adminToken), 'admin')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
              >
                {copied === 'admin' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                Copiar enlace admin
              </button>
              {view.status === 'open' && (
                <button
                  type="button"
                  onClick={() => void closeTasting()}
                  disabled={busy === 'close'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-3 py-2 text-xs font-extrabold hover:brightness-110"
                >
                  <Lock className="size-3.5" />
                  Cerrar cata
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-5">
        {/* Catadores */}
        <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Catadores y enlaces
            </h2>
            {view.status === 'open' && (
              <div className="flex gap-2">
                <input
                  className="field flex-1"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre del nuevo catador"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void addTaster()
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!!busy || !newName.trim()}
                  onClick={() => void addTaster()}
                  className="inline-flex items-center gap-1 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Plus className="size-3.5" />
                  Añadir
                </button>
              </div>
            )}
          </div>
          <ul className="divide-y divide-stone-100">
            {view.participants.map((p) => {
              const token = links[p.id]
              const url = token ? participantLink(token) : null
              const scored = view.scores.filter(
                (s) => s.participant_id === p.id && s.completed,
              ).length
              return (
                <li key={p.id} className="px-5 py-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-stone-900">{p.display_name}</p>
                      <p className="text-xs text-stone-500">
                        {scored}/{view.wines.length} vinos completados
                        {p.revoked && (
                          <span className="ml-2 text-rose-600 font-semibold">· Revocado</span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => void issue(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
                      >
                        <RefreshCw className="size-3.5" />
                        {token ? 'Regenerar enlace' : 'Generar enlace'}
                      </button>
                      {!p.revoked && (
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={() => void revoke(p.id, p.display_name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          <Ban className="size-3.5" />
                          Revocar
                        </button>
                      )}
                    </div>
                  </div>
                  {url && (
                    <div className="flex gap-2 items-center">
                      <code className="flex-1 min-w-0 truncate rounded-lg bg-stone-50 border border-stone-100 px-3 py-2 text-[11px] text-stone-600">
                        {url}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copy(url, p.id)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white"
                      >
                        {copied === p.id ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
                        Copiar
                      </button>
                    </div>
                  )}
                  {!url && (
                    <p className="text-xs text-stone-400">
                      Genera el enlace para enviarlo por WhatsApp. Solo se muestra en claro una vez
                      (o al regenerarlo).
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        {/* Comparativa */}
        <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Comparativa
            </h2>
            <button
              type="button"
              onClick={() => void copy(summaryText(), 'summary')}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              {copied === 'summary' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              Copiar resumen
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="bg-brand text-white/90 text-left text-[11px] font-extrabold uppercase tracking-wider">
                  <th className="px-4 py-3">Vino</th>
                  {view.participants.map((p) => (
                    <th key={p.id} className="px-3 py-3">
                      {p.display_name}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Media</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {matrix.map((row) => (
                  <tr key={row.wine.sample_id} className="hover:bg-stone-50/80">
                    <td className="px-4 py-3">
                      <p className="font-bold text-stone-900">{wineLabel(row.wine)}</p>
                      <p className="text-xs text-stone-500">{row.wine.winery || '—'}</p>
                    </td>
                    {row.cells.map((t, i) => (
                      <td key={i} className="px-3 py-3 font-black tabular-nums text-[#b33a2e]">
                        {t == null ? <span className="text-stone-300 font-semibold">—</span> : t}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right font-black tabular-nums text-stone-800">
                      {row.avg == null ? '—' : row.avg.toLocaleString('es-ES')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Notas individuales */}
        <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Puntuaciones y notas
            </h2>
          </div>
          {view.scores.filter((s) => s.completed).length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-stone-500">
              Aún no hay puntuaciones completadas.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {view.scores
                .filter((s) => s.completed)
                .map((s) => {
                  const p = view.participants.find((x) => x.id === s.participant_id)
                  const w = view.wines.find((x) => x.sample_id === s.sample_id)
                  return (
                    <li key={`${s.participant_id}-${s.sample_id}`} className="px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-bold text-stone-900">
                          {p?.display_name} · {w ? wineLabel(w) : 'Vino'}
                        </p>
                        <p className="text-xl font-black tabular-nums text-[#b33a2e]">{s.total}</p>
                      </div>
                      {s.notes?.trim() && (
                        <p className="mt-2 text-sm text-stone-600 bg-stone-50 rounded-xl px-3 py-2">
                          {s.notes}
                        </p>
                      )}
                    </li>
                  )
                })}
            </ul>
          )}
        </section>

        {ranking.length > 0 && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500 mb-3">
              Clasificación por media
            </h2>
            <ol className="space-y-2">
              {ranking.map((r, i) => (
                <li
                  key={r.wine.sample_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3"
                >
                  <span className="font-bold text-stone-900">
                    <span className="text-stone-400 mr-2 tabular-nums">{i + 1}.</span>
                    {wineLabel(r.wine)}
                  </span>
                  <span className="text-xl font-black tabular-nums text-[#b33a2e]">
                    {r.avg?.toLocaleString('es-ES')}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  )
}
