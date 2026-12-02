import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Check,
  ClipboardList,
  Copy,
  Link2,
  Lock,
  Unlock,
  Plus,
  RefreshCw,
  CheckCircle2,
  Circle,
  Dices,
  Download,
  Maximize2,
  ExternalLink,
  Smartphone,
  Trophy,
  Users,
  ChartColumn,
  Wine,
} from 'lucide-react'
import {
  AMATEUR_TAGS,
  type AmateurTagId,
} from '../../data/amateurCriteria'
import { BrandMark } from '../../components/BrandMark'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import { getOrgPin } from '../../lib/orgPin'
import { enterProjection } from '../../lib/printReport'
import {
  adminInformePath,
  adminLink,
  adminPath,
  gestionPath,
  joinLink,
  participantLink,
  proApi,
  resultsLink,
  tastingKindLabel,
  wineLabel,
  type ProAdminAuth,
  type ProAdminSection,
  type ProAdminView,
  type ProParticipantAdmin,
  type TasterMode,
} from '../../lib/proTasting'
import { isSupabaseConfigured } from '../../lib/supabase'
import { appVersionLine } from '../../lib/version'
import { ProRuleta } from './ProRuleta'

type IssuedLinks = Record<string, string>

const SECTIONS: Array<{
  id: ProAdminSection
  title: string
  desc: string
  Icon: typeof Users
}> = [
  {
    id: 'catadores',
    title: 'Catadores y enlaces',
    desc: 'Gestionar participantes y WhatsApp',
    Icon: Users,
  },
  {
    id: 'comparativa',
    title: 'Comparativa profesionales',
    desc: 'Tabla OIV · máximo 100',
    Icon: ChartColumn,
  },
  {
    id: 'amateur',
    title: 'Comparativa aficionados',
    desc: 'Cata guiada · máximo 35',
    Icon: Wine,
  },
  {
    id: 'notas',
    title: 'Puntuaciones y notas',
    desc: 'Detalle y enlace de resultados',
    Icon: ClipboardList,
  },
  {
    id: 'clasificacion',
    title: 'Clasificaciones',
    desc: 'Ranking por medias',
    Icon: Trophy,
  },
  {
    id: 'ruleta',
    title: 'Ruleta de la suerte',
    desc: 'Sortea una botella entre asistentes',
    Icon: Dices,
  },
  {
    id: 'enlace',
    title: 'Enlace móvil',
    desc: 'Muestra el link grande en pantalla',
    Icon: Smartphone,
  },
]

function modeLabel(mode: TasterMode | null): string {
  if (mode === 'pro') return 'Profesional'
  if (mode === 'amateur') return 'Aficionado'
  return 'Sin elegir'
}

