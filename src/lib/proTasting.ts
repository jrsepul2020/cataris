import { supabase } from './supabase'
import type { Medal, ScoreMap } from '../types'
import type { AmateurScoreMap, AmateurTagId } from '../data/amateurCriteria'
import { amateurDone } from '../data/amateurCriteria'

export type TasterMode = 'pro' | 'amateur'
/** mixed = elige; pro = solo OIV; party = solo amateur guiada */
export type TastingKind = 'mixed' | 'pro' | 'party'

export interface ProWine {
  sample_id: string
  sort_order: number
  code: string | null
  name: string | null
  winery: string | null
  category: string | null
  variety: string | null
  vintage: string | null
}

export interface ProScore {
  sample_id: string
  criteria: ScoreMap | AmateurScoreMap | Record<string, number>
  total: number
  medal: Medal | string | null
  completed: boolean
  notes: string
  tags?: AmateurTagId[] | string[]
  updated_at?: string
}

export interface ProSession {
  participant_id: string
  display_name: string
  taster_mode: TasterMode | null
  tasting_kind?: TastingKind
  tasting_id: string
  tasting_name: string
  status: 'open' | 'closed'
  closed_at: string | null
  can_edit: boolean
  feedback_submitted?: boolean
  wines: ProWine[]
  scores: ProScore[]
}

export interface ProParticipantAdmin {
  id: string
  display_name: string
  sort_order: number
  taster_mode: TasterMode | null
  email?: string | null
  marketing_opt_in?: boolean
  revoked: boolean
  revoked_at: string | null
}

export interface ProFeedbackItem {
  id: string
  participant_id: string
  display_name: string
  easy_use: string
  improve: string
  missing: string
  created_at: string
}

export interface ProAdminView {
  tasting_id: string
  name: string
  status: 'open' | 'closed'
  closed_at: string | null
  created_at: string
  tasting_kind?: TastingKind
  /** Fecha del evento (YYYY-MM-DD) */
  tasting_date?: string | null
  /** Notas / comentarios del organizador */
  notes?: string | null
  has_join_link?: boolean
  wines: ProWine[]
  participants: ProParticipantAdmin[]
  scores: Array<ProScore & { participant_id: string }>
  /** Encuestas de experiencia enviadas por catadores */
  feedback?: ProFeedbackItem[]
}

export interface ProCreateResult {
  tasting_id: string
  name: string
  status: string
  tasting_kind: TastingKind
  tasting_date?: string | null
  notes?: string | null
  admin_token: string
  join_token: string | null
  open_join: boolean
  participants: Array<{
    id: string
    display_name: string
    sort_order: number
    access_token: string
  }>
  sample_ids: string[]
}

export interface ProJoinPeek {
  tasting_id: string
  tasting_name: string
  tasting_kind: TastingKind
  status: 'open' | 'closed'
  participant_count: number
  can_join: boolean
}

export interface ProJoinResult {
  participant_id: string
  display_name: string
  access_token: string
  tasting_id: string
  tasting_name: string
  tasting_kind: TastingKind
  taster_mode: TasterMode | null
}

export interface ProTastingListItem {
  tasting_id: string
  name: string
  status: 'open' | 'closed'
  tasting_kind?: TastingKind
  tasting_date?: string | null
  notes?: string | null
  created_at: string
  closed_at: string | null
  wine_count: number
  participant_count: number
  completed_scores: number
  pro_count: number
  amateur_count: number
}

/** Acceso al panel: enlace admin clásico o PIN + tasting_id (listado). */
export type ProAdminAuth =
  | { kind: 'token'; adminToken: string }
  | { kind: 'pin'; pin: string; tastingId: string }

