export type ThemeId = 'vino' | 'verde' | 'azul' | 'granate' | 'rojo' | 'grafito'

export interface ThemeDef {
  label: string
  /** Color corporativo principal */
  brand: string
  /** Inicio y final del degradado de cabeceras */
  light: string
  dark: string
  /** Texto claro sobre fondo de marca (antetítulos) */
  accent: string
  /** Texto secundario sobre fondo de marca */
  muted: string
  /** Fondo muy suave (hover sobre blanco) */
  soft: string
  /** Borde de foco en campos */
  focus: string
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  vino: {
    label: 'Rojo vino',
    brand: '#6b1a2a',
    light: '#8e2440',
    dark: '#4a1020',
    accent: '#f0b3c2',
    muted: '#f7d8e0',
    soft: '#fbf0f3',
    focus: '#b33a2e',
  },
  verde: {
    label: 'Verde bosque',
    brand: '#1a432e',
    light: '#1f5038',
    dark: '#12301f',
    accent: '#9fd4b4',
    muted: '#cdebd8',
    soft: '#f0f7f2',
    focus: '#2f9e5f',
  },
  azul: {
    label: 'Azul marino',
    brand: '#1d3557',
    light: '#254370',
    dark: '#13243d',
    accent: '#a9c4ea',
    muted: '#d3e1f5',
    soft: '#eff4fb',
    focus: '#3b6fb6',
  },
  granate: {
    label: 'Granate',
    brand: '#5e1a2b',
    light: '#742336',
    dark: '#40101d',
    accent: '#f0b3c2',
    muted: '#f7d8e0',
    soft: '#fbf0f3',
    focus: '#a8385a',
  },
  rojo: {
    label: 'Rojo oscuro',
    brand: '#7a1f1f',
    light: '#912828',
    dark: '#561313',
    accent: '#f4b9a8',
    muted: '#fadad0',
    soft: '#fcf1ee',
    focus: '#c0442f',
  },
  grafito: {
    label: 'Grafito',
    brand: '#2b2f36',
    light: '#373c45',
    dark: '#1b1e23',
    accent: '#c9cfd8',
    muted: '#e2e6ec',
    soft: '#f2f3f5',
    focus: '#5d6b7e',
  },
}

export function applyTheme(id: ThemeId) {
  const t = THEMES[id] ?? THEMES.vino
  const root = document.documentElement.style
  root.setProperty('--brand', t.brand)
  root.setProperty('--brand-light', t.light)
  root.setProperty('--brand-dark', t.dark)
  root.setProperty('--brand-accent', t.accent)
  root.setProperty('--brand-muted', t.muted)
  root.setProperty('--brand-soft', t.soft)
  root.setProperty('--brand-focus', t.focus)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.brand)
}

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return !!value && value in THEMES
}
