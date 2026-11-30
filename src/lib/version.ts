/** Inyectado en build por Vite; en dev usa valores del package + ahora */
export const APP_VERSION = import.meta.env.VITE_APP_VERSION as string
export const APP_BUILD_ISO = import.meta.env.VITE_APP_BUILD_TIME as string

export function appBuildLabel(): string {
  const d = new Date(APP_BUILD_ISO)
  if (Number.isNaN(d.getTime())) return APP_BUILD_ISO
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function appVersionLine(): string {
  return `v${APP_VERSION} · ${appBuildLabel()}`
}