function rpcError(error: { message: string } | null): never {
  const msg = error?.message ?? 'Error desconocido'
  const code = msg.match(
    /TOKEN_INVALID|TOKEN_REVOKED|TASTING_CLOSED|SAMPLE_NOT_IN_TASTING|ADMIN_TOKEN_INVALID|PIN_INVALID|PIN_REQUIRED|BOOTSTRAP_INVALID|BOOTSTRAP_REQUIRED|SAMPLES_NOT_FOUND|PARTICIPANT_NOT_FOUND|PARTICIPANTS_REQUIRED|MODE_INVALID|MODE_LOCKED|MODE_REQUIRED|TAGS_INVALID|TASTING_NOT_FOUND|FEEDBACK_EMPTY|RESULTS_TOKEN_INVALID|JOIN_TOKEN_INVALID|KIND_INVALID|NAME_INVALID|WINE_LIMIT|WINE_MIN/,
  )?.[0]
  throw new Error(code ?? msg)
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase no configurado')
  const { data, error } = await supabase.rpc(name, args)
  if (error) rpcError(error)
  return data as T
}

export function scoreForWine(session: ProSession, sampleId: string): ProScore | undefined {
  return session.scores.find((s) => s.sample_id === sampleId)
}

export type WineEvalStatus = 'todo' | 'progress' | 'done'

export function wineStatus(session: ProSession, sampleId: string): WineEvalStatus {
  const sc = scoreForWine(session, sampleId)
  if (!sc) return 'todo'
  if (sc.completed) return 'done'
  if (session.taster_mode === 'amateur') {
    const n = amateurDone(sc.criteria as AmateurScoreMap)
    const tags = sc.tags?.length ?? 0
    return n > 0 || tags > 0 ? 'progress' : 'todo'
  }
  const n = Object.keys(sc.criteria ?? {}).length
  return n > 0 ? 'progress' : 'todo'
}

export function nextPendingWineId(session: ProSession): string | null {
  const sorted = [...session.wines].sort((a, b) => a.sort_order - b.sort_order)
  for (const w of sorted) {
    if (wineStatus(session, w.sample_id) !== 'done') return w.sample_id
  }
  return null
}

export function wineLabel(w: Pick<ProWine, 'name' | 'code'>): string {
  return w.name?.trim() || (w.code ? `Muestra ${w.code}` : 'Vino sin nombre')
}

