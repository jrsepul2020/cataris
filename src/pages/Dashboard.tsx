import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  ClipboardList,
  Clock3,
  Grape,
  PlusCircle,
  Settings,
  Wine,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { TOTAL_CRITERIA, calcCompleted, calcTotal } from '../data/criteria'
import type { Sample } from '../types'

type Status = 'done' | 'progress' | 'todo'

export function Dashboard() {
  const { samples, getScoreForSample, demoMode } = useApp()

  const rows = samples.map((sample) => {
    const criteria = getScoreForSample(sample.id)?.criteria ?? {}
    const done = calcCompleted(criteria)
    const status: Status =
      done === TOTAL_CRITERIA ? 'done' : done > 0 ? 'progress' : 'todo'
    return { sample, done, total: calcTotal(criteria), status }
  })

  const completed = rows.filter((r) => r.status === 'done').length
  const pending = rows.length - completed
  const pct = rows.length === 0 ? 0 : Math.round((completed / rows.length) * 100)
  const next = rows.find((r) => r.status === 'progress') ?? rows.find((r) => r.status === 'todo')

  return (
    <div className="min-h-full bg-[#f6f4ef]">
      {/* —— Cabecera —— */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#1f5038] via-[#1a432e] to-[#12301f] text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-[#7fe0a4]/10" />
        <div className="pointer-events-none absolute right-24 -bottom-24 size-56 rounded-full bg-[#c99a3c]/15" />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-20 sm:pt-12 sm:pb-24 flex items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="lg:hidden inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.18em] uppercase text-[#cdebd8]">
              <Wine className="size-3.5" /> CATARIS
            </p>
            <h1 className="mt-4 lg:mt-0 text-4xl sm:text-5xl font-black tracking-tight">
              Panel de cata
            </h1>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#cdebd8]/85">
              Registra las muestras, puntúa cada vino en su ficha y sigue el avance de la sesión.
            </p>
          </div>

          <ProgressRing pct={pct} completed={completed} total={rows.length} />
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-8 -mt-12 sm:-mt-14 pb-10 space-y-8">
        {/* —— Acción principal + indicadores —— */}
        <section className="grid gap-4 lg:grid-cols-5">
          <NextSampleCard next={next?.sample} done={next?.done ?? 0} allDone={rows.length > 0 && !next} />

          <div className="lg:col-span-2 grid grid-cols-3 lg:grid-cols-1 gap-3">
            <StatTile
              icon={Grape}
              label="Registradas"
              value={rows.length}
              tint="bg-[#f3ecfb] text-[#6b3fa0]"
            />
            <StatTile
              icon={CheckCircle2}
              label="Completadas"
              value={completed}
              tint="bg-[#e3f5ea] text-[#1f7a4a]"
            />
            <StatTile
              icon={Clock3}
              label="Pendientes"
              value={pending}
              tint="bg-[#fff1dc] text-[#b0650d]"
            />
          </div>
        </section>

        {/* —— Accesos —— */}
        <section>
          <SectionTitle title="Accesos rápidos" />
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
            <ShortcutCard
              to="/ficha"
              icon={ClipboardList}
              title="Ficha de cata"
              text="Puntúa vista, olfato, sabor y valoración global."
              iconTint="bg-[#e3f5ea] text-[#1f7a4a]"
              hover="hover:border-[#a4e0bd]"
            />
            <ShortcutCard
              to="/muestras"
              icon={PlusCircle}
              title="Registrar muestras"
              text="Nombre del vino, bodega, categoría y añada."
              iconTint="bg-[#fbe7ec] text-[#8e2440]"
              hover="hover:border-[#f2b8c6]"
            />
            <ShortcutCard
              to="/configuracion"
              icon={Settings}
              title="Configuración"
              text="Medallas, rangos oficiales y sincronización."
              iconTint="bg-[#e6eef8] text-[#2f5d8c]"
              hover="hover:border-[#b6cce6]"
            />
          </div>
        </section>

        {/* —— Muestras —— */}
        <section>
          <SectionTitle
            title="Muestras de la sesión"
            action={
              <Link
                to="/muestras"
                className="text-sm font-semibold text-[#1f7a4a] hover:underline"
              >
                Gestionar
              </Link>
            }
          />
          {rows.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white/60 p-8 text-center">
              <p className="font-bold text-stone-800">Aún no hay muestras</p>
              <p className="mt-1 text-sm text-stone-500">
                Registra la primera para empezar a catar.
              </p>
            </div>
          ) : (
            <ul className="rounded-3xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(26_67_46/0.18)] divide-y divide-stone-100 overflow-hidden">
              {rows.map(({ sample, done, total, status }) => (
                <li key={sample.id}>
                  <Link
                    to={`/ficha?muestra=${sample.id}`}
                    className="flex items-center gap-4 px-4 sm:px-6 py-4 hover:bg-[#faf8f4] transition-colors"
                  >
                    <span className="hidden sm:grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f6f4ef] text-xs font-bold text-stone-500 tabular-nums">
                      {sample.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-stone-900 truncate">
                        {sample.name?.trim() || `Muestra ${sample.code}`}
                      </p>
                      <p className="text-sm text-stone-500 truncate">
                        {[sample.winery, sample.category].filter(Boolean).join(' · ') ||
                          `Muestra ${sample.code}`}
                      </p>
                    </div>
                    <StatusChip status={status} done={done} />
                    <span
                      className={`w-10 text-right text-xl font-black tabular-nums ${
                        total > 0 ? 'text-[#b33a2e]' : 'text-stone-300'
                      }`}
                    >
                      {total || '–'}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-stone-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {demoMode && (
          <p className="mx-auto max-w-md rounded-2xl bg-[#fff1dc] px-4 py-3 text-center text-xs leading-relaxed text-[#8a5410]">
            Modo local: los datos se guardan solo en este dispositivo. Añade las
            credenciales de Supabase para sincronizar en la nube.
          </p>
        )}
      </div>
    </div>
  )
}

function ProgressRing({
  pct,
  completed,
  total,
}: {
  pct: number
  completed: number
  total: number
}) {
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <div className="hidden sm:flex shrink-0 items-center gap-4 rounded-3xl bg-white/10 backdrop-blur px-5 py-4 ring-1 ring-white/15">
      <svg viewBox="0 0 100 100" className="size-20 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="#7fe0a4"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div>
        <p className="text-3xl font-black tabular-nums leading-none">{pct}%</p>
        <p className="mt-1 text-xs font-medium text-[#cdebd8]/80">
          {completed} de {total} catadas
        </p>
      </div>
    </div>
  )
}

function NextSampleCard({
  next,
  done,
  allDone,
}: {
  next?: Sample
  done: number
  allDone: boolean
}) {
  const href = next ? `/ficha?muestra=${next.id}` : '/ficha'
  const started = done > 0
  return (
    <Link
      to={href}
      className="group lg:col-span-3 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8e2440] to-[#5c1528] text-white p-6 sm:p-7 shadow-[0_18px_40px_-18px_rgb(92_21_40/0.7)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-18px_rgb(92_21_40/0.75)]"
    >
      <Wine className="pointer-events-none absolute -right-4 -bottom-6 size-40 text-white/[0.07] rotate-12" />
      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#f7c9d4]">
        {allDone ? 'Sesión completada' : started ? 'Continuar cata' : 'Siguiente muestra'}
      </p>

      {next ? (
        <>
          <h2 className="mt-3 text-2xl sm:text-3xl font-black leading-tight">
            {next.name?.trim() || `Muestra ${next.code}`}
          </h2>
          <p className="mt-1 text-[15px] font-medium text-[#f7c9d4]">
            {[next.winery, next.category].filter(Boolean).join(' · ') || `Muestra ${next.code}`}
          </p>
          {started && (
            <div className="mt-4 max-w-xs">
              <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#ffc9d6]"
                  style={{ width: `${(done / TOTAL_CRITERIA) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-[#f7c9d4]/90">
                {done} de {TOTAL_CRITERIA} criterios puntuados
              </p>
            </div>
          )}
        </>
      ) : (
        <h2 className="mt-3 text-2xl sm:text-3xl font-black leading-tight">
          {allDone ? 'Todas las muestras están puntuadas' : 'Registra muestras para empezar'}
        </h2>
      )}

      <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#7a1f37] shadow-md transition group-hover:gap-3">
        {allDone ? 'Revisar fichas' : started ? 'Continuar' : 'Empezar a catar'}
        <ArrowRight className="size-4" />
      </span>
    </Link>
  )
}

function StatTile({
  icon: Icon,
  label,
  value,
  tint,
}: {
  icon: LucideIcon
  label: string
  value: number
  tint: string
}) {
  return (
    <div className="rounded-3xl bg-white p-4 sm:px-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-14px_rgb(26_67_46/0.2)] flex flex-col lg:flex-row lg:items-center gap-3">
      <span className={`grid size-10 sm:size-11 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-2xl sm:text-3xl font-black tabular-nums leading-none text-stone-900">
          {value}
        </p>
        <p className="mt-1 text-xs sm:text-sm font-medium text-stone-500 truncate">{label}</p>
      </div>
    </div>
  )
}

function ShortcutCard({
  to,
  icon: Icon,
  title,
  text,
  iconTint,
  hover,
}: {
  to: string
  icon: LucideIcon
  title: string
  text: string
  iconTint: string
  hover: string
}) {
  return (
    <Link
      to={to}
      className={`group flex items-center gap-4 sm:block rounded-3xl bg-white border-2 border-transparent p-4 sm:p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-14px_rgb(26_67_46/0.2)] transition hover:-translate-y-0.5 ${hover}`}
    >
      <div className="flex shrink-0 items-center justify-between">
        <span className={`grid size-12 place-items-center rounded-2xl ${iconTint}`}>
          <Icon className="size-6" />
        </span>
        <ArrowRight className="hidden sm:block size-5 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-500" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="sm:mt-5 text-base sm:text-lg font-extrabold text-stone-900">{title}</h3>
        <p className="mt-0.5 sm:mt-1 text-sm leading-snug sm:leading-relaxed text-stone-500">
          {text}
        </p>
      </div>
      <ChevronRight className="sm:hidden size-5 shrink-0 text-stone-300" />
    </Link>
  )
}

function SectionTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between px-1">
      <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900">{title}</h2>
      {action}
    </div>
  )
}

function StatusChip({ status, done }: { status: Status; done: number }) {
  if (status === 'done')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f5ea] px-2 sm:px-2.5 py-1 text-xs font-bold text-[#1f7a4a]">
        <CheckCircle2 className="size-3.5" />
        <span className="hidden sm:inline">Completada</span>
      </span>
    )
  if (status === 'progress')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1dc] px-2.5 py-1 text-xs font-bold text-[#b0650d] tabular-nums">
        <Clock3 className="size-3.5" /> {done}/{TOTAL_CRITERIA}
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 sm:px-2.5 py-1 text-xs font-bold text-stone-500">
      <CircleDashed className="size-3.5" />
      <span className="hidden sm:inline">Sin empezar</span>
    </span>
  )
}
