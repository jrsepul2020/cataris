import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, PlusCircle, Settings } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function Dashboard() {
  const { samples, completedCount, demoMode } = useApp()
  const pending = Math.max(samples.length - completedCount, 0)
  const pct =
    samples.length === 0
      ? 0
      : Math.round((completedCount / samples.length) * 100)

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-[#1a432e] text-white px-5 pt-8 pb-10 sm:px-8 sm:pt-10">
        <p className="text-[11px] tracking-[0.22em] uppercase text-emerald-200/80 font-medium">
          Panel de cata
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
          CATARIS
        </h1>
        <p className="mt-1.5 text-sm text-emerald-100/75">
          Puntúa muestras y consulta el avance de la sesión.
        </p>
      </header>

      <div className="px-4 sm:px-6 lg:px-8 -mt-5 space-y-4 pb-8 flex-1">
        <div className="max-w-3xl mx-auto w-full space-y-4 lg:max-w-none lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-5 lg:space-y-0">
          <div className="lg:col-span-2 xl:col-span-2 space-y-1 mb-2 lg:mb-0">
            <h2 className="text-xl font-bold text-stone-900">Tu sesión</h2>
            <p className="text-sm text-stone-500">
              Accede a tus fichas y consulta el avance de la cata.
            </p>
          </div>

          <Link
            to="/ficha"
            className="block rounded-3xl bg-[#1a432e] text-white p-5 sm:p-6 shadow-lg shadow-emerald-950/15 transition hover:brightness-110 active:scale-[0.99] lg:col-span-1"
          >
            <p className="text-[10px] tracking-[0.18em] uppercase text-emerald-200/90 font-semibold">
              Muestras a catar
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-2xl sm:text-3xl font-extrabold">
                Abrir fichas
              </span>
              <ArrowRight className="size-6 shrink-0 opacity-80" />
            </div>
            <p className="mt-2 text-sm text-emerald-100/80">
              {samples.length === 1
                ? '1 muestra disponible'
                : `${samples.length} muestras disponibles`}
            </p>
          </Link>

          <div className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 sm:p-6 lg:col-span-1">
            <p className="text-[10px] tracking-[0.18em] uppercase text-stone-400 font-semibold">
              Progreso de la cata
            </p>
            <p className="mt-3 text-3xl sm:text-4xl font-extrabold tabular-nums">
              {completedCount}{' '}
              <span className="text-stone-400 font-bold text-2xl">
                de {samples.length}
              </span>
            </p>
            <p className="text-sm text-stone-500 mt-0.5">muestras completadas</p>
            <div className="mt-4 h-2.5 rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1a432e] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-3 text-sm font-semibold text-stone-800">
              {pending === 1 ? '1 pendiente' : `${pending} pendientes`}
            </p>
          </div>

          <Link
            to="/muestras"
            className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 flex items-start gap-4 hover:border-emerald-300 transition lg:col-span-1"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1a432e]">
              <PlusCircle className="size-5" />
            </span>
            <div>
              <h3 className="font-bold text-stone-900">Registrar muestras</h3>
              <p className="mt-0.5 text-sm text-stone-500">
                Añade códigos y datos de las muestras a catar.
              </p>
            </div>
          </Link>

          <Link
            to="/configuracion"
            className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 flex items-start gap-4 hover:border-emerald-300 transition lg:col-span-1"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1a432e]">
              <Settings className="size-5" />
            </span>
            <div>
              <h3 className="font-bold text-stone-900">Configuración</h3>
              <p className="mt-0.5 text-sm text-stone-500">
                Medallas, rangos oficiales y conexión Supabase.
              </p>
            </div>
          </Link>

          <Link
            to="/ficha"
            className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 flex items-start gap-4 hover:border-emerald-300 transition lg:col-span-1 xl:hidden"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1a432e]">
              <ClipboardList className="size-5" />
            </span>
            <div>
              <h3 className="font-bold text-stone-900">Ficha de cata</h3>
              <p className="mt-0.5 text-sm text-stone-500">
                Puntúa vista, olfato, sabor y valoración global.
              </p>
            </div>
          </Link>
        </div>

        {demoMode && (
          <p className="text-center text-xs text-stone-400 pt-4 max-w-md mx-auto">
            Modo local · Los datos se guardan en este dispositivo. Añade
            credenciales Supabase en Configuración para sincronizar en la nube.
          </p>
        )}
      </div>
    </div>
  )
}
