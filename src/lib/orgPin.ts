const KEY = 'cataris_pro_org_pin'

/** PIN de organización en sesión de navegador (para listar/gestionar catas PRO). */
export function getOrgPin(): string | null {
  try {
    const v = sessionStorage.getItem(KEY)
    return v && /^\d{4}$/.test(v) ? v : null
  } catch {
    return null
  }
}

export function setOrgPin(pin: string): void {
  sessionStorage.setItem(KEY, pin)
}

export function clearOrgPin(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
