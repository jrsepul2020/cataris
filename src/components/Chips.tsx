import { CheckCircle2, CircleDashed, Clock3 } from 'lucide-react'
import type { Medal } from '../types'
import { TOTAL_CRITERIA, medalLabel } from '../data/criteria'
import { STATUS_LABEL, type SampleStatus } from '../lib/useSampleRows'

const STATUS_STYLE: Record<SampleStatus, string> = {
  done: 'bg-brand-soft text-brand',
  progress: 'bg-[#fff1dc] text-[#b0650d]',
  todo: 'bg-stone-100 text-stone-500',
}

const STATUS_ICON = { done: CheckCircle2, progress: Clock3, todo: CircleDashed }

export function StatusChip({
  status,
  done,
  totalCriteria = TOTAL_CRITERIA,
  compact = false,
}: {
  status: SampleStatus
  done?: number
  totalCriteria?: number
  /** Solo icono (+ progreso si está en curso) */
  compact?: boolean
}) {
  const Icon = STATUS_ICON[status]
  const label =
    status === 'progress' && done != null
      ? `${done}/${totalCriteria}`
      : STATUS_LABEL[status]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold whitespace-nowrap tabular-nums ${STATUS_STYLE[status]}`}
      title={STATUS_LABEL[status]}
    >
      <Icon className="size-3.5 shrink-0" />
      {(!compact || status === 'progress') && <span>{label}</span>}
    </span>
  )
}

export const MEDAL_STYLE: Record<Medal, { chip: string; bar: string }> = {
  gran_oro: { chip: 'bg-amber-100 text-amber-800 ring-amber-300', bar: 'bg-amber-400' },
  oro: { chip: 'bg-yellow-100 text-yellow-800 ring-yellow-300', bar: 'bg-yellow-400' },
  plata: { chip: 'bg-slate-100 text-slate-700 ring-slate-300', bar: 'bg-slate-400' },
  sin_medalla: { chip: 'bg-stone-100 text-stone-500 ring-stone-200', bar: 'bg-stone-300' },
  pendiente: { chip: 'bg-stone-50 text-stone-400 ring-stone-200', bar: 'bg-stone-200' },
}

export function MedalChip({ medal }: { medal: Medal }) {
  if (medal === 'pendiente') return <span className="text-stone-300">—</span>
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ring-1 whitespace-nowrap ${MEDAL_STYLE[medal].chip}`}
    >
      {medalLabel(medal)}
    </span>
  )
}

export function ScoreValue({ total, className = '' }: { total: number; className?: string }) {
  return (
    <span
      className={`font-black tabular-nums ${total > 0 ? 'text-[#b33a2e]' : 'text-stone-300'} ${className}`}
    >
      {total > 0 ? total : '—'}
    </span>
  )
}
