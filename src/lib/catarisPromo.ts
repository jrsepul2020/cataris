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
  web: 'https://cataris.pro',
  email: 'info@cataris.pro',
  phone: '+34644964257',
  phoneDisplay: '+34 644 964 257',
  whatsapp: 'https://wa.me/34644964257',
} as const

export function catarisWebUrl(): string {
  return CATARIS_PROMO.web
}
