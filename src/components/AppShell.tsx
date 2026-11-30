import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ClipboardList,
  Grape,
  History,
  LayoutDashboard,
  PlusCircle,
  Radar,
  Settings,
  Shield,
} from 'lucide-react'
import { AppLogo } from './AppLogo'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { lockApp } from '../lib/appUnlock'
import { appVersionLine } from '../lib/version'

interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  end?: boolean
  /** Solo en la barra lateral de escritorio */
  desktopOnly?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Panel principal', short: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/ficha', label: 'Ficha de cata', short: 'Ficha', icon: ClipboardList },
  { to: '/catas', label: 'Catas', short: 'Catas', icon: History },
  { to: '/muestras', label: 'Muestras', short: 'Muestras', icon: Grape },
  { to: '/analisis', label: 'Análisis sensorial', short: 'Análisis', icon: Radar },
  { to: '/registrar', label: 'Registrar muestras', short: 'Registrar', icon: PlusCircle, desktopOnly: true },
  { to: '/pro', label: 'CATARIS PRO', short: 'PRO', icon: Shield, desktopOnly: true },
  { to: '/configuracion', label: 'Configuración', short: 'Ajustes', icon: Settings },
]

export function AppShell() {
  const { demoMode, ready, settings } = useApp()
  const { pathname } = useLocation()
  const isFicha = pathname.startsWith('/ficha')

  if (!ready) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f3f4f2]">
        <div className="text-center">
          <div className="mx-auto size-10 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <p className="mt-3 text-sm text-stone-500">Cargando {settings.appName}…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh max-h-dvh overflow-hidden flex flex-col bg-[#f3f4f2] text-stone-900">
      {/* iOS (status bar translúcida): reserva el notch con el verde de las cabeceras */}
      <div
        className="shrink-0 bg-brand"
        style={{ height: 'env(safe-area-inset-top, 0px)' }}
        aria-hidden
      />
      <div
        className={`flex-1 min-h-0 flex w-full mx-auto ${
          isFicha ? 'max-w-none' : 'max-w-[1400px] lg:flex-row flex-col'
        }`}
      >
        {/* Sidebar: oculto en ficha para maximizar espacio */}
        {!isFicha && (
          <aside className="hidden lg:flex lg:w-60 xl:w-64 shrink-0 flex-col bg-[#fbfaf7] border-r border-stone-200/80 h-full">
            <div className="p-6 pb-6 flex items-center gap-3">
              <AppLogo logo={settings.logo} />
              <div className="min-w-0">
                <h1 className="text-xl font-black tracking-tight text-brand leading-none truncate">
                  {settings.appName}
                </h1>
                {settings.appSubtitle && (
                  <p className="mt-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-stone-400 truncate">
                    {settings.appSubtitle}
                  </p>
                )}
              </div>
            </div>
            {demoMode && (
              <span className="mx-6 -mt-2 mb-4 self-start rounded-full bg-[#fff1dc] px-2.5 py-0.5 text-[10px] font-semibold text-[#8a5410]">
                Modo demo
              </span>
            )}
            <nav className="flex-1 px-3 space-y-1">
              {NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand text-white shadow-md shadow-brand/20'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                    }`
                  }
                >
                  <Icon className="size-4.5" strokeWidth={2} />
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="p-6 space-y-3">
              <button
                type="button"
                onClick={() => {
                  lockApp()
                  window.location.assign('/')
                }}
                className="text-xs font-bold text-stone-500 hover:text-stone-800"
              >
                Bloquear panel (PIN)
              </button>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                PWA · Android · iOS · escritorio
              </p>
              <p className="text-[10px] text-stone-400 tabular-nums">{appVersionLine()}</p>
            </div>
          </aside>
        )}

        <main
          className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
            isFicha ? '' : 'pb-[4.25rem] lg:pb-0 overflow-y-auto scrollbar-none'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Bottom nav: oculto en ficha (pantalla completa) */}
      {!isFicha && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-stone-200/80 bg-white/95 backdrop-blur-md safe-bottom">
          <div className="mx-auto max-w-xl grid grid-cols-6">
            {NAV.filter((n) => !n.desktopOnly).map(({ to, short, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold tracking-wide ${
                    isActive ? 'text-brand' : 'text-stone-400'
                  }`
                }
              >
                <Icon className="size-5" strokeWidth={2.2} />
                {short}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