export const proApi = {
  createTasting(input: {
    pin: string
    name: string
    sampleIds: string[]
    participantNames?: string[]
    tastingKind?: TastingKind
    openJoin?: boolean
    tastingDate?: string | null
    notes?: string | null
  }) {
    return rpc<ProCreateResult>('pro_create_tasting', {
      p_pin: input.pin,
      p_name: input.name,
      p_sample_ids: input.sampleIds,
      p_participant_names: input.participantNames ?? [],
      p_tasting_kind: input.tastingKind ?? 'mixed',
      p_open_join: input.openJoin ?? true,
      p_tasting_date: input.tastingDate ?? null,
      p_notes: input.notes ?? null,
    })
  },

  peekJoin(joinToken: string) {
    return rpc<ProJoinPeek>('pro_peek_join', { p_join_token: joinToken })
  },

  joinTasting(
    joinToken: string,
    displayName: string,
    opts?: { email?: string; marketingOptIn?: boolean },
  ) {
    return rpc<ProJoinResult>('pro_join_tasting', {
      p_join_token: joinToken,
      p_display_name: displayName,
      p_email: opts?.email?.trim() ? opts.email.trim() : null,
      p_marketing_opt_in: !!opts?.marketingOptIn,
    })
  },

  openSession(token: string) {
    return rpc<ProSession>('pro_open_session', { p_token: token })
  },

  setTasterMode(token: string, mode: TasterMode) {
    return rpc<{ participant_id: string; display_name: string; taster_mode: TasterMode }>(
      'pro_set_taster_mode',
      { p_token: token, p_mode: mode },
    )
  },

  submitFeedback(input: {
    token: string
    easyUse: string
    improve: string
    missing: string
  }) {
    return rpc<{ ok: boolean; feedback_id: string; participant_id: string }>(
      'pro_submit_feedback',
      {
        p_token: input.token,
        p_easy_use: input.easyUse,
        p_improve: input.improve,
        p_missing: input.missing,
      },
    )
  },

  upsertScore(input: {
    token: string
    sampleId: string
    criteria: ScoreMap | AmateurScoreMap | Record<string, number>
    notes: string
    total: number
    medal: string
    completed: boolean
    tags?: AmateurTagId[] | string[]
  }) {
    return rpc<ProScore>('pro_upsert_score', {
      p_token: input.token,
      p_sample_id: input.sampleId,
      p_criteria: input.criteria,
      p_notes: input.notes,
      p_total: input.total,
      p_medal: input.medal,
      p_completed: input.completed,
      p_tags: input.tags ?? [],
    })
  },

  listTastings(pin: string) {
    return rpc<{ tastings: ProTastingListItem[] }>('pro_list_tastings', { p_pin: pin })
  },

  adminOpen(adminToken: string) {
    return rpc<ProAdminView>('pro_admin_open', { p_admin_token: adminToken })
  },

  adminOpenByPin(pin: string, tastingId: string) {
    return rpc<ProAdminView>('pro_admin_open_by_pin', {
      p_pin: pin,
      p_tasting_id: tastingId,
    })
  },

  adminOpenWith(auth: ProAdminAuth) {
    return auth.kind === 'token'
      ? this.adminOpen(auth.adminToken)
      : this.adminOpenByPin(auth.pin, auth.tastingId)
  },

  revokeParticipant(auth: ProAdminAuth, participantId: string) {
    if (auth.kind === 'token') {
      return rpc<{ participant_id: string; revoked: boolean }>(
        'pro_admin_revoke_participant',
        { p_admin_token: auth.adminToken, p_participant_id: participantId },
      )
    }
    return rpc<{ participant_id: string; revoked: boolean }>(
      'pro_admin_revoke_participant_by_pin',
      {
        p_pin: auth.pin,
        p_tasting_id: auth.tastingId,
        p_participant_id: participantId,
      },
    )
  },

  issueLink(auth: ProAdminAuth, participantId: string) {
    if (auth.kind === 'token') {
      return rpc<{
        participant_id: string
        display_name: string
        access_token: string
        revoked: boolean
      }>('pro_admin_issue_participant_link', {
        p_admin_token: auth.adminToken,
        p_participant_id: participantId,
      })
    }
    return rpc<{
      participant_id: string
      display_name: string
      access_token: string
      revoked: boolean
    }>('pro_admin_issue_participant_link_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
      p_participant_id: participantId,
    })
  },

  closeTasting(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{ tasting_id: string; status: string; closed_at: string | null }>(
        'pro_close_tasting',
        { p_admin_token: auth.adminToken },
      )
    }
    return rpc<{ tasting_id: string; status: string; closed_at: string | null }>(
      'pro_close_tasting_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId },
    )
  },

  reopenTasting(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{ tasting_id: string; status: string; closed_at: string | null }>(
        'pro_reopen_tasting',
        { p_admin_token: auth.adminToken },
      )
    }
    return rpc<{ tasting_id: string; status: string; closed_at: string | null }>(
      'pro_reopen_tasting_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId },
    )
  },

  deleteTasting(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{ ok: boolean; tasting_id: string; name: string }>(
        'pro_delete_tasting',
        { p_admin_token: auth.adminToken },
      )
    }
    return rpc<{ ok: boolean; tasting_id: string; name: string }>(
      'pro_delete_tasting_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId },
    )
  },

  updateTasting(
    auth: ProAdminAuth,
    data: {
      name: string
      tastingKind?: TastingKind | null
      tastingDate?: string | null
      notes?: string | null
    },
  ) {
    if (auth.kind === 'token') {
      return rpc<{
        tasting_id: string
        name: string
        tasting_kind: TastingKind
        tasting_date: string | null
        notes: string
        status: string
      }>('pro_admin_update_tasting', {
        p_admin_token: auth.adminToken,
        p_name: data.name,
        p_tasting_kind: data.tastingKind ?? null,
        p_tasting_date: data.tastingDate ?? null,
        p_notes: data.notes ?? null,
      })
    }
    return rpc<{
      tasting_id: string
      name: string
      tasting_kind: TastingKind
      tasting_date: string | null
      notes: string
      status: string
    }>('pro_admin_update_tasting_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
      p_name: data.name,
      p_tasting_kind: data.tastingKind ?? null,
      p_tasting_date: data.tastingDate ?? null,
      p_notes: data.notes ?? null,
    })
  },

  addParticipant(auth: ProAdminAuth, displayName: string) {
    if (auth.kind === 'token') {
      return rpc<{
        participant_id: string
        display_name: string
        sort_order: number
        access_token: string
        revoked: boolean
      }>('pro_admin_add_participant', {
        p_admin_token: auth.adminToken,
        p_display_name: displayName,
      })
    }
    return rpc<{
      participant_id: string
      display_name: string
      sort_order: number
      access_token: string
      revoked: boolean
    }>('pro_admin_add_participant_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
      p_display_name: displayName,
    })
  },

  issueAdminLink(pin: string, tastingId: string) {
    return rpc<{ tasting_id: string; name: string; admin_token: string }>(
      'pro_admin_issue_admin_link_by_pin',
      { p_pin: pin, p_tasting_id: tastingId },
    )
  },

  issueJoinLink(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{ tasting_id: string; name: string; join_token: string }>(
        'pro_admin_issue_join_link',
        { p_admin_token: auth.adminToken },
      )
    }
    return rpc<{ tasting_id: string; name: string; join_token: string }>(
      'pro_admin_issue_join_link_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId },
    )
  },

  /** Recupera el enlace de grupo actual sin invalidarlo. */
  getJoinLink(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{
        tasting_id: string
        name: string
        has_join_link: boolean
        join_token: string | null
        recoverable: boolean
      }>('pro_admin_get_join_link', { p_admin_token: auth.adminToken })
    }
    return rpc<{
      tasting_id: string
      name: string
      has_join_link: boolean
      join_token: string | null
      recoverable: boolean
    }>('pro_admin_get_join_link_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
    })
  },

  updateTastingWine(
    auth: ProAdminAuth,
    sampleId: string,
    data: {
      name: string
      winery?: string | null
      category?: string | null
      variety?: string | null
      vintage?: string | null
    },
  ) {
    const payload = {
      p_sample_id: sampleId,
      p_name: data.name,
      p_winery: data.winery ?? null,
      p_category: data.category ?? null,
      p_variety: data.variety ?? null,
      p_vintage: data.vintage ?? null,
    }
    if (auth.kind === 'token') {
      return rpc<{
        sample_id: string
        name: string | null
        winery: string | null
        category: string | null
        variety: string | null
        vintage: string | null
      }>('pro_admin_update_tasting_wine', {
        p_admin_token: auth.adminToken,
        ...payload,
      })
    }
    return rpc<{
      sample_id: string
      name: string | null
      winery: string | null
      category: string | null
      variety: string | null
      vintage: string | null
    }>('pro_admin_update_tasting_wine_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
      ...payload,
    })
  },

  addTastingWine(
    auth: ProAdminAuth,
    data: {
      name: string
      winery?: string | null
      category?: string | null
      variety?: string | null
      vintage?: string | null
    },
  ) {
    const payload = {
      p_name: data.name,
      p_winery: data.winery ?? null,
      p_category: data.category ?? null,
      p_variety: data.variety ?? null,
      p_vintage: data.vintage ?? null,
    }
    if (auth.kind === 'token') {
      return rpc<{
        sample_id: string
        sort_order: number
        name: string | null
        winery: string | null
        category: string | null
        variety: string | null
        vintage: string | null
        wine_count: number
      }>('pro_admin_add_tasting_wine', {
        p_admin_token: auth.adminToken,
        ...payload,
      })
    }
    return rpc<{
      sample_id: string
      sort_order: number
      name: string | null
      winery: string | null
      category: string | null
      variety: string | null
      vintage: string | null
      wine_count: number
    }>('pro_admin_add_tasting_wine_by_pin', {
      p_pin: auth.pin,
      p_tasting_id: auth.tastingId,
      ...payload,
    })
  },

  removeTastingWine(auth: ProAdminAuth, sampleId: string) {
    if (auth.kind === 'token') {
      return rpc<{ ok: boolean; sample_id: string; wine_count: number }>(
        'pro_admin_remove_tasting_wine',
        { p_admin_token: auth.adminToken, p_sample_id: sampleId },
      )
    }
    return rpc<{ ok: boolean; sample_id: string; wine_count: number }>(
      'pro_admin_remove_tasting_wine_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId, p_sample_id: sampleId },
    )
  },

  issueResultsLink(auth: ProAdminAuth) {
    if (auth.kind === 'token') {
      return rpc<{ tasting_id: string; name: string; results_token: string }>(
        'pro_admin_issue_results_link',
        { p_admin_token: auth.adminToken },
      )
    }
    return rpc<{ tasting_id: string; name: string; results_token: string }>(
      'pro_admin_issue_results_link_by_pin',
      { p_pin: auth.pin, p_tasting_id: auth.tastingId },
    )
  },

  openResults(resultsToken: string) {
    return rpc<ProAdminView>('pro_open_results', { p_token: resultsToken })
  },

  setAdminPin(oldPin: string, newPin: string) {
    return rpc<{ ok: boolean }>('pro_set_admin_pin', {
      p_old_pin: oldPin,
      p_new_pin: newPin,
    })
  },

  verifyPin(pin: string) {
    return rpc<{ ok: boolean }>('pro_verify_pin', { p_pin: pin })
  },
}

