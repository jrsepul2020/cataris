import type { Medal } from '../types'
import { medalLabel } from '../data/criteria'

const STYLES: Record<
  Medal,
  { ring: string; fill: string; text: string; icon: string }
> = {
  gran_oro: {
    ring: 'border-amber-400',
    fill: 'bg-amber-50',
    text: 'text-amber-700',
    icon: '★',
  },
  oro: {
    ring: 'border-yellow-400',
    fill: 'bg-yellow-50',
    text: 'text-yellow-700',
    icon: '●',
  },
  plata: {
    ring: 'border-slate-400',
    fill: 'bg-slate-50',
    text: 'text-slate-600',
    icon: '●',
  },
  bronce: {
    ring: 'border-orange-400',
    fill: 'bg-orange-50',
    text: 'text-orange-700',
    icon: '●',
  },
  sin_medalla: {
    ring: 'border-dashed border-stone-300',
    fill: 'bg-stone-50',
    text: 'text-stone-500',
    icon: '○',
  },
  pendiente: {
    ring: 'border-dashed border-emerald-300',
    fill: 'bg-emerald-50/50',
    text: 'text-emerald-700',
    icon: '☘',
  },
}

export function MedalBadge({
  medal,
  compact = false,
  inline = false,
}: {
  medal: Medal
  compact?: boolean
  inline?: boolean
}) {
  const s = STYLES[medal]
  if (inline) {
    return (
      <div
        className={`shrink-0 flex items-center justify-center size-10 rounded-full border-2 text-base ${s.ring} ${s.fill}`}
        title={medalLabel(medal)}
        aria-label={medalLabel(medal)}
      >
        <span className={s.text}>{s.icon}</span>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div
        className={`flex items-center justify-center rounded-full border-2 ${s.ring} ${s.fill} ${
          compact ? 'size-12 text-lg' : 'size-16 sm:size-[4.5rem] text-2xl'
        }`}
        aria-hidden
      >
        <span className={s.text}>{s.icon}</span>
      </div>
      <span
        className={`uppercase tracking-wide font-semibold text-center leading-tight ${s.text} ${
          compact ? 'text-[9px] max-w-16' : 'text-[10px] sm:text-[11px] max-w-20'
        }`}
      >
        {medalLabel(medal)}
      </span>
    </div>
  )
}
