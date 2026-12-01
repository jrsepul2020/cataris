import { clearOrgPin } from './orgPin'

const KEY = 'cataris_app_unlocked'

/** Sesión de navegador desbloqueada (no es autenticación fuerte; evita acceso casual) */
export function isAppUnlocked(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function unlockApp(): void {
  sessionStorage.setItem(KEY, '1')
}

export function lockApp(): void {
  sessionStorage.removeItem(KEY)
  clearOrgPin()
}
