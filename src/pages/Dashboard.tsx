import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  ChevronRight,
  ClipboardList,
  Grape,
  ListChecks,
  PlusCircle,
  Settings,
  Wine,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { AppLogo } from '../components/AppLogo'
import type { Medal } from '../types'
import { Card, PageBody, PageHeader } from '../components/PageHeader'
import { MEDAL_STYLE, MedalChip, ScoreValue, StatusChip } from '../components/Chips'
import { formatDate, useSampleRows, wineName } from '../lib/useSampleRows'
import { medalLabel } from '../data/criteria'

const MEDAL_ORDER: Medal[] = ['gran_oro', 'oro', 'plata', 'sin_medalla']

const todayFmt = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function Dashboard() {
  const { settings, demoMode } = useApp()
  const rows = useSampleRows()

  const completed = rows.filter((r) => r.status === 'done')
  const inProgress = rows.filter((r) => r.status === 'progress')
  const todo = rows.filter((r) => r.status === 'todo')
  const pct = rows.length ? Math.round((completed.length / rows.length) * 100) : 0
  const avg = completed.length
    ? (completed.reduce((s, r) => s + r.total, 0) / completed.length).toLocaleString('es-ES', {
        maximumFractionDigits: 1,
      })
    : null
  const best = completed.reduce<number | null>((m, r) => (m == null || r.total > m ? r.total : m), null)
  const next = inProgress[0] ?? todo[0]
  const recent = rows
    .filter((r) => r.tastedAt)
    .sort((a, b) => (b.tastedAt ?? '').localeCompare(a.tastedAt ?? ''))
    .slice(0, 5)
  const today = todayFmt.format(new Date())

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2 min-w-0">
            <AppLogo logo={settings.logo} className="size-7 rounded-lg! lg:hidden" />
            <span className="truncate">{settings.appName}</span>
          </span>
        }
        title="Panel de cata"
        subtitle={today.charAt(0).toUpperCase() + today.slice(1)}
        actions={
          <Link
            to={next ? `/ficha?muestra=${next.sample.id}` : '/ficha'}
            className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand shadow-lg shadow-black/15 hover:bg-brand-soft transition"
          >
            <ClipboardList className="size-4" />
            {next ? (next.status === 'progress' ? 'Continuar cata' : 'Empezar cata') : 'Abrir ficha'}
          </Link>
        }
      />

      <PageBody>
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Kpi
            to="/muestras"
            icon={Grape}
            tint="bg-[#f1eafa] text-[#6b3fa0]"
            label="Muestras"
            value={rows.length}
            hint="registradas"
          />
          <Kpi
            to="/catas?estado=done"
            icon={ListChecks}
            tint="bg-brand-soft text-brand"
            label="Completadas"
            value={completed.length}
            hint={`${pct}% de la sesión`}
            bar={pct}
          />
          <Kpi
            to={`/muestras?estado=${inProgress.length ? 'progress' : 'todo'}`}
            icon={ClipboardList}
            tint="bg-[#fff1dc] text-[#b0650d]"
            label="Pendientes"
            value={inProgress.length + todo.length}
            hint={inProgress.length ? `${inProgress.length} en curso` : 'ninguna en curso'}
          />
          <Kpi
            to="/catas"
            icon={Award}
            tint="bg-[#fbe7ec] text-[#8e2440]"
            label="Media"
            value={avg ?? '—'}
            hint={best != null ? `máxima ${best}` : 'sin fichas completas'}
          />
        </div>

        <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-5 sm:space-y-6">
            {/* Próxima muestra */}
            {next ? (
              <Link
                to={`/ficha?muestra=${next.sample.id}`}
                className="group flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#8e2440] to-[#6a1a30] p-4 sm:p-5 text-white shadow-[0_14px_34px_-18px_rgb(92_21_40/0.8)] transition hover:-translate-y-0.5"
              >
                <span className="hidden sm:grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
                  <Wine className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#f7c9d4]">
                    {next.status === 'progress'
                      ? `Continuar · ${next.done}/${next.totalCriteria} criterios`
                      : 'Siguiente muestra'}
                  </p>
                  <p className="mt-0.5 text-lg sm:text-xl font-black truncate">{wineName(next.sample)}</p>
                  <p className="text-sm text-[#f7c9d4] truncate">
                    {[next.sample.winery, next.sample.category].filter(Boolean).join(' · ') ||
                      'Bodega sin indicar'}
                  </p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#8e2440] transition group-hover:translate-x-0.5">
                  <ArrowRight className="size-5" />
                </span>
              </Link>
            ) : (
              rows.length > 0 && (
                <div className="rounded-2xl bg-brand-soft border border-brand-muted p-5 text-brand font-bold">
                  Todas las muestras están puntuadas.
                </div>
              )
            )}

            {/* Últimas catas */}
            <Card
              title="Últimas catas"
              action={
                <Link to="/catas" className="text-sm font-bold text-brand hover:underline">
                  Ver todas
                </Link>
              }
            >
              {recent.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-stone-500">
                  Todavía no se ha puntuado ninguna muestra.
                </p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {recent.map((r) => (
                    <li key={r.sample.id}>
                      <Link
                        to={`/ficha?muestra=${r.sample.id}`}
                        className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-[#faf9f6] transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-stone-900 truncate">{wineName(r.sample)}</p>
                          <p className="text-xs text-stone-500 truncate">
                            {[r.sample.winery, formatDate(r.tastedAt)].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        {r.status === 'done' ? (
                          settings.showMedal && (
                            <span className="hidden sm:inline">
                              <MedalChip medal={r.medal} />
                            </span>
                          )
                        ) : (
                          <StatusChip
                            status={r.status}
                            done={r.done}
                            totalCriteria={r.totalCriteria}
                          />
                        )}
                        <ScoreValue total={r.total} className="w-10 text-right text-xl" />
                        <ChevronRight className="size-4 shrink-0 text-stone-300" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="space-y-5 sm:space-y-6">
            {/* Estado de la sesión */}
            <Card
              title="Estado de la sesión"
              bodyClassName="p-4 sm:p-5"
              action={
                <Link to="/muestras" className="text-sm font-bold text-brand hover:underline">
                  Ver muestras
                </Link>
              }
            >
              <div className="flex h-3 rounded-full overflow-hidden bg-stone-100">
                <Segment n={completed.length} of={rows.length} className="bg-brand" />
                <Segment n={inProgress.length} of={rows.length} className="bg-[#f0a43a]" />
              </div>
              <ul className="mt-3 -mx-2 text-sm">
                <Legend to="/muestras?estado=done" color="bg-brand" label="Completadas" value={completed.length} />
                <Legend to="/muestras?estado=progress" color="bg-[#f0a43a]" label="En curso" value={inProgress.length} />
                <Legend to="/muestras?estado=todo" color="bg-stone-200" label="Sin empezar" value={todo.length} />
              </ul>
            </Card>

            {settings.showMedal && (
              <Card
                title="Medallas"
                bodyClassName="p-4 sm:p-5 space-y-3"
                action={
                  <Link to="/catas?estado=done" className="text-sm font-bold text-brand hover:underline">
                    Ver catas
                  </Link>
                }
              >
                {MEDAL_ORDER.map((m) => {
                  const n = completed.filter((r) => r.medal === m).length
                  const w = completed.length ? (n / completed.length) * 100 : 0
                  return (
                    <div key={m} className="flex items-center gap-3 text-sm">
                      <span className="w-24 shrink-0 font-semibold text-stone-600">{medalLabel(m)}</span>
                      <div className="flex-1 h-2 rounded-full bg-stone-100 overflow-hidden">
                        <div className={`h-full rounded-full ${MEDAL_STYLE[m].bar}`} style={{ width: `${w}%` }} />
                      </div>
                      <span className="w-5 text-right font-bold tabular-nums text-stone-800">{n}</span>
                    </div>
                  )
                })}
              </Card>
            )}

            <Card title="Accesos" bodyClassName="p-2">
              <QuickLink to="/registrar" icon={PlusCircle} tint="bg-[#fbe7ec] text-[#8e2440]" label="Registrar muestra" />
              <QuickLink to="/muestras" icon={Grape} tint="bg-[#f1eafa] text-[#6b3fa0]" label="Listado de muestras" />
              <QuickLink to="/configuracion" icon={Settings} tint="bg-[#e6eef8] text-[#2f5d8c]" label="Configuración" />
            </Card>
          </div>
        </div>

        {demoMode && (
          <p className="mx-auto max-w-md rounded-xl bg-[#fff1dc] px-4 py-3 text-center text-xs leading-relaxed text-[#8a5410]">
            Modo local: los datos se guardan solo en este dispositivo.
          </p>
        )}
      </PageBody>
    </div>
  )
}

function Kpi({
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
      className="group block rounded-2xl bg-white border border-stone-200/70 p-4 sm:p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-18px_rgb(26_67_46/0.25)] transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_34px_-18px_rgb(26_67_46/0.35)] active:scale-[0.99]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.12em] text-stone-500">
          {label}
        </p>
        <span className={`grid size-8 sm:size-9 place-items-center rounded-xl ${tint}`}>
          <Icon className="size-4 sm:size-[18px]" />
        </span>
      </div>
      <p className="mt-2 text-3xl sm:text-4xl font-black tabular-nums tracking-tight text-stone-900">
        {value}
      </p>
      {bar != null ? (
        <div className="mt-2">
          <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
            <div className="h-full rounded-full bg-brand" style={{ width: `${bar}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-stone-500">{hint}</p>
        </div>
      ) : (
        <p className="mt-1 text-xs text-stone-500">{hint}</p>
      )}
    </Link>
  )
}

function Segment({ n, of, className }: { n: number; of: number; className: string }) {
  if (!of || !n) return null
  return <div className={className} style={{ width: `${(n / of) * 100}%` }} />
}

function Legend({
  to,
  color,
  label,
  value,
}: {
  to: string
  color: string
  label: string
  value: number
}) {
  return (
    <li>
      <Link
        to={to}
        className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[#f6f4ef] transition-colors"
      >
        <span className={`size-2.5 rounded-full ${color}`} />
        <span className="flex-1 text-stone-600">{label}</span>
        <span className="font-bold tabular-nums text-stone-900">{value}</span>
        <ChevronRight className="size-3.5 text-stone-300" />
      </Link>
    </li>
  )
}

function QuickLink({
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
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-[#f6f4ef] transition-colors"
    >
      <span className={`grid size-9 place-items-center rounded-xl ${tint}`}>
        <Icon className="size-[18px]" />
      </span>
      <span className="flex-1 text-sm font-bold text-stone-800">{label}</span>
      <ChevronRight className="size-4 text-stone-300" />
    </Link>
  )
}
