import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Ban,
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  Grape,
  Link2,
  ListChecks,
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
  MessageSquareHeart,
  Pencil,
  Smartphone,
  Trash2,
  Trophy,
  Users,
  ChartColumn,
  Wine,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  medalLabel,
  SHEET_KIND_CATEGORY,
  SHEET_KIND_LABEL,
  sheetKindFromCategory,
} from '../../data/criteria'
import type { Medal, WineSheetKind } from '../../types'
import { MEDAL_STYLE } from '../../components/Chips'
import { Card } from '../../components/PageHeader'
import {
  AMATEUR_TAGS,
  type AmateurTagId,
} from '../../data/amateurCriteria'
import { BrandMark } from '../../components/BrandMark'
import { DataRetentionNotice } from '../../components/DataRetentionNotice'
import { QrCode } from '../../components/QrCode'
import { CATARIS_PROMO } from '../../lib/catarisPromo'
import { getOrgPin } from '../../lib/orgPin'
import { enterProjection } from '../../lib/printReport'
import {
  adminInformePath,
  adminLink,
  adminPath,
  formatTastingDate,
  gestionPath,
  joinLink,
  participantLink,
  PRO_MAX_WINES,
  proApi,
  resultsLink,
  tastingKindFlags,
  tastingKindLabel,
  todayIsoDate,
  wineLabel,
  type ProAdminAuth,
  type ProAdminSection,
  type ProAdminView,
  type ProParticipantAdmin,
  type ProWine,
  type TasterMode,
} from '../../lib/proTasting'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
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
    title: 'Catadores apuntados',
    desc: 'Gestionar participantes y WhatsApp',
    Icon: Users,
  },
  {
    id: 'vinos',
    title: 'Vinos en cata',
    desc: `Editar o añadir (máx. ${PRO_MAX_WINES})`,
    Icon: Wine,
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
    id: 'encuesta',
    title: 'Encuestas de feedback',
    desc: 'Opiniones de los catadores',
    Icon: MessageSquareHeart,
  },
  {
    id: 'clasificacion',
    title: 'Clasificaciones',
    desc: 'Ranking por medias',
    Icon: Trophy,
  },
  {
    id: 'ruleta',
    title: 'Ruleta / Sorteo vinos',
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
  const [editingWineId, setEditingWineId] = useState<string | null>(null)
  const [wineForm, setWineForm] = useState({
    name: '',
    winery: '',
    variety: '',
    vintage: '',
    sheetKind: 'tranquilo' as WineSheetKind,
  })
  const [addingWine, setAddingWine] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null)
  const [live, setLive] = useState(false)
  const [joinRecoverable, setJoinRecoverable] = useState(true)
  const [editingMeta, setEditingMeta] = useState(false)
  const [metaDate, setMetaDate] = useState('')
  const [metaNotes, setMetaNotes] = useState('')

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

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true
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
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError('')
      try {
        const data = await proApi.adminOpenWith(auth)
        setView(data)
        setLastUpdatedAt(Date.now())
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
        // En carga completa: recuperar enlace de grupo sin regenerarlo
        if (!silent) {
          try {
            const join = await proApi.getJoinLink(auth)
            setJoinRecoverable(Boolean(join.recoverable))
            if (join.join_token) {
              const url = joinLink(join.join_token)
              setJoinUrl(url)
              persistSession(data.tasting_id, { join_token: join.join_token })
            }
          } catch {
            /* RPC aún no desplegada o sin enlace */
          }
        }
      } catch (e) {
        if (!silent) {
          setView(null)
          setError(e instanceof Error ? e.message : 'Error')
        }
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [auth, tastingId],
  )

  useEffect(() => {
    if (!auth && tastingId && !getOrgPin()) {
      navigate('/pro', { replace: true })
      return
    }
    void load()
  }, [load, auth, tastingId, navigate])

  useEffect(() => {
    if (!view || !section) return
    const flags = tastingKindFlags(view.tasting_kind)
    if (
      (section === 'comparativa' && !flags.showPro) ||
      (section === 'amateur' && !flags.showAmateur)
    ) {
      navigate(basePath, { replace: true })
    }
  }, [view, section, basePath, navigate])

  // Realtime: al cambiar scores/participantes/cata → refresco silencioso
  useEffect(() => {
    if (!auth || !view?.tasting_id || !supabase) {
      setLive(false)
      return
    }
    const topic = `pro_tasting:${view.tasting_id}`
    let debounce: number | undefined
    const schedule = () => {
      window.clearTimeout(debounce)
      debounce = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void load({ silent: true })
      }, 400)
    }
    const channel = supabase
      .channel(topic)
      .on('broadcast', { event: 'tasting_changed' }, schedule)
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED')
      })
    return () => {
      window.clearTimeout(debounce)
      setLive(false)
      void supabase?.removeChannel(channel)
    }
  }, [auth, view?.tasting_id, load])

  // Respaldo cada 60 s si Realtime no está vivo; al volver a la pestaña siempre refresca
  useEffect(() => {
    if (!auth) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (live) return
      void load({ silent: true })
    }
    const id = window.setInterval(tick, 60_000)
    const onVis = () => {
      if (document.visibilityState === 'visible') void load({ silent: true })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [auth, load, live])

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
  const kindFlags = useMemo(
    () => tastingKindFlags(view?.tasting_kind),
    [view?.tasting_kind],
  )

  const homeStats = useMemo(() => {
    if (!view) {
      return {
        avgLabel: '—' as string,
        best: null as number | null,
        recent: [] as Array<{
          key: string
          wine: string
          taster: string
          total: number
          mode: TasterMode | null
          medal: string | null
          updatedAt: string | null
        }>,
        medals: {
          gran_oro: 0,
          oro: 0,
          plata: 0,
          sin_medalla: 0,
        } as Record<'gran_oro' | 'oro' | 'plata' | 'sin_medalla', number>,
        medalTotal: 0,
      }
    }
    const flags = tastingKindFlags(view.tasting_kind)
    const completed = view.scores.filter((s) => {
      if (!s.completed) return false
      const p = view.participants.find((x) => x.id === s.participant_id)
      if (p?.taster_mode === 'pro') return flags.showPro
      if (p?.taster_mode === 'amateur') return flags.showAmateur
      return flags.isMixed
    })
    const avg =
      completed.length > 0
        ? Math.round(
            (completed.reduce((a, s) => a + s.total, 0) / completed.length) * 10,
          ) / 10
        : null
    const best =
      completed.length > 0
        ? completed.reduce((m, s) => (s.total > m ? s.total : m), 0)
        : null
    const medals = { gran_oro: 0, oro: 0, plata: 0, sin_medalla: 0 }
    let medalTotal = 0
    if (flags.showPro) {
      for (const s of completed) {
        const p = view.participants.find((x) => x.id === s.participant_id)
        if (p?.taster_mode !== 'pro') continue
        const m = (s.medal as Medal | null) ?? 'sin_medalla'
        if (m === 'gran_oro' || m === 'oro' || m === 'plata' || m === 'sin_medalla') {
          medals[m] += 1
          medalTotal += 1
        }
      }
    }
    const recent = [...completed]
      .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
      .slice(0, 6)
      .map((s) => {
        const p = view.participants.find((x) => x.id === s.participant_id)
        const w = view.wines.find((x) => x.sample_id === s.sample_id)
        return {
          key: `${s.participant_id}-${s.sample_id}`,
          wine: w ? wineLabel(w) : 'Vino',
          taster: p?.display_name ?? 'Catador',
          total: s.total,
          mode: p?.taster_mode ?? null,
          medal: s.medal,
          updatedAt: s.updated_at ?? null,
        }
      })
    return {
      avgLabel:
        avg == null
          ? '—'
          : avg.toLocaleString('es-ES', { maximumFractionDigits: 1 }),
      best,
      recent,
      medals,
      medalTotal,
    }
  }, [view])
  async function copy(text: string, key: string): Promise<boolean> {
    // Tras un window.confirm el documento puede no tener foco y clipboard falla.
    try {
      window.focus()
    } catch {
      /* ignore */
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(''), 1800)
      return true
    } catch {
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        if (ok) {
          setCopied(key)
          setTimeout(() => setCopied(''), 1800)
          return true
        }
      } catch {
        /* ignore */
      }
      return false
    }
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

  function startEditMeta() {
    if (!view) return
    setMetaDate(view.tasting_date?.slice(0, 10) || todayIsoDate())
    setMetaNotes(view.notes ?? '')
    setEditingMeta(true)
  }

  async function saveMeta() {
    if (!auth || !view) return
    if (!metaDate) {
      window.alert('Indica la fecha de la cata.')
      return
    }
    setBusy('meta')
    try {
      const notes = metaNotes.trim()
      const res = await proApi.updateTasting(auth, {
        name: view.name,
        tastingKind: view.tasting_kind ?? 'mixed',
        tastingDate: metaDate,
        notes,
      })
      setView((prev) =>
        prev
          ? {
              ...prev,
              tasting_date: res.tasting_date ?? metaDate,
              notes: res.notes ?? notes,
            }
          : prev,
      )
      setEditingMeta(false)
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
      await new Promise((r) => setTimeout(r, 50))
      const copiedOk = await copy(url, 'admin')
      if (!copiedOk) {
        window.alert('Enlace admin generado. Cópialo con el botón «Copiar enlace admin».')
      }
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
      await new Promise((r) => setTimeout(r, 50))
      const copiedOk = await copy(url, 'results')
      if (!copiedOk) {
        window.alert('Enlace de resultados generado. Cópialo con el botón «Copiar».')
      }
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function recoverJoinLink() {
    if (!auth || !view) return
    setBusy('join')
    try {
      const res = await proApi.getJoinLink(auth)
      setJoinRecoverable(Boolean(res.recoverable))
      if (res.join_token) {
        const url = joinLink(res.join_token)
        setJoinUrl(url)
        persistSession(view.tasting_id, { join_token: res.join_token })
        await new Promise((r) => setTimeout(r, 50))
        const copiedOk = await copy(url, 'join')
        if (!copiedOk) {
          window.alert('Enlace recuperado. Cópialo con el botón «Copiar enlace».')
        }
        return
      }
      if (res.has_join_link && !res.recoverable) {
        window.alert(
          'Este enlace se creó antes del cambio y no se puede recuperar. Solo si hace falta, genera uno nuevo (el antiguo dejará de valer).',
        )
        return
      }
      // No hay enlace: crear el primero (no invalida nada)
      const created = await proApi.issueJoinLink(auth)
      const url = joinLink(created.join_token)
      setJoinUrl(url)
      setJoinRecoverable(true)
      persistSession(view.tasting_id, { join_token: created.join_token })
      await load({ silent: true })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  async function createOrRegenerateJoin(force = false) {
    if (!auth || !view) return
    if (!force && (joinUrl || view.has_join_link)) return
    if (force && view.has_join_link) {
      if (
        !window.confirm(
          '¿INVALIDAR el enlace actual y crear otro?\n\n• Quien ya entró a la cata NO pierde su ficha.\n• Quien aún no haya entrado con el enlace/WhatsApp/QR antiguo ya NO podrá usarlo.\n\nSolo hazlo si el enlace se filtró o lo perdiste sin poder recuperarlo.',
        )
      )
        return
    }
    setBusy('join')
    try {
      const res = await proApi.issueJoinLink(auth)
      const url = joinLink(res.join_token)
      setJoinUrl(url)
      setJoinRecoverable(true)
      persistSession(view.tasting_id, { join_token: res.join_token })
      await new Promise((r) => setTimeout(r, 50))
      const copiedOk = await copy(url, 'join')
      await load({ silent: true })
      if (!copiedOk) {
        window.alert('Enlace generado. Cópialo con el botón «Copiar enlace».')
      }
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy('')
    }
  }

  function startEditWine(w: ProWine) {
    setAddingWine(false)
    setEditingWineId(w.sample_id)
    setWineForm({
      name: w.name ?? '',
      winery: w.winery ?? '',
      variety: w.variety ?? '',
      vintage: w.vintage ?? '',
      sheetKind: sheetKindFromCategory(w.category),
    })
  }

  function startAddWine() {
    setEditingWineId(null)
    setAddingWine(true)
    setWineForm({
      name: '',
      winery: '',
      variety: '',
      vintage: '',
      sheetKind: 'tranquilo',
    })
  }

  function cancelWineForm() {
    setEditingWineId(null)
    setAddingWine(false)
  }

  async function saveWineEdit() {
    if (!auth || !editingWineId) return
    const name = wineForm.name.trim()
    if (name.length < 2) {
      window.alert('Indica el nombre del vino (mínimo 2 caracteres).')
      return
    }
    setBusy('wine-edit')
    try {
      await proApi.updateTastingWine(auth, editingWineId, {
        name,
        winery: wineForm.winery.trim() || null,
        category: SHEET_KIND_CATEGORY[wineForm.sheetKind],
        variety: wineForm.variety.trim() || null,
        vintage: wineForm.vintage.trim() || null,
      })
      cancelWineForm()
      await load()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      window.alert(msg === 'NAME_INVALID' ? 'Nombre no válido.' : msg)
    } finally {
      setBusy('')
    }
  }

  async function saveWineAdd() {
    if (!auth) return
    const name = wineForm.name.trim()
    if (name.length < 2) {
      window.alert('Indica el nombre del vino (mínimo 2 caracteres).')
      return
    }
    setBusy('wine-add')
    try {
      await proApi.addTastingWine(auth, {
        name,
        winery: wineForm.winery.trim() || null,
        category: SHEET_KIND_CATEGORY[wineForm.sheetKind],
        variety: wineForm.variety.trim() || null,
        vintage: wineForm.vintage.trim() || null,
      })
      cancelWineForm()
      await load()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      window.alert(
        msg === 'WINE_LIMIT'
          ? `Máximo ${PRO_MAX_WINES} vinos por cata.`
          : msg === 'TASTING_CLOSED'
            ? 'La cata está cerrada.'
            : msg === 'NAME_INVALID'
              ? 'Nombre no válido.'
              : msg,
      )
    } finally {
      setBusy('')
    }
  }

  async function removeWine(w: ProWine) {
    if (!auth || !view) return
    if (view.wines.length <= 1) {
      window.alert('Debe quedar al menos un vino en la cata.')
      return
    }
    if (
      !window.confirm(
        `¿Quitar «${wineLabel(w)}» de la cata? Se borrarán las puntuaciones de ese vino.`,
      )
    )
      return
    setBusy(`wine-rm-${w.sample_id}`)
    try {
      await proApi.removeTastingWine(auth, w.sample_id)
      if (editingWineId === w.sample_id) cancelWineForm()
      await load()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error'
      window.alert(
        msg === 'WINE_MIN'
          ? 'Debe quedar al menos un vino.'
          : msg === 'TASTING_CLOSED'
            ? 'La cata está cerrada.'
            : msg,
      )
    } finally {
      setBusy('')
    }
  }

  const informeAuth =
    auth?.kind === 'token'
      ? { kind: 'token' as const, adminToken: auth.adminToken }
      : auth?.kind === 'pin'
        ? { kind: 'pin' as const, tastingId: auth.tastingId }
        : null
  const informeHref = informeAuth ? adminInformePath(informeAuth) : null

  function summaryText() {
    if (!view) return ''
    const lines = [
      `CATARIS — ${view.name}`,
      `Tipo: ${tastingKindLabel(view.tasting_kind)}`,
      `Estado: ${view.status === 'closed' ? 'Cerrada' : 'Abierta'}`,
      '',
    ]
    if (kindFlags.showPro) {
      lines.push(
        '— Profesionales (sobre 100) —',
        ...proRanking.map(
          (r, i) =>
            `${i + 1}. ${wineLabel(r.wine)} — ${r.avg?.toLocaleString('es-ES')} pts`,
        ),
        ...(proRanking.length === 0 ? ['(sin medias aún)'] : []),
        '',
      )
    }
    if (kindFlags.showAmateur) {
      lines.push(
        '— Aficionados (sobre 35) —',
        ...amateurRanking.map(
          (r, i) =>
            `${i + 1}. ${wineLabel(r.wine)} — ${r.avg?.toLocaleString('es-ES')} pts`,
        ),
        ...(amateurRanking.length === 0 ? ['(sin medias aún)'] : []),
      )
    }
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

  const activeCount = view.participants.filter((p) => !p.revoked).length

  return (
    <div className="min-h-full min-w-0 max-w-full overflow-x-hidden bg-[#f4f3ef]">
      <header className="relative overflow-hidden bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
        <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-white/[0.04]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-8 pt-5 pb-14 sm:pt-8 sm:pb-20 space-y-4">
          {section ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <Link
                  to={basePath}
                  className="size-10 grid place-items-center rounded-xl hover:bg-white/10 shrink-0"
                  aria-label="Volver al dashboard"
                >
                  <ArrowLeft className="size-5" />
                </Link>
                <BrandMark
                  size="lg"
                  alt="CATARIS PRO"
                  className="size-14 sm:size-16 shadow-lg ring-2 ring-white/25 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
                    {CATARIS_PROMO.product}
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-brand-accent">
                    {sectionMeta?.title ?? 'Sección'}
                  </p>
                </div>
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight break-words text-balance">
                  {view.name}
                </h1>
                <p className="mt-1.5 text-sm text-brand-muted/90">
                  {view.status === 'open' ? 'Abierta' : 'Cerrada'}
                  {` · ${tastingKindLabel(view.tasting_kind)}`}
                  {view.tasting_date
                    ? ` · ${formatTastingDate(view.tasting_date)}`
                    : ''}
                  {live ? ' · en vivo' : ''}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                {isSuperAdmin ? (
                  <Link
                    to="/pro"
                    className="size-10 grid place-items-center rounded-xl hover:bg-white/10 shrink-0"
                    aria-label="Volver a Catas privadas"
                  >
                    <ArrowLeft className="size-5" />
                  </Link>
                ) : null}
                <BrandMark
                  size="lg"
                  alt="CATARIS PRO"
                  className="size-20 sm:size-28 shadow-xl ring-2 ring-white/30 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-3xl sm:text-5xl font-black tracking-tight leading-none">
                    {CATARIS_PROMO.product}
                  </p>
                  <p className="mt-2 text-sm sm:text-lg font-semibold text-brand-accent leading-snug">
                    {CATARIS_PROMO.tagline}
                  </p>
                </div>
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight break-words text-balance">
                  {view.name}
                </h1>
                <p className="mt-1.5 text-sm text-brand-muted/90">
                  {view.status === 'open' ? 'Abierta' : 'Cerrada'}
                  {` · ${tastingKindLabel(view.tasting_kind)}`}
                  {view.tasting_date
                    ? ` · ${formatTastingDate(view.tasting_date)}`
                    : ''}
                  {live ? ' · en vivo' : ''}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-white/65 tabular-nums">
                  {appVersionLine()}
                  {lastUpdatedAt
                    ? ` · ${new Date(lastUpdatedAt).toLocaleTimeString('es-ES', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}`
                    : ''}
                </p>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!section && (
              <Link
                to={sectionPath('enlace')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand shadow-lg shadow-black/15 hover:bg-brand-soft transition"
              >
                <Smartphone className="size-4" />
                Enlace móvil
              </Link>
            )}
            <button
              type="button"
              onClick={() => void load({ silent: true })}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2.5 text-xs font-bold hover:bg-white/25 disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            {view.status === 'open' ? (
              <button
                type="button"
                onClick={() => void closeTasting()}
                disabled={busy === 'close'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e2440] px-3.5 py-2.5 text-sm font-extrabold hover:brightness-110 disabled:opacity-40"
              >
                <Lock className="size-4" />
                Cerrar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void reopenTasting()}
                disabled={busy === 'reopen'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f9d5c] px-3.5 py-2.5 text-sm font-extrabold hover:brightness-110 disabled:opacity-40"
              >
                <Unlock className="size-4" />
                Abrir
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto w-full min-w-0 px-4 sm:px-8 -mt-10 sm:-mt-12 pb-12 space-y-5 sm:space-y-6">
        <DataRetentionNotice variant="admin" downloadHref={informeHref} />

        {!section && (
          <>
            <section className="rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Fecha y notas
                </h2>
                {!editingMeta && (
                  <button
                    type="button"
                    onClick={startEditMeta}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700"
                  >
                    <Pencil className="size-3.5" />
                    Editar
                  </button>
                )}
              </div>
              {editingMeta ? (
                <div className="space-y-3">
                  <label className="block space-y-1.5 max-w-[12rem]">
                    <span className="label">Fecha de la cata</span>
                    <input
                      type="date"
                      className="field"
                      value={metaDate}
                      onChange={(e) => setMetaDate(e.target.value)}
                      required
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="label">Notas / comentarios</span>
                    <textarea
                      className="field min-h-[5rem] resize-y"
                      value={metaNotes}
                      onChange={(e) => setMetaNotes(e.target.value.slice(0, 4000))}
                      placeholder="Lugar, contexto, objetivos, observaciones…"
                      maxLength={4000}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy === 'meta'}
                      onClick={() => void saveMeta()}
                      className="min-h-10 rounded-xl bg-[#8e2440] px-4 text-sm font-extrabold text-white disabled:opacity-40"
                    >
                      {busy === 'meta' ? 'Guardando…' : 'Guardar'}
                    </button>
                    <button
                      type="button"
                      disabled={busy === 'meta'}
                      onClick={() => setEditingMeta(false)}
                      className="min-h-10 rounded-xl border border-stone-200 px-4 text-sm font-bold text-stone-600 disabled:opacity-40"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-base font-bold text-stone-900">
                    {view.tasting_date
                      ? formatTastingDate(view.tasting_date)
                      : 'Sin fecha'}
                  </p>
                  {view.notes?.trim() ? (
                    <p className="text-sm text-stone-600 whitespace-pre-wrap">
                      {view.notes.trim()}
                    </p>
                  ) : (
                    <p className="text-sm text-stone-400">
                      Sin notas. Añade comentarios del organizador.
                    </p>
                  )}
                </div>
              )}
            </section>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 min-w-0">
              <ProKpi
                to={sectionPath('vinos')}
                icon={Grape}
                tint="bg-[#f1eafa] text-[#6b3fa0]"
                label="Vinos en cata"
                value={view.wines.length}
                hint={`máx. ${PRO_MAX_WINES}`}
              />
              <ProKpi
                to={sectionPath('notas')}
                icon={ListChecks}
                tint="bg-brand-soft text-brand"
                label="Completadas"
                value={progress.completedScores}
                hint={`${progress.pct}% sesión`}
                bar={progress.pct}
              />
              <ProKpi
                to={sectionPath('catadores')}
                icon={Users}
                tint="bg-[#fff1dc] text-[#b0650d]"
                label="Catadores"
                value={activeCount}
                hint={`${progress.partial.length} en curso`}
              />
              <ProKpi
                to={sectionPath('clasificacion')}
                icon={Award}
                tint="bg-[#fbe7ec] text-[#8e2440]"
                label="Media"
                value={homeStats.avgLabel}
                hint={
                  homeStats.best != null
                    ? `máx. ${homeStats.best}`
                    : 'sin fichas'
                }
              />
            </div>

            <div className="grid gap-5 sm:gap-6 lg:grid-cols-3 min-w-0">
              <div className="lg:col-span-2 space-y-5 sm:space-y-6 min-w-0">
                {joinUrl ? (
                  <Link
                    to={sectionPath('enlace')}
                    className="group flex w-full max-w-full min-w-0 items-center gap-3 sm:gap-4 rounded-2xl bg-gradient-to-r from-[#8e2440] to-[#6a1a30] p-4 sm:p-5 text-white shadow-[0_14px_34px_-18px_rgb(92_21_40/0.8)] transition hover:-translate-y-0.5"
                  >
                    <span className="hidden sm:grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
                      <Smartphone className="size-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#f7c9d4]">
                        Enlace de grupo · QR listo
                      </p>
                      <p className="mt-0.5 text-lg sm:text-xl font-black truncate">
                        Mostrar enlace móvil
                      </p>
                      <p className="text-sm text-[#f7c9d4] truncate">
                        {joinUrl.replace(/^https?:\/\//i, '')}
                      </p>
                    </div>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#8e2440] transition group-hover:translate-x-0.5">
                      <ArrowRight className="size-5" />
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={busy === 'join'}
                    onClick={() => void recoverJoinLink()}
                    className="group flex w-full max-w-full min-w-0 items-center gap-3 sm:gap-4 rounded-2xl bg-gradient-to-r from-[#8e2440] to-[#6a1a30] p-4 sm:p-5 text-left text-white shadow-[0_14px_34px_-18px_rgb(92_21_40/0.8)] transition hover:-translate-y-0.5 disabled:opacity-50"
                  >
                    <span className="hidden sm:grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
                      <Link2 className="size-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#f7c9d4]">
                        {view.has_join_link ? 'Recuperar enlace' : 'Crear enlace de grupo'}
                      </p>
                      <p className="mt-0.5 text-lg sm:text-xl font-black">
                        {view.has_join_link
                          ? 'Mostrar enlace + QR'
                          : 'Comparte el acceso con catadores'}
                      </p>
                      <p className="text-sm text-[#f7c9d4]">
                        Sin invalidar el enlace si ya existe en el servidor
                      </p>
                    </div>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#8e2440]">
                      <ArrowRight className="size-5" />
                    </span>
                  </button>
                )}

                <Card
                  title="Últimas puntuaciones"
                  action={
                    <Link
                      to={sectionPath('notas')}
                      className="text-sm font-bold text-brand hover:underline"
                    >
                      Ver todas
                    </Link>
                  }
                >
                  {homeStats.recent.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-stone-500">
                      Todavía no hay fichas completadas.
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-100">
                      {homeStats.recent.map((r) => (
                        <li key={r.key}>
                          <Link
                            to={sectionPath('notas')}
                            className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-[#faf9f6] transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-stone-900 truncate">{r.wine}</p>
                              <p className="text-xs text-stone-500 truncate">
                                {r.taster}
                                {kindFlags.isMixed && r.mode
                                  ? ` · ${modeLabel(r.mode)}`
                                  : ''}
                              </p>
                            </div>
                            <span className="text-xl font-black tabular-nums text-[#b33a2e]">
                              {r.total}
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-stone-300" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card
                  title="Vinos en cata"
                  action={
                    <Link
                      to={sectionPath('vinos')}
                      className="text-sm font-bold text-brand hover:underline"
                    >
                      Editar
                    </Link>
                  }
                >
                  {view.wines.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-stone-500">
                      No hay vinos. Añade hasta {PRO_MAX_WINES}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-100">
                      {[...view.wines]
                        .sort((a, b) => a.sort_order - b.sort_order)
                        .map((w) => {
                          const proAvg = proRanking.find((r) => r.wine.sample_id === w.sample_id)
                          const amAvg = amateurRanking.find(
                            (r) => r.wine.sample_id === w.sample_id,
                          )
                          return (
                            <li key={w.sample_id}>
                              <Link
                                to={sectionPath('vinos')}
                                className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-[#faf9f6] transition-colors"
                              >
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <p className="font-bold text-stone-900 truncate">
                                    {w.sort_order}. {wineLabel(w)}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <SheetKindBadge
                                      kind={sheetKindFromCategory(w.category)}
                                    />
                                    {w.winery ? (
                                      <span className="text-sm font-semibold text-stone-600 truncate">
                                        {w.winery}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  {kindFlags.showPro && proAvg?.avg != null && (
                                    <p className="text-sm font-black tabular-nums text-[#b33a2e]">
                                      {proAvg.avg}
                                      {kindFlags.isMixed && (
                                        <span className="text-[10px] font-bold text-stone-400">
                                          {' '}
                                          pro
                                        </span>
                                      )}
                                    </p>
                                  )}
                                  {kindFlags.showAmateur && amAvg?.avg != null && (
                                    <p
                                      className={`tabular-nums ${
                                        kindFlags.showPro
                                          ? 'text-xs font-bold text-stone-500'
                                          : 'text-sm font-black text-[#b33a2e]'
                                      }`}
                                    >
                                      {amAvg.avg}
                                      {kindFlags.isMixed ? ' party' : ''}
                                    </p>
                                  )}
                                </div>
                                <ChevronRight className="size-4 shrink-0 text-stone-300" />
                              </Link>
                            </li>
                          )
                        })}
                    </ul>
                  )}
                </Card>
              </div>

              <div className="space-y-5 sm:space-y-6 min-w-0">
                <Card title="Estado de la sesión" bodyClassName="p-4 sm:p-5">
                  <div className="flex h-3 rounded-full overflow-hidden bg-stone-100">
                    <ProSegment
                      n={progress.done.length}
                      of={activeCount}
                      className="bg-brand"
                    />
                    <ProSegment
                      n={progress.partial.length}
                      of={activeCount}
                      className="bg-[#f0a43a]"
                    />
                  </div>
                  <ul className="mt-3 space-y-1 text-sm">
                    <ProLegend
                      color="bg-brand"
                      label="Completados"
                      value={progress.done.length}
                    />
                    <ProLegend
                      color="bg-[#f0a43a]"
                      label="En curso"
                      value={progress.partial.length}
                    />
                    <ProLegend
                      color="bg-stone-200"
                      label="Sin empezar"
                      value={progress.pending.length}
                    />
                  </ul>
                  <div className="mt-4 space-y-1.5 text-sm">
                    <CheckItem
                      done={progress.pct === 100 && progress.maxScores > 0}
                      label={`Fichas ${progress.pct}%`}
                    />
                    <CheckItem
                      done={view.status === 'closed'}
                      label={view.status === 'closed' ? 'Cata cerrada' : 'Pendiente de cerrar'}
                    />
                  </div>
                </Card>

                {kindFlags.showPro && homeStats.medalTotal > 0 && (
                  <Card title="Medallas (pro)" bodyClassName="p-4 sm:p-5 space-y-3">
                    {(['gran_oro', 'oro', 'plata', 'sin_medalla'] as const).map((m) => {
                      const n = homeStats.medals[m]
                      const w = homeStats.medalTotal
                        ? (n / homeStats.medalTotal) * 100
                        : 0
                      return (
                        <div key={m} className="flex items-center gap-3 text-sm">
                          <span className="w-24 shrink-0 font-semibold text-stone-600">
                            {medalLabel(m)}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-stone-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${MEDAL_STYLE[m].bar}`}
                              style={{ width: `${w}%` }}
                            />
                          </div>
                          <span className="w-5 text-right font-bold tabular-nums text-stone-800">
                            {n}
                          </span>
                        </div>
                      )
                    })}
                  </Card>
                )}

                <Card title="Accesos" bodyClassName="p-2">
                  {informeHref && (
                    <ProQuickLink
                      to={informeHref}
                      icon={Download}
                      tint="bg-[#fbe7ec] text-[#8e2440]"
                      label={
                        kindFlags.showPro
                          ? 'Informe / estudio organoléptico'
                          : 'Informe de la cata'
                      }
                    />
                  )}
                  <ProQuickLink
                    to={sectionPath('enlace')}
                    icon={Smartphone}
                    tint="bg-[#fff1dc] text-[#b0650d]"
                    label="Enlace móvil y QR"
                  />
                  <ProQuickLink
                    to={sectionPath('catadores')}
                    icon={Users}
                    tint="bg-[#f1eafa] text-[#6b3fa0]"
                    label="Catadores apuntados"
                  />
                  <ProQuickLink
                    to={sectionPath('vinos')}
                    icon={Wine}
                    tint="bg-brand-soft text-brand"
                    label="Vinos en cata"
                  />
                  <ProQuickLink
                    to={sectionPath('clasificacion')}
                    icon={Trophy}
                    tint="bg-[#e6eef8] text-[#2f5d8c]"
                    label="Clasificaciones"
                  />
                  <ProQuickLink
                    to={sectionPath('encuesta')}
                    icon={MessageSquareHeart}
                    tint="bg-[#fbe7ec] text-[#8e2440]"
                    label={`Encuestas${
                      (view.feedback?.length ?? 0) > 0
                        ? ` (${view.feedback!.length})`
                        : ''
                    }`}
                  />
                  <ProQuickLink
                    to={sectionPath('ruleta')}
                    icon={Dices}
                    tint="bg-[#eef6ea] text-[#3d6b2f]"
                    label="Ruleta / Sorteo vinos"
                  />
                  {kindFlags.showPro && (
                    <ProQuickLink
                      to={sectionPath('comparativa')}
                      icon={ChartColumn}
                      tint="bg-[#f4f3ef] text-stone-700"
                      label="Comparativa pro"
                    />
                  )}
                  {kindFlags.showAmateur && (
                    <ProQuickLink
                      to={sectionPath('amateur')}
                      icon={ClipboardList}
                      tint="bg-[#f4f3ef] text-stone-700"
                      label="Comparativa aficionados"
                    />
                  )}
                </Card>

                {(adminShare || isSuperAdmin) && (
                  <Card title="Admin" bodyClassName="p-3 space-y-2">
                    {adminShare ? (
                      <button
                        type="button"
                        onClick={() => void copy(adminShare, 'admin')}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-bold text-stone-700"
                      >
                        {copied === 'admin' ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        Copiar enlace admin
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy === 'admin-link'}
                        onClick={() => void regenerateAdminLink()}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-bold text-stone-700 disabled:opacity-40"
                      >
                        <Link2 className="size-3.5" />
                        Generar enlace admin
                      </button>
                    )}
                  </Card>
                )}
              </div>
            </div>
          </>
        )}

        {section === 'vinos' && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Vinos en cata
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  {view.wines.length}/{PRO_MAX_WINES} · ficha tranquilo o espumoso según el tipo
                </p>
              </div>
              {view.status === 'open' && view.wines.length < PRO_MAX_WINES && !addingWine && (
                <button
                  type="button"
                  onClick={startAddWine}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white"
                >
                  <Plus className="size-3.5" />
                  Añadir vino
                </button>
              )}
            </div>

            {addingWine && (
              <div className="px-5 py-4 border-b border-stone-100 bg-brand-soft/40 space-y-3">
                <p className="text-sm font-extrabold text-brand">Nuevo vino</p>
                <WineEditFields form={wineForm} setForm={setWineForm} />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy === 'wine-add'}
                    onClick={() => void saveWineAdd()}
                    className="rounded-xl bg-brand px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    Guardar vino
                  </button>
                  <button
                    type="button"
                    onClick={cancelWineForm}
                    className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            <ul className="divide-y divide-stone-100">
              {[...view.wines]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((w) => {
                  const editing = editingWineId === w.sample_id
                  return (
                    <li key={w.sample_id} className="px-5 py-4 space-y-3">
                      {editing ? (
                        <>
                          <p className="text-sm font-extrabold text-stone-900">Editar vino</p>
                          <WineEditFields form={wineForm} setForm={setWineForm} />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy === 'wine-edit'}
                              onClick={() => void saveWineEdit()}
                              className="rounded-xl bg-brand px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                            >
                              Guardar cambios
                            </button>
                            <button
                              type="button"
                              onClick={cancelWineForm}
                              className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600"
                            >
                              Cancelar
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-2">
                            <p className="font-black text-stone-900 text-base sm:text-lg">
                              {w.sort_order}. {wineLabel(w)}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <SheetKindBadge
                                kind={sheetKindFromCategory(w.category)}
                              />
                              {[w.winery, w.variety, w.vintage]
                                .filter(Boolean)
                                .map((t) => (
                                  <span
                                    key={String(t)}
                                    className="text-sm font-semibold text-stone-600"
                                  >
                                    {t}
                                  </span>
                                ))}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => startEditWine(w)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700"
                            >
                              <Pencil className="size-3.5" />
                              Editar
                            </button>
                            {view.status === 'open' && view.wines.length > 1 && (
                              <button
                                type="button"
                                disabled={busy === `wine-rm-${w.sample_id}`}
                                onClick={() => void removeWine(w)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 disabled:opacity-40"
                              >
                                <Trash2 className="size-3.5" />
                                Quitar
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
            </ul>

            {view.status === 'closed' && (
              <p className="px-5 py-3 text-xs text-amber-800 bg-amber-50 border-t border-amber-100">
                Cata cerrada: puedes editar datos, pero no añadir ni quitar vinos. Reabre la cata para
                eso.
              </p>
            )}
          </section>
        )}

        {section === 'catadores' && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Catadores apuntados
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
                          {kindFlags.isMixed && (
                            <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-stone-600">
                              {modeLabel(p.taster_mode)}
                            </span>
                          )}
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

        {section === 'comparativa' && kindFlags.showPro && (
          <CompareSection
            title="Comparativa profesionales"
            subtitle="Escala OIV · máximo 100"
            participants={proParts}
            matrix={proMatrix}
            emptyHint="Aún no hay catadores en modo profesional con puntuaciones."
          />
        )}

        {section === 'amateur' && kindFlags.showAmateur && (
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
                <div className="grid gap-3 sm:grid-cols-[auto_1fr] items-start rounded-xl border border-stone-100 bg-stone-50/80 p-3">
                  <QrCode data={resultsUrl} size={120} label="Resultados" />
                  <div className="min-w-0 space-y-2">
                    <a
                      href={resultsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block break-all text-xs font-semibold text-stone-700 hover:text-brand"
                    >
                      {resultsUrl.replace(/^https?:\/\//i, '')}
                    </a>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={resultsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white"
                      >
                        <ExternalLink className="size-3.5" />
                        Ver
                      </a>
                      <button
                        type="button"
                        onClick={() => void copy(resultsUrl, 'results')}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700"
                      >
                        {copied === 'results' ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        Copiar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            {view.scores.filter((s) => {
              if (!s.completed) return false
              const p = view.participants.find((x) => x.id === s.participant_id)
              if (p?.taster_mode === 'pro') return kindFlags.showPro
              if (p?.taster_mode === 'amateur') return kindFlags.showAmateur
              return kindFlags.isMixed
            }).length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-stone-500">
                Aún no hay puntuaciones completadas.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {view.scores
                  .filter((s) => {
                    if (!s.completed) return false
                    const p = view.participants.find((x) => x.id === s.participant_id)
                    if (p?.taster_mode === 'pro') return kindFlags.showPro
                    if (p?.taster_mode === 'amateur') return kindFlags.showAmateur
                    return kindFlags.isMixed
                  })
                  .map((s) => {
                    const p = view.participants.find((x) => x.id === s.participant_id)
                    const w = view.wines.find((x) => x.sample_id === s.sample_id)
                    const tags = (s.tags ?? []) as AmateurTagId[]
                    return (
                      <li key={`${s.participant_id}-${s.sample_id}`} className="px-5 py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-stone-900">
                            {p?.display_name} · {w ? wineLabel(w) : 'Vino'}
                            {kindFlags.isMixed && (
                              <span className="ml-2 text-[10px] font-extrabold uppercase tracking-wide text-stone-400">
                                {modeLabel(p?.taster_mode ?? null)}
                              </span>
                            )}
                          </p>
                          <p className="text-xl font-black tabular-nums text-[#b33a2e]">
                            {s.total}
                            <span className="text-xs font-bold text-stone-400 ml-1">
                              /{p?.taster_mode === 'amateur' ? 35 : 100}
                            </span>
                          </p>
                        </div>
                        {kindFlags.showAmateur && tags.length > 0 && (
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

        {section === 'encuesta' && (
          <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Encuestas de feedback
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Respuestas de «Ayúdanos a mejorar» enviadas por los catadores.
              </p>
            </div>
            {(view.feedback?.length ?? 0) === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-stone-500">
                Todavía no hay encuestas enviadas.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {(view.feedback ?? []).map((f) => (
                  <li key={f.id} className="px-5 py-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-black text-stone-900">{f.display_name}</p>
                      <p className="text-xs font-semibold text-stone-400 tabular-nums">
                        {new Date(f.created_at).toLocaleString('es-ES')}
                      </p>
                    </div>
                    {f.easy_use.trim() ? (
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                          ¿Te resultó fácil utilizar la aplicación?
                        </p>
                        <p className="mt-1 text-sm text-stone-700 whitespace-pre-wrap">
                          {f.easy_use.trim()}
                        </p>
                      </div>
                    ) : null}
                    {f.improve.trim() ? (
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                          ¿Qué cambiarías o mejorarías?
                        </p>
                        <p className="mt-1 text-sm text-stone-700 whitespace-pre-wrap">
                          {f.improve.trim()}
                        </p>
                      </div>
                    ) : null}
                    {f.missing.trim() ? (
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                          ¿Qué echas en falta?
                        </p>
                        <p className="mt-1 text-sm text-stone-700 whitespace-pre-wrap">
                          {f.missing.trim()}
                        </p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {section === 'clasificacion' && (
          <div
            className={`grid gap-5 ${
              kindFlags.showPro && kindFlags.showAmateur ? 'md:grid-cols-2' : ''
            }`}
          >
            {kindFlags.showPro &&
              (proRanking.length > 0 ? (
                <RankingCard
                  title={
                    kindFlags.isMixed
                      ? 'Clasificación profesionales'
                      : 'Clasificación'
                  }
                  ranking={proRanking}
                  max={100}
                />
              ) : (
                <EmptyCard
                  title={
                    kindFlags.isMixed
                      ? 'Clasificación profesionales'
                      : 'Clasificación'
                  }
                  text="Sin medias aún."
                />
              ))}
            {kindFlags.showAmateur &&
              (amateurRanking.length > 0 ? (
                <RankingCard
                  title={
                    kindFlags.isMixed
                      ? 'Clasificación aficionados'
                      : 'Clasificación'
                  }
                  ranking={amateurRanking}
                  max={35}
                />
              ) : (
                <EmptyCard
                  title={
                    kindFlags.isMixed
                      ? 'Clasificación aficionados'
                      : 'Clasificación'
                  }
                  text="Sin medias aún."
                />
              ))}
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
              <div className="space-y-5">
                <div className="flex justify-center">
                  <QrCode data={joinUrl} size={280} label="Escanear para unirse a la cata" />
                </div>
                <BigLinkCard
                  title="Unirse a la cata"
                  url={joinUrl}
                  copied={copied === 'join'}
                  onCopy={() => void copy(joinUrl, 'join')}
                />
                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={busy === 'join'}
                    onClick={() => void createOrRegenerateJoin(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 disabled:opacity-40"
                  >
                    <RefreshCw className="size-3.5" />
                    Invalidar y crear otro
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 px-5 py-8 text-center space-y-4">
                <p className="text-lg font-black text-stone-900">
                  {view.has_join_link
                    ? 'Enlace disponible en el servidor'
                    : 'Aún no hay enlace de grupo'}
                </p>
                <p className="text-sm text-stone-600 max-w-md mx-auto">
                  {view.has_join_link
                    ? joinRecoverable
                      ? 'Pulsa para mostrar el mismo enlace y QR en este móvil, sin invalidar el que ya compartiste.'
                      : 'Este enlace es antiguo y no se puede recuperar. Solo regenera si de verdad lo necesitas.'
                    : 'Crea el enlace de grupo para compartirlo o mostrar el QR.'}
                </p>
                <button
                  type="button"
                  disabled={busy === 'join'}
                  onClick={() => void recoverJoinLink()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-40"
                >
                  <Link2 className="size-4" />
                  {view.has_join_link
                    ? joinRecoverable
                      ? 'Mostrar enlace + QR'
                      : 'Intentar recuperar'
                    : 'Crear enlace + QR'}
                </button>
                {view.has_join_link && (
                  <button
                    type="button"
                    disabled={busy === 'join'}
                    onClick={() => void createOrRegenerateJoin(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 disabled:opacity-40"
                  >
                    <RefreshCw className="size-3.5" />
                    Invalidar y crear otro (riesgo)
                  </button>
                )}
              </div>
            )}

            {resultsUrl ? (
              <div className="space-y-5">
                <div className="flex justify-center">
                  <QrCode data={resultsUrl} size={220} label="Escanear para ver resultados" />
                </div>
                <BigLinkCard
                  title="Ver resultados"
                  url={resultsUrl}
                  copied={copied === 'results'}
                  onCopy={() => void copy(resultsUrl, 'results')}
                />
              </div>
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

function WineEditFields({
  form,
  setForm,
}: {
  form: {
    name: string
    winery: string
    variety: string
    vintage: string
    sheetKind: WineSheetKind
  }
  setForm: Dispatch<
    SetStateAction<{
      name: string
      winery: string
      variety: string
      vintage: string
      sheetKind: WineSheetKind
    }>
  >
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2 space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Tipo de ficha
        </span>
        <div className="flex flex-wrap gap-2">
          {(['tranquilo', 'espumoso'] as WineSheetKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setForm((f) => ({ ...f, sheetKind: kind }))}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border transition ${
                form.sheetKind === kind
                  ? 'border-brand bg-brand text-white'
                  : 'border-stone-200 bg-white text-stone-700'
              }`}
            >
              {SHEET_KIND_LABEL[kind]}
            </button>
          ))}
        </div>
      </div>
      <label className="block space-y-1 sm:col-span-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Nombre *
        </span>
        <input
          className="field"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="Nombre del vino"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Bodega
        </span>
        <input
          className="field"
          value={form.winery}
          onChange={(e) => setForm((f) => ({ ...f, winery: e.target.value }))}
          placeholder="Bodega"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Añada
        </span>
        <input
          className="field"
          value={form.vintage}
          onChange={(e) => setForm((f) => ({ ...f, vintage: e.target.value }))}
          placeholder="2023"
          inputMode="numeric"
        />
      </label>
      <label className="block space-y-1 sm:col-span-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Variedad
        </span>
        <input
          className="field"
          value={form.variety}
          onChange={(e) => setForm((f) => ({ ...f, variety: e.target.value }))}
          placeholder="Variedad"
        />
      </label>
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

function ProKpi({
  to,
  icon: Icon,
  tint,
  label,
  value,
  hint,
  bar,
}: {
  to: string
  icon: LucideIcon
  tint: string
  label: string
  value: number | string
  hint: string
  bar?: number
}) {
  return (
    <Link
      to={to}
      className="group block min-w-0 max-w-full rounded-2xl bg-white border border-stone-200/70 p-3.5 sm:p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-18px_rgb(26_67_46/0.25)] transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_34px_-18px_rgb(26_67_46/0.35)] active:scale-[0.99]"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <p className="min-w-0 text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.1em] text-stone-500 truncate">
          {label}
        </p>
        <span className={`grid size-8 sm:size-9 place-items-center rounded-xl shrink-0 ${tint}`}>
          <Icon className="size-4 sm:size-[18px]" />
        </span>
      </div>
      <p className="mt-2 text-3xl sm:text-4xl font-black tabular-nums tracking-tight text-stone-900">
        {value}
      </p>
      {bar != null ? (
        <div className="mt-2 min-w-0">
          <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
            <div className="h-full rounded-full bg-brand" style={{ width: `${bar}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-stone-500 break-words">{hint}</p>
        </div>
      ) : (
        <p className="mt-1 text-xs text-stone-500 break-words">{hint}</p>
      )}
    </Link>
  )
}

function ProSegment({ n, of, className }: { n: number; of: number; className: string }) {
  if (!of || n <= 0) return null
  return <div className={className} style={{ width: `${(n / of) * 100}%` }} />
}

function ProLegend({
  color,
  label,
  value,
}: {
  color: string
  label: string
  value: number
}) {
  return (
    <li className="flex items-center gap-2 px-1 py-1">
      <span className={`size-2.5 rounded-full ${color}`} />
      <span className="flex-1 text-stone-600">{label}</span>
      <span className="font-bold tabular-nums text-stone-900">{value}</span>
    </li>
  )
}

function ProQuickLink({
  to,
  icon: Icon,
  tint,
  label,
}: {
  to: string
  icon: LucideIcon
  tint: string
  label: string
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 min-w-0 hover:bg-[#faf9f6] transition-colors"
    >
      <span className={`grid size-9 place-items-center rounded-xl shrink-0 ${tint}`}>
        <Icon className="size-4" />
      </span>
      <span className="flex-1 min-w-0 text-sm font-bold text-stone-800 leading-snug break-words">
        {label}
      </span>
      <ChevronRight className="size-4 shrink-0 text-stone-300" />
    </Link>
  )
}

function SheetKindBadge({ kind }: { kind: WineSheetKind }) {
  const styles =
    kind === 'espumoso'
      ? 'bg-[#fff4d6] text-[#8a5a00] ring-[#f0d48a]'
      : 'bg-[#fbe7ec] text-[#8e2440] ring-[#f0c4cf]'
  return (
    <span
      className={`inline-flex items-center rounded-lg px-2.5 py-1 text-sm font-extrabold tracking-wide ring-1 ${styles}`}
    >
      {SHEET_KIND_LABEL[kind]}
    </span>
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
