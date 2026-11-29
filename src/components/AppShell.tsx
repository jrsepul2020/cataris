import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ClipboardList, LayoutDashboard, PlusCircle, Settings, Wine } from 'lucide-react'
import { useApp } from '../context/AppContext'

const NAV = [
  { to: '/', label: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/ficha', label: 'Ficha', icon: ClipboardList },
  { to: '/muestras', label: 'Muestras', icon: PlusCircle },
  { to: '/configuracion', label: 'Config', icon: Settings },
]

export function AppShell() {
  const { demoMode, ready } = useApp()
  const { pathname } = useLocation()
  const isFicha = pathname.startsWith('/ficha')

  if (!ready) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f3f4f2]">
        <div className="text-center">
          <div className="mx-auto size-10 rounded-full border-2 border-[#1a432e] border-t-transparent animate-spin" />
          <p className="mt-3 text-sm text-stone-500">Cargando CATARIS…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh max-h-dvh overflow-hidden flex flex-col bg-[#f3f4f2] text-stone-900">
      <div
        className={`flex-1 min-h-0 flex w-full mx-auto ${
          isFicha ? 'max-w-none' : 'max-w-[1400px] lg:flex-row flex-col'
        }`}
      >
        {/* Sidebar: oculto en ficha para maximizar espacio */}
        {!isFicha && (
          <aside className="hidden lg:flex lg:w-60 xl:w-64 shrink-0 flex-col bg-[#fbfaf7] border-r border-stone-200/80 h-full">
            <div className="p-6 pb-6 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-[#8e2440] to-[#5c1528] text-white shadow-md shadow-[#5c1528]/30">
                <Wine className="size-5" />
              </span>
              <div>
                <h1 className="text-xl font-black tracking-tight text-[#1a432e] leading-none">
                  CATARIS
                </h1>
                <p className="mt-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-stone-400">
                  Cata profesional
                </p>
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
                        ? 'bg-[#1a432e] text-white shadow-md shadow-[#1a432e]/20'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                    }`
                  }
                >
                  <Icon className="size-4.5" strokeWidth={2} />
                  {label === 'Panel'
                    ? 'Panel principal'
                    : label === 'Ficha'
                      ? 'Ficha de cata'
                      : label === 'Muestras'
                        ? 'Registrar muestras'
                        : 'Configuración'}
                </NavLink>
              ))}
            </nav>
            <p className="p-6 text-[11px] text-stone-400 leading-relaxed">
              PWA · Android · iOS · escritorio
            </p>
          </aside>
        )}

        <main
          className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
            isFicha ? '' : 'pb-[4.25rem] lg:pb-0 overflow-y-auto'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Bottom nav: oculto en ficha (pantalla completa) */}
      {!isFicha && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-stone-200/80 bg-white/95 backdrop-blur-md safe-bottom">
          <div className="mx-auto max-w-lg grid grid-cols-4">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold tracking-wide ${
                    isActive ? 'text-[#1a432e]' : 'text-stone-400'
                  }`
                }
              >
                <Icon className="size-5" strokeWidth={2.2} />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
