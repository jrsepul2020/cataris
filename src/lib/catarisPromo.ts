/** Textos de promoción CATARIS PRO para informes (editables en un solo sitio). */
export const CATARIS_PROMO = {
  product: 'CATARIS PRO',
  tagline: 'Catas privadas profesionales y party en el móvil',
  what: 'Organiza catas mixtas, profesionales (OIV) o Party: enlaces de grupo, puntuaciones en vivo, gráficos, ruleta y resultados compartibles.',
  types: [
    { id: 'mixed', title: 'Mixta', desc: 'Cada persona elige profesional o aficionado' },
    { id: 'pro', title: 'Profesional', desc: 'Ficha OIV · escala 100' },
    { id: 'party', title: 'Party', desc: 'Cata guiada 1–5 · escala 35' },
  ],
  contactLabel: 'Contacto',
  contactValue: 'jrsepul2020 · GitHub / web de la app',
  webLabel: 'Web',
  /** Se completa en runtime con location.origin si no hay dominio fijo. */
  defaultWebHint: 'Abre la misma URL donde instalaste CATARIS',
} as const

export function catarisWebUrl(): string {
  if (typeof window === 'undefined') return ''
  return window.location.origin
}