function appOrigin(): string {
  const origin = window.location.origin
  try {
    const u = new URL(origin)
    const local =
      u.hostname === 'localhost' ||
      u.hostname === '127.0.0.1' ||
      u.hostname.endsWith('.local')
    if (!local && u.protocol === 'http:') u.protocol = 'https:'
    return u.origin
  } catch {
    return origin
  }
}

export function participantLink(token: string): string {
  return `${appOrigin()}/cata/${token}`
}

export function adminLink(token: string): string {
  return `${appOrigin()}/pro/admin/${token}`
}

export function gestionPath(tastingId: string, section?: string): string {
  const base = `/pro/gestion/${tastingId}`
  return section ? `${base}/${section}` : base
}

export function adminPath(adminToken: string, section?: string): string {
  const base = `/pro/admin/${adminToken}`
  return section ? `${base}/${section}` : base
}

export function adminInformePath(auth: {
  kind: 'token' | 'pin'
  adminToken?: string
  tastingId?: string
}): string {
  if (auth.kind === 'token' && auth.adminToken) {
    return `/pro/admin/${auth.adminToken}/informe`
  }
  return `/pro/gestion/${auth.tastingId}/informe`
}

export function adminInformeLink(auth: {
  kind: 'token' | 'pin'
  adminToken?: string
  tastingId?: string
}): string {
  return `${appOrigin()}${adminInformePath(auth)}`
}

