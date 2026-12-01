export type AmateurCriterionId =
  | 'apariencia'
  | 'aroma'
  | 'riqueza'
  | 'sabor'
  | 'equilibrio'
  | 'recuerdo'
  | 'global'

export type AmateurScoreMap = Partial<Record<AmateurCriterionId, number>>

export type AmateurTagId =
  | 'afrutado'
  | 'floral'
  | 'mineral'
  | 'fresco'
  | 'goloso'
  | 'potente'
  | 'amaderado'
  | 'elegante'
  | 'facil'
  | 'celebrar'

export interface AmateurCriterionDef {
  id: AmateurCriterionId
  icon: string
  label: string
  question: string
  tip: string
}

export interface AmateurTagDef {
  id: AmateurTagId
  icon: string
  label: string
}

export const AMATEUR_CRITERIA: AmateurCriterionDef[] = [
  {
    id: 'apariencia',
    icon: '👀',
    label: 'Apariencia',
    question: '¿Te parece atractivo?',
    tip: 'Un vino brillante y limpio suele resultar más agradable visualmente.',
  },
  {
    id: 'aroma',
    icon: '👃',
    label: 'Aroma',
    question: '¿Cuánto te gusta cómo huele?',
    tip: 'Busca si te apetece seguir oliéndolo.',
  },
  {
    id: 'riqueza',
    icon: '🌸',
    label: 'Riqueza aromática',
    question: '¿Descubres diferentes aromas?',
    tip: 'Fruta, flores, especias, madera… cuantos más matices encuentres, más puntos.',
  },
  {
    id: 'sabor',
    icon: '👅',
    label: 'Sabor',
    question: '¿Cuánto te gusta al probarlo?',
    tip: 'Valora el placer que te produce el primer sorbo.',
  },
  {
    id: 'equilibrio',
    icon: '⚖️',
    label: 'Equilibrio',
    question: '¿Notas que todo encaja?',
    tip: 'Ni demasiado ácido, ni demasiado dulce, ni demasiado alcohólico.',
  },
  {
    id: 'recuerdo',
    icon: '⏳',
    label: 'Recuerdo',
    question: '¿Permanece después de tragar?',
    tip: 'Los grandes vinos suelen dejar una sensación agradable durante más tiempo.',
  },
  {
    id: 'global',
    icon: '❤️',
    label: 'Valoración global',
    question: '¿Qué nota le das en conjunto?',
    tip: 'Tu impresión general del vino, de menos a más.',
  },
]

export const AMATEUR_TAGS: AmateurTagDef[] = [
  { id: 'afrutado', icon: '🍓', label: 'Afrutado' },
  { id: 'floral', icon: '🌸', label: 'Floral' },
  { id: 'mineral', icon: '🧂', label: 'Mineral' },
  { id: 'fresco', icon: '🌿', label: 'Fresco' },
  { id: 'goloso', icon: '🍫', label: 'Goloso' },
  { id: 'potente', icon: '🔥', label: 'Potente' },
  { id: 'amaderado', icon: '🪵', label: 'Amaderado' },
  { id: 'elegante', icon: '🥂', label: 'Elegante' },
  { id: 'facil', icon: '😋', label: 'Fácil de beber' },
  { id: 'celebrar', icon: '🎉', label: 'Para celebrar' },
]

export const AMATEUR_MAX = 5
export const AMATEUR_TOTAL_CRITERIA = AMATEUR_CRITERIA.length
export const AMATEUR_MAX_TOTAL = AMATEUR_TOTAL_CRITERIA * AMATEUR_MAX // 35
export const AMATEUR_TAG_LIMIT = 3

export function amateurDone(scores: AmateurScoreMap): number {
  return AMATEUR_CRITERIA.reduce(
    (n, c) => n + (typeof scores[c.id] === 'number' ? 1 : 0),
    0,
  )
}

export function amateurTotal(scores: AmateurScoreMap): number {
  return AMATEUR_CRITERIA.reduce((sum, c) => sum + (scores[c.id] ?? 0), 0)
}

export function amateurComplete(
  scores: AmateurScoreMap,
  tags: AmateurTagId[],
): boolean {
  return amateurDone(scores) === AMATEUR_TOTAL_CRITERIA && tags.length === AMATEUR_TAG_LIMIT
}

export function tagLabel(id: string): string {
  return AMATEUR_TAGS.find((t) => t.id === id)?.label ?? id
}