function buildMatrix(view: ProAdminView, participants: ProParticipantAdmin[]) {
  return view.wines.map((w) => {
    const cells = participants.map((p) => {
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
}

function normalizeSection(v: string | undefined): ProAdminSection | null {
  if (!v) return null
  if (v === 'qr') return 'enlace' // alias antiguo
  return SECTIONS.some((s) => s.id === v) ? (v as ProAdminSection) : null
}

function readAdminSession(tastingIdKey: string): Record<string, unknown> {
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem(`pro_admin_${tastingIdKey}`)
      if (raw) return JSON.parse(raw) as Record<string, unknown>
    } catch {
      /* ignore */
    }
  }
  return {}
}

export function ProAdminDashboard() {
  const { adminToken, tastingId, section: sectionParam } = useParams()
  const section = normalizeSection(sectionParam)
  const navigate = useNavigate()
  const [view, setView] = useState<ProAdminView | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [links, setLinks] = useState<IssuedLinks>({})
  const [copied, setCopied] = useState('')
  const [busy, setBusy] = useState('')
  const [newName, setNewName] = useState('')
  const [shareAdminUrl, setShareAdminUrl] = useState('')
  const [resultsUrl, setResultsUrl] = useState('')
  const [joinUrl, setJoinUrl] = useState('')

  /** Superadmin = acceso con PIN desde Catas privadas */
  const isSuperAdmin = !adminToken && !!tastingId

  const auth: ProAdminAuth | null = useMemo(() => {
    if (adminToken) return { kind: 'token', adminToken }
    const pin = getOrgPin()
    if (tastingId && pin) return { kind: 'pin', pin, tastingId }
    return null
  }, [adminToken, tastingId])

  const basePath = useMemo(() => {
    if (adminToken) return adminPath(adminToken)
    if (tastingId) return gestionPath(tastingId)
    return '/pro'
  }, [adminToken, tastingId])

  const sectionPath = useCallback(
    (id: ProAdminSection) => {
      if (adminToken) return adminPath(adminToken, id)
      if (tastingId) return gestionPath(tastingId, id)
      return '/pro'
    },
    [adminToken, tastingId],
  )

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase no configurado')
      setLoading(false)
      return
    }
    if (!auth) {
      setError(tastingId ? 'PIN_REQUIRED' : 'ADMIN_TOKEN_INVALID')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await proApi.adminOpenWith(auth)
      setView(data)
      try {
        const parsed = readAdminSession(data.tasting_id) as {
          participants?: Array<{ id: string; access_token: string }>
          admin_token?: string
          results_token?: string
          join_token?: string
        }
        const map: IssuedLinks = {}
        for (const p of parsed.participants ?? []) map[p.id] = p.access_token
        setLinks((prev) => ({ ...map, ...prev }))
        if (parsed.admin_token) setShareAdminUrl(adminLink(parsed.admin_token))
        if (parsed.results_token) setResultsUrl(resultsLink(parsed.results_token))
        if (parsed.join_token) setJoinUrl(joinLink(parsed.join_token))
      } catch {
        /* ignore */
      }
    } catch (e) {
      setView(null)
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }, [auth, tastingId])

  useEffect(() => {
    if (!auth && tastingId && !getOrgPin()) {
      navigate('/pro', { replace: true })
      return
    }
    void load()
  }, [load, auth, tastingId, navigate])

  const wineCount = view?.wines.length ?? 0

  const progress = useMemo(() => {
    if (!view) {
      return {
        done: [] as ProParticipantAdmin[],
        partial: [] as ProParticipantAdmin[],
        pending: [] as ProParticipantAdmin[],
        completedScores: 0,
        maxScores: 0,
        pct: 0,
      }
    }
    const active = view.participants.filter((p) => !p.revoked)
    const done: ProParticipantAdmin[] = []
    const partial: ProParticipantAdmin[] = []
    const pending: ProParticipantAdmin[] = []
    for (const p of active) {
      const n = view.scores.filter(
        (s) => s.participant_id === p.id && s.completed,
      ).length
      if (wineCount > 0 && n >= wineCount) done.push(p)
      else if (n > 0) partial.push(p)
      else pending.push(p)
    }
    const completedScores = view.scores.filter((s) => s.completed).length
    const maxScores = wineCount * active.length
    const pct = maxScores > 0 ? Math.round((completedScores / maxScores) * 100) : 0
    return { done, partial, pending, completedScores, maxScores, pct }
  }, [view, wineCount])

  const proParts = useMemo(
    () => (view?.participants ?? []).filter((p) => p.taster_mode === 'pro'),
    [view],
  )
  const amateurParts = useMemo(
    () => (view?.participants ?? []).filter((p) => p.taster_mode === 'amateur'),
    [view],
  )
  const proMatrix = useMemo(
    () => (view ? buildMatrix(view, proParts) : []),
    [view, proParts],
  )
  const amateurMatrix = useMemo(
    () => (view ? buildMatrix(view, amateurParts) : []),
    [view, amateurParts],
  )
  const proRanking = useMemo(
    () =>
      [...proMatrix]
        .filter((r) => r.avg != null)
        .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)),
    [proMatrix],
  )
  const amateurRanking = useMemo(
    () =>
      [...amateurMatrix]
        .filter((r) => r.avg != null)
        .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)),
    [amateurMatrix],
  )
  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(''), 1800)
  }

  function persistSession(
    tastingIdKey: string,
    patch: Record<string, unknown>,
  ) {
    const parsed = { ...readAdminSession(tastingIdKey), ...patch }
    const json = JSON.stringify(parsed)
    try {
      sessionStorage.setItem(`pro_admin_${tastingIdKey}`, json)
    } catch {
      /* ignore */
    }
    try {
      localStorage.setItem(`pro_admin_${tastingIdKey}`, json)
    } catch {
      /* ignore */
    }
  }

  async function issue(participantId: string) {
    if (!auth || !view) return
    setBusy(participantId)
    try {
      const res = await proApi.issueLink(auth, participantId)
      setLinks((prev) => ({ ...prev, [participantId]: res.access_token }))
      const parsed = readAdminSession(view.tasting_id)
      const parts = Array.isArray(parsed.participants) ? parsed.participants : []
      persistSession(view.tasting_id, {
        admin_token:
          auth.kind === 'token'
            ? auth.adminToken
            : typeof parsed.admin_token === 'string'
              ? parsed.admin_token
              : undefined,
        participants: [
          ...parts.filter((p: { id: string }) => p.id !== participantId),
          {
            id: participantId,
            access_token: res.access_token,
            display_name: res.display_name,
          },
        ],
      })
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function revoke(participantId: string, name: string) {
    if (!auth) return
    if (!window.confirm(`¿Revocar el enlace de «${name}»?`)) return
    setBusy(participantId)
    try {
      await proApi.revokeParticipant(auth, participantId)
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
    if (!auth || !view) return
    const name = newName.trim()
    if (!name) return
    setBusy('add')
    try {
      const res = await proApi.addParticipant(auth, name)
      setLinks((prev) => ({ ...prev, [res.participant_id]: res.access_token }))
      const parsed = readAdminSession(view.tasting_id)
      const parts = Array.isArray(parsed.participants) ? parsed.participants : []
      persistSession(view.tasting_id, {
        participants: [
          ...parts,
          {
            id: res.participant_id,
            access_token: res.access_token,
            display_name: res.display_name,
          },
        ],
      })
      setNewName('')
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function closeTasting() {
    if (!auth) return
    if (!window.confirm('¿Cerrar la cata? Los catadores no podrán modificar puntuaciones.'))
      return
    setBusy('close')
    try {
      await proApi.closeTasting(auth)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function reopenTasting() {
    if (!auth) return
    if (
      !window.confirm(
        '¿Reabrir la cata? Los catadores podrán volver a unirse y modificar puntuaciones.',
      )
    )
      return
    setBusy('reopen')
    try {
      await proApi.reopenTasting(auth)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function regenerateAdminLink() {
    const pin = getOrgPin()
    const id = view?.tasting_id ?? tastingId
    if (!pin || !id) {
      window.alert('Necesitas el PIN de organización (Catas privadas).')
      return
    }
    if (!window.confirm('¿Generar un nuevo enlace admin? El anterior dejará de funcionar.'))
      return
    setBusy('admin-link')
    try {
      const res = await proApi.issueAdminLink(pin, id)
      const url = adminLink(res.admin_token)
      setShareAdminUrl(url)
      persistSession(id, { admin_token: res.admin_token })
      await copy(url, 'admin')
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function issueResults() {
    if (!auth || !view) return
    setBusy('results')
    try {
      const res = await proApi.issueResultsLink(auth)
      const url = resultsLink(res.results_token)
      setResultsUrl(url)
      persistSession(view.tasting_id, { results_token: res.results_token })
      await copy(url, 'results')
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function createJoinOnce() {
    if (!auth || !view) return
    if (joinUrl || view.has_join_link) return
    setBusy('join')
    try {
      const res = await proApi.issueJoinLink(auth)
      const url = joinLink(res.join_token)
      setJoinUrl(url)
      persistSession(view.tasting_id, { join_token: res.join_token })
      await copy(url, 'join')
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  const informeHref = auth
    ? adminInformePath(
        auth.kind === 'token'
          ? { kind: 'token', adminToken: auth.adminToken }
          : { kind: 'pin', tastingId: auth.tastingId },
      )
    : null

  function summaryText() {
    if (!view) return ''
    return [
      `CATARIS — ${view.name}`,
      `Estado: ${view.status === 'closed' ? 'Cerrada' : 'Abierta'}`,
      '',
      '— Profesionales (sobre 100) —',
      ...proRanking.map(
        (r, i) => `${i + 1}. ${wineLabel(r.wine)} — ${r.avg?.toLocaleString('es-ES')} pts`,
      ),
      ...(proRanking.length === 0 ? ['(sin medias aún)'] : []),
      '',
      '— Aficionados (sobre 35) —',
      ...amateurRanking.map(
        (r, i) => `${i + 1}. ${wineLabel(r.wine)} — ${r.avg?.toLocaleString('es-ES')} pts`,
      ),
      ...(amateurRanking.length === 0 ? ['(sin medias aún)'] : []),
    ].join('\n')
  }

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f4f3ef]">
        <div className="size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !view) {
    const msg =
      error === 'ADMIN_TOKEN_INVALID'
        ? 'Enlace admin incorrecto.'
        : error === 'PIN_REQUIRED' || error === 'PIN_INVALID'
          ? 'Introduce el PIN en Catas privadas para abrir esta cata.'
          : error === 'TASTING_NOT_FOUND'
            ? 'No se encontró esta cata.'
            : error
    return (
      <div className="min-h-dvh grid place-items-center p-6 bg-[#f4f3ef]">
        <div className="max-w-md text-center rounded-3xl bg-white border p-8">
          <p className="font-black text-lg">Acceso de administración no válido</p>
          <p className="mt-2 text-sm text-stone-500">{msg}</p>
          {isSuperAdmin && (
            <Link to="/pro" className="mt-4 inline-flex text-sm font-bold text-brand">
              Ir a Catas privadas
            </Link>
          )}
        </div>
      </div>
    )
  }

  const adminShare =
    auth?.kind === 'token' ? adminLink(auth.adminToken) : shareAdminUrl || null
  const sectionMeta = section ? SECTIONS.find((s) => s.id === section) : null

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <header className="bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-14">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              {section ? (
                <Link
                  to={basePath}
                  className="size-10 grid place-items-center rounded-xl hover:bg-white/10 shrink-0"
                  aria-label="Volver al dashboard"
                >
                  <ArrowLeft className="size-5" />
                </Link>
              ) : isSuperAdmin ? (
                <Link
                  to="/pro"
                  className="size-10 grid place-items-center rounded-xl hover:bg-white/10 shrink-0"
                  aria-label="Volver a Catas privadas"
                >
                  <ArrowLeft className="size-5" />
                </Link>
              ) : null}
              <BrandMark className="size-12 shadow-md ring-2 ring-white/20" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
                  {sectionMeta
                    ? `CATARIS PRO · ${sectionMeta.title}`
                    : 'CATARIS PRO · Dashboard'}
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-black truncate">{view.name}</h1>
                <p className="mt-1 text-sm text-brand-muted">
                  {view.status === 'open' ? 'Cata abierta' : 'Cata cerrada'}
                  {` · ${tastingKindLabel(view.tasting_kind)}`}
                  {view.closed_at &&
                    ` · ${new Date(view.closed_at).toLocaleString('es-ES')}`}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-white/70 tabular-nums">
                  {appVersionLine()}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {informeHref && (
                <Link
                  to={informeHref}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-brand hover:bg-white/90"
                >
                  <Download className="size-3.5" />
                  Descargar informe de cata
                </Link>
              )}
              {adminShare ? (
                <button
                  type="button"
                  onClick={() => void copy(adminShare, 'admin')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
                >
                  {copied === 'admin' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  Copiar enlace admin
                </button>
              ) : isSuperAdmin ? (
                <button
                  type="button"
                  disabled={busy === 'admin-link'}
                  onClick={() => void regenerateAdminLink()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold hover:bg-white/25"
                >
                  <Link2 className="size-3.5" />
                  Generar enlace admin
                </button>
              ) : null}
              {view.status === 'open' ? (
                <button
                  type="button"
                  onClick={() => void closeTasting()}
                  disabled={busy === 'close'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-3.5 py-2.5 text-sm font-extrabold hover:brightness-110 disabled:opacity-40"
                >
                  <Lock className="size-4" />
                  Cerrar cata
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void reopenTasting()}
                  disabled={busy === 'reopen'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f9d5c] px-3.5 py-2.5 text-sm font-extrabold hover:brightness-110 disabled:opacity-40"
                >
                  <Unlock className="size-4" />
                  Abrir cata
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-5">
        <DataRetentionNotice variant="admin" downloadHref={informeHref} />

        {!section && (
          <>
            <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Checklist de fin de cata
              </h2>
              <ul className="space-y-2 text-sm">
                <CheckItem
                  done={progress.pct === 100 && progress.maxScores > 0}
                  label={`Fichas completadas (${progress.pct}%)`}
                />
                <CheckItem
                  done={view.status === 'closed'}
                  label={
                    view.status === 'closed'
                      ? 'Cata cerrada (puedes reabrirla arriba)'
                      : 'Cerrar cata cuando terminen'
                  }
                />
                <li className="flex items-start gap-2 text-stone-700">
                  <Circle className="size-4 mt-0.5 text-stone-300 shrink-0" />
                  <span>
                    Ruleta (opcional) ·{' '}
                    <Link to={sectionPath('ruleta')} className="font-bold text-brand hover:underline">
                      Abrir ruleta
                    </Link>
                  </span>
                </li>
                <li className="flex items-start gap-2 text-stone-700">
                  <Circle className="size-4 mt-0.5 text-stone-300 shrink-0" />
                  <span>
                    Descargar informe ·{' '}
                    {auth ? (
                      <Link
                        to={adminInformePath(
                          auth.kind === 'token'
                            ? { kind: 'token', adminToken: auth.adminToken }
                            : { kind: 'pin', tastingId: auth.tastingId },
                        )}
                        className="font-bold text-brand hover:underline"
                      >
                        Abrir informe PDF
                      </Link>
                    ) : null}
                    <span className="text-stone-400"> · envíalo tú por WhatsApp</span>
                  </span>
                </li>
              </ul>
              <div className="flex flex-wrap gap-2 pt-1">
                {informeHref && (
                  <Link
                    to={informeHref}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <Download className="size-4" />
                    Descargar informe de cata
                  </Link>
                )}
                {view.status === 'open' ? (
                  <button
                    type="button"
                    onClick={() => void closeTasting()}
                    disabled={busy === 'close'}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-40"
                  >
                    <Lock className="size-4" />
                    Cerrar cata
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void reopenTasting()}
                    disabled={busy === 'reopen'}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f9d5c] px-4 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-40"
                  >
                    <Unlock className="size-4" />
                    Abrir cata
                  </button>
                )}
                <Link
                  to={sectionPath('enlace')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-bold text-stone-700"
                >
                  <Smartphone className="size-4" />
                  Enlace móvil
                </Link>
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                    Enlace de grupo
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    Un solo link estable: no se regenera para no romper WhatsApp ni invitaciones.
                  </p>
                </div>
                {!joinUrl && !view.has_join_link && (
                  <button
                    type="button"
                    disabled={busy === 'join'}
                    onClick={() => void createJoinOnce()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    <Link2 className="size-3.5" />
                    Crear enlace de grupo
                  </button>
                )}
              </div>
              {joinUrl ? (
                <div className="space-y-3">
                  <a
                    href={joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block break-all rounded-xl border-2 border-brand/20 bg-[#f7efe8] px-4 py-4 text-lg sm:text-xl font-black text-stone-900 leading-snug hover:text-brand"
                  >
                    {joinUrl.replace(/^https?:\/\//i, '')}
                  </a>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copy(joinUrl, 'join')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
                    >
                      {copied === 'join' ? <Check className="size-4" /> : <Copy className="size-4" />}
                      {copied === 'join' ? 'Copiado' : 'Copiar enlace'}
                    </button>
                    <Link
                      to={sectionPath('enlace')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-bold text-stone-700"
                    >
                      <Smartphone className="size-4" />
                      Ver en grande
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-stone-400">
                  {view.has_join_link
                    ? 'El enlace de grupo ya existe (creado en otro dispositivo). Cópialo desde ese móvil. No lo regeneramos para no invalidar invitaciones.'
                    : 'Aún no hay enlace de grupo. Créalo una sola vez y compártelo.'}
                </p>
              )}
            </section>

            <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5 sm:p-6">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Evolución de la cata
              </h2>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Progreso" value={`${progress.pct}%`} hint={`${progress.completedScores}/${progress.maxScores} fichas`} />
                <Stat label="Han terminado" value={String(progress.done.length)} hint="todas las muestras" />
                <Stat label="En curso" value={String(progress.partial.length)} hint="con alguna ficha" />
                <Stat label="Pendientes" value={String(progress.pending.length)} hint="aún sin puntuar" />
              </div>
              <div className="mt-4 h-2.5 rounded-full bg-stone-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand transition-all"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-3 text-sm">
                <PeopleList title="Completados" people={progress.done} empty="Nadie ha terminado aún" tone="done" view={view} />
                <PeopleList title="En curso" people={progress.partial} empty="Nadie en curso" tone="partial" view={view} />
                <PeopleList title="Faltan por catar" people={progress.pending} empty="Todos han empezado" tone="pending" view={view} />
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SECTIONS.map(({ id, title, desc, Icon }) => (
                <Link
                  key={id}
                  to={sectionPath(id)}
                  className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm hover:border-stone-300 transition"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-3 font-black text-stone-900">{title}</h3>
                  <p className="mt-1 text-sm text-stone-500">{desc}</p>
                </Link>
              ))}
            </section>
          </>
        )}

        {section === 'catadores' && (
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
                        <p className="font-bold text-stone-900">
                          {p.display_name}
                          <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-stone-600">
                            {modeLabel(p.taster_mode)}
                          </span>
                          {p.marketing_opt_in && (
                            <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand">
                              Opt-in
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-stone-500">
                          {scored}/{view.wines.length} vinos completados
                          {p.email ? ` · ${p.email}` : ''}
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
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {section === 'comparativa' && (
          <CompareSection
            title="Comparativa profesionales"
            subtitle="Escala OIV · máximo 100"
            participants={proParts}
            matrix={proMatrix}
            emptyHint="Aún no hay catadores en modo profesional con puntuaciones."
          />
        )}

        {section === 'amateur' && (
          <CompareSection
            title="Comparativa aficionados"
            subtitle="Cata guiada · máximo 35"
            participants={amateurParts}
            matrix={amateurMatrix}
            emptyHint="Aún no hay catadores en modo aficionado con puntuaciones."
          />
        )}

        {section === 'notas' && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Puntuaciones y notas
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copy(summaryText(), 'summary')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                  >
                    {copied === 'summary' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    Copiar resumen
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'results'}
                    onClick={() => void issueResults()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    <Link2 className="size-3.5" />
                    {resultsUrl ? 'Regenerar enlace resultados' : 'Crear enlace resultados'}
                  </button>
                </div>
              </div>
              <p className="text-xs text-stone-500">
                Genera un enlace para enviar a los participantes con clasificación y notas.
              </p>
              {resultsUrl && (
                <div className="flex gap-2 items-center">
                  <code className="flex-1 min-w-0 truncate rounded-lg bg-stone-50 border border-stone-100 px-3 py-2 text-[11px] text-stone-600">
                    {resultsUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copy(resultsUrl, 'results')}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white"
                  >
                    {copied === 'results' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    Copiar
                  </button>
                </div>
              )}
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
                    const tags = (s.tags ?? []) as AmateurTagId[]
                    return (
                      <li key={`${s.participant_id}-${s.sample_id}`} className="px-5 py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-stone-900">
                            {p?.display_name} · {w ? wineLabel(w) : 'Vino'}
                            <span className="ml-2 text-[10px] font-extrabold uppercase tracking-wide text-stone-400">
                              {modeLabel(p?.taster_mode ?? null)}
                            </span>
                          </p>
                          <p className="text-xl font-black tabular-nums text-[#b33a2e]">
                            {s.total}
                            <span className="text-xs font-bold text-stone-400 ml-1">
                              /{p?.taster_mode === 'amateur' ? 35 : 100}
                            </span>
                          </p>
                        </div>
                        {tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {tags.map((id) => {
                              const def = AMATEUR_TAGS.find((t) => t.id === id)
                              return (
                                <span
                                  key={id}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#fbe7ec] px-2 py-0.5 text-[11px] font-bold text-[#8e2440]"
                                >
                                  {def?.icon} {def?.label ?? id}
                                </span>
                              )
                            })}
                          </div>
                        )}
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
        )}

        {section === 'clasificacion' && (
          <div className="grid gap-5 md:grid-cols-2">
            {proRanking.length > 0 ? (
              <RankingCard title="Clasificación profesionales" ranking={proRanking} max={100} />
            ) : (
              <EmptyCard title="Clasificación profesionales" text="Sin medias aún." />
            )}
            {amateurRanking.length > 0 ? (
              <RankingCard title="Clasificación aficionados" ranking={amateurRanking} max={35} />
            ) : (
              <EmptyCard title="Clasificación aficionados" text="Sin medias aún." />
            )}
          </div>
        )}

        {section === 'ruleta' && (
          <div className="space-y-3">
            <div className="flex flex-wrap justify-between gap-2 print:hidden">
              <Link
                to={basePath}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
              >
                <ArrowLeft className="size-4" />
                Salir al panel principal
              </Link>
              <button
                type="button"
                onClick={() => enterProjection()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700"
              >
                <Maximize2 className="size-3.5" />
                Pantalla completa
              </button>
            </div>
            <ProRuleta view={view} />
          </div>
        )}

        {section === 'enlace' && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Enlace móvil
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  Enseña esta pantalla o copia el enlace a WhatsApp. Los catadores lo abren en el
                  móvil y escriben su nombre.
                </p>
              </div>
              <button
                type="button"
                onClick={() => enterProjection()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold"
              >
                <Maximize2 className="size-3.5" />
                Pantalla completa
              </button>
            </div>

            {joinUrl ? (
              <BigLinkCard
                title="Unirse a la cata"
                url={joinUrl}
                copied={copied === 'join'}
                onCopy={() => void copy(joinUrl, 'join')}
              />
            ) : view.has_join_link ? (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-8 text-center space-y-3">
                <p className="text-lg font-black text-stone-900">
                  El enlace está en otro dispositivo
                </p>
                <p className="text-sm text-stone-600 max-w-md mx-auto">
                  Se creó en otro móvil/ordenador. Ábrelo allí y pulsa «Copiar enlace», o vuelve al
                  panel y usa el enlace que guardaste en WhatsApp.
                </p>
                <Link
                  to={basePath}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  Volver al panel
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 px-5 py-8 text-center space-y-3">
                <p className="text-lg font-black text-stone-900">Aún no hay enlace de grupo</p>
                <p className="text-sm text-stone-600">Créalo en el panel principal (una sola vez).</p>
                <Link
                  to={basePath}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  Ir al panel
                </Link>
              </div>
            )}

            {resultsUrl ? (
              <BigLinkCard
                title="Ver resultados"
                url={resultsUrl}
                copied={copied === 'results'}
                onCopy={() => void copy(resultsUrl, 'results')}
              />
            ) : (
              <div className="text-center space-y-2 pt-2">
                <p className="text-sm text-stone-500">
                  Aún no hay enlace de resultados. Créalo en «Puntuaciones y notas».
                </p>
                <Link
                  to={sectionPath('notas')}
                  className="inline-flex text-sm font-bold text-brand hover:underline"
                >
                  Ir a notas / resultados
                </Link>
              </div>
            )}
          </section>
        )}

        <p className="text-center text-[11px] text-stone-400 tabular-nums pt-2">
          {appVersionLine()}
        </p>
      </div>
    </div>
  )
}

function BigLinkCard({
  title,
  url,
  copied,
  onCopy,
}: {
  title: string
  url: string
  copied: boolean
  onCopy: () => void
}) {
  const display = url.replace(/^https?:\/\//i, '')
  return (
    <div className="rounded-2xl border-2 border-brand/25 bg-[#f7efe8] px-4 py-8 sm:px-8 sm:py-10 space-y-6">
      <div className="flex items-center justify-center gap-2 text-brand">
        <Smartphone className="size-5" />
        <p className="text-sm sm:text-base font-extrabold uppercase tracking-[0.18em]">{title}</p>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-center break-all text-2xl sm:text-3xl md:text-4xl font-black leading-snug text-stone-900 hover:text-brand"
      >
        {display}
      </a>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-white hover:brightness-110"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? 'Copiado' : 'Copiar enlace'}
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-white px-5 py-3 text-sm font-extrabold text-stone-800 hover:border-stone-400"
        >
          <ExternalLink className="size-4" />
          Abrir
        </a>
      </div>
    </div>
  )
}

function CheckItem({ done, label }: { done: boolean; label: string }) {
  return (
    <li className="flex items-start gap-2 text-stone-700">
      {done ? (
        <CheckCircle2 className="size-4 mt-0.5 text-brand shrink-0" />
      ) : (
        <Circle className="size-4 mt-0.5 text-stone-300 shrink-0" />
      )}
      <span className={done ? 'font-semibold text-stone-800' : ''}>{label}</span>
    </li>
  )
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="rounded-xl bg-stone-50 px-3 py-3">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400">{label}</p>
      <p className="mt-1 text-2xl font-black tabular-nums text-stone-900">{value}</p>
      <p className="text-[11px] text-stone-500">{hint}</p>
    </div>
  )
}

function PeopleList({
  title,
  people,
  empty,
  tone,
  view,
}: {
  title: string
  people: ProParticipantAdmin[]
  empty: string
  tone: 'done' | 'partial' | 'pending'
  view: ProAdminView
}) {
  const toneClass =
    tone === 'done'
      ? 'text-brand'
      : tone === 'partial'
        ? 'text-[#b0650d]'
        : 'text-stone-500'
  return (
    <div>
      <p className={`text-xs font-extrabold uppercase tracking-wider ${toneClass}`}>{title}</p>
      {people.length === 0 ? (
        <p className="mt-2 text-xs text-stone-400">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {people.map((p) => {
            const n = view.scores.filter(
              (s) => s.participant_id === p.id && s.completed,
            ).length
            return (
              <li key={p.id} className="text-sm font-semibold text-stone-700">
                {p.display_name}
                <span className="ml-1 text-xs font-bold text-stone-400 tabular-nums">
                  {n}/{view.wines.length}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function CompareSection({
  title,
  subtitle,
  participants,
  matrix,
  emptyHint,
}: {
  title: string
  subtitle: string
  participants: ProParticipantAdmin[]
  matrix: ReturnType<typeof buildMatrix>
  emptyHint: string
}) {
  if (participants.length === 0) {
    return (
      <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">{title}</h2>
        <p className="mt-1 text-xs text-stone-400">{subtitle}</p>
        <p className="mt-4 text-sm text-stone-500">{emptyHint}</p>
      </section>
    )
  }
  return (
    <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">{title}</h2>
        <p className="mt-1 text-xs text-stone-400">{subtitle}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[480px]">
          <thead>
            <tr className="bg-brand text-white/90 text-left text-[11px] font-extrabold uppercase tracking-wider">
              <th className="px-4 py-3">Vino</th>
              {participants.map((p) => (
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
  )
}

function RankingCard({
  title,
  ranking,
  max,
}: {
  title: string
  ranking: ReturnType<typeof buildMatrix>
  max: number
}) {
  return (
    <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500 mb-1">
        {title}
      </h2>
      <p className="text-xs text-stone-400 mb-3">Máximo {max} puntos</p>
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
  )
}

function EmptyCard({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm p-5">
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">{title}</h2>
      <p className="mt-3 text-sm text-stone-500">{text}</p>
    </section>
  )
}