export function tasterInformePath(token: string): string {
  return `/cata/${token}/informe`
}

export function resultsLink(token: string): string {
  return `${appOrigin()}/resultados/${token}`
}

export function joinLink(token: string): string {
  return `${appOrigin()}/unirse/${token}`
}

export function tastingKindLabel(kind: TastingKind | null | undefined): string {
  if (kind === 'pro') return 'Profesional'
  if (kind === 'party') return 'Party'
  return 'Mixta'
}

/** Qué superficies mostrar según el tipo de cata privada. */
export function tastingKindFlags(kind: TastingKind | null | undefined) {
  const k = kind ?? 'mixed'
  return {
    kind: k as TastingKind,
    showPro: k === 'mixed' || k === 'pro',
    showAmateur: k === 'mixed' || k === 'party',
    isMixed: k === 'mixed',
  }
}

/** Fecha ISO YYYY-MM-DD del día local actual. */
export function todayIsoDate(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Formatea tasting_date (YYYY-MM-DD) sin desfase de zona horaria. */
export function formatTastingDate(date: string | null | undefined): string {
  if (!date) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  const d = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(date)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export type ProAdminSection =
  | 'catadores'
  | 'vinos'
  | 'comparativa'
  | 'amateur'
  | 'notas'
  | 'clasificacion'
  | 'ruleta'
  | 'enlace'
  | 'encuesta'

/** Máximo de vinos por cata privada */
export const PRO_MAX_WINES = 5
