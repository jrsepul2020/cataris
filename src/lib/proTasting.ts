import { supabase } from './supabase'
import type { Medal, ScoreMap } from '../types'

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
  criteria: ScoreMap
  total: number
  medal: Medal | string | null
  completed: boolean
  notes: string
  updated_at?: string
}

export interface ProSession {
  participant_id: string
  display_name: string
  tasting_id: string
  tasting_name: string
  status: 'open' | 'closed'
  closed_at: string | null
  can_edit: boolean
  wines: ProWine[]
  scores: ProScore[]
}

export interface ProParticipantAdmin {
  id: string
  display_name: string
  sort_order: number
  revoked: boolean
  revoked_at: string | null
}

export interface ProAdminView {
  tasting_id: string
  name: string
  status: 'open' | 'closed'
  closed_at: string | null
  created_at: string
  wines: ProWine[]
  participants: ProParticipantAdmin[]
  scores: Array<ProScore & { participant_id: string }>
}

export interface ProCreateResult {
  tasting_id: string
  name: string
  status: string
  admin_token: string
  participants: Array<{
    id: string
    display_name: string
    sort_order: number
    access_token: string
  }>
  sample_ids: string[]
}

function rpcError(error: { message: string } | null): never {
  const msg = error?.message ?? 'Error desconocido'
  const code = msg.match(/TOKEN_INVALID|TOKEN_REVOKED|TASTING_CLOSED|SAMPLE_NOT_IN_TASTING|ADMIN_TOKEN_INVALID|PIN_INVALID|PIN_REQUIRED|BOOTSTRAP_INVALID|BOOTSTRAP_REQUIRED|SAMPLES_NOT_FOUND|PARTICIPANT_NOT_FOUND|PARTICIPANTS_REQUIRED/)?.[0]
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
    participantNames: string[]
  }) {
    return rpc<ProCreateResult>('pro_create_tasting', {
      p_pin: input.pin,
      p_name: input.name,
      p_sample_ids: input.sampleIds,
      p_participant_names: input.participantNames,
    })
  },

  openSession(token: string) {
    return rpc<ProSession>('pro_open_session', { p_token: token })
  },

  upsertScore(input: {
    token: string
    sampleId: string
    criteria: ScoreMap
    notes: string
    total: number
    medal: string
    completed: boolean
  }) {
    return rpc<ProScore>('pro_upsert_score', {
      p_token: input.token,
      p_sample_id: input.sampleId,
      p_criteria: input.criteria,
      p_notes: input.notes,
      p_total: input.total,
      p_medal: input.medal,
      p_completed: input.completed,
    })
  },

  adminOpen(adminToken: string) {
    return rpc<ProAdminView>('pro_admin_open', { p_admin_token: adminToken })
  },

  revokeParticipant(adminToken: string, participantId: string) {
    return rpc<{ participant_id: string; revoked: boolean }>(
      'pro_admin_revoke_participant',
      { p_admin_token: adminToken, p_participant_id: participantId },
    )
  },

  issueLink(adminToken: string, participantId: string) {
    return rpc<{
      participant_id: string
      display_name: string
      access_token: string
      revoked: boolean
    }>('pro_admin_issue_participant_link', {
      p_admin_token: adminToken,
      p_participant_id: participantId,
    })
  },

  closeTasting(adminToken: string) {
    return rpc<{ tasting_id: string; status: string; closed_at: string }>(
      'pro_close_tasting',
      { p_admin_token: adminToken },
    )
  },

  addParticipant(adminToken: string, displayName: string) {
    return rpc<{
      participant_id: string
      display_name: string
      sort_order: number
      access_token: string
      revoked: boolean
    }>('pro_admin_add_participant', {
      p_admin_token: adminToken,
      p_display_name: displayName,
    })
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

export function participantLink(token: string): string {
  return `${window.location.origin}/cata/${token}`
}

export function adminLink(token: string): string {
  return `${window.location.origin}/pro/admin/${token}`
}
