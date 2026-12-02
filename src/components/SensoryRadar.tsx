import {
  ALL_CRITERIA,
  CATEGORIES,
  ESPUMOSO_CATEGORIES,
  QUALITY_HEADERS,
  optionColumnIndex,
} from '../data/criteria'
import { CATEGORY_COLOR } from '../data/tones'
import type { CategoryDef, CriterionId, ScoreMap } from '../types'

const ALL_SHEET_CRITERIA = [
  ...CATEGORIES.flatMap((c) => c.criteria),
  ...ESPUMOSO_CATEGORIES.flatMap((c) => c.criteria),
].filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)

/** Etiquetas cortas para el gráfico (las dos "Pureza" se distinguen por nariz/boca) */
const AXIS_LABEL: Record<CriterionId, string> = {
  limpidez: 'Limpidez',
  color: 'Color',
  efervescencia: 'Efervescencia',
  olfato_pureza: 'Pureza nariz',
  intensidad_aromatica: 'Intensidad aromática',
  complejidad_aromatica: 'Complejidad aromática',
  sabor_impresion: 'Impresión',
  sabor_pureza: 'Pureza boca',
  intensidad_sabores: 'Intensidad sabores',
  estructura: 'Estructura',
  persistencia: 'Persistencia',
  equilibrio: 'Equilibrio',
  valoracion: 'Valoración',
}

const R = 150
const LEVELS = QUALITY_HEADERS.length

/** 0–1 según el nivel de calidad (Excelente = 1, Insuficiente = 0,2, sin puntuar = 0) */
export function qualityRatio(id: CriterionId, value: number | undefined): number {
  if (value == null) return 0
  const def = ALL_SHEET_CRITERIA.find((c) => c.id === id) ?? ALL_CRITERIA.find((c) => c.id === id)
  if (!def) return 0
  return (LEVELS - optionColumnIndex(value, def.options)) / LEVELS
}

function angle(i: number, n: number) {
  return -Math.PI / 2 + (i * 2 * Math.PI) / n
}

function point(i: number, r: number, n: number): [number, number] {
  return [Math.cos(angle(i, n)) * r, Math.sin(angle(i, n)) * r]
}

function polygon(ratios: number[], n: number) {
  return ratios.map((v, i) => point(i, Math.max(v, 0.02) * R, n).join(',')).join(' ')
}

function arc(from: number, to: number, r: number) {
  const [x1, y1] = [Math.cos(from) * r, Math.sin(from) * r]
  const [x2, y2] = [Math.cos(to) * r, Math.sin(to) * r]
  return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x2} ${y2}`
}

/** Parte etiquetas largas en dos líneas */
function splitLabel(label: string): string[] {
  const words = label.split(' ')
  return words.length > 1 && label.length > 11 ? [words[0], words.slice(1).join(' ')] : [label]
}

export function SensoryRadar({
  scores,
  compare,
  categories = CATEGORIES,
}: {
  scores: ScoreMap
  /** Ratios medios (0–1) por criterio para superponer */
  compare?: Partial<Record<CriterionId, number>>
  categories?: CategoryDef[]
}) {
  const axes = categories.flatMap((cat) =>
    cat.criteria.map((c) => ({ ...c, category: cat.id, color: CATEGORY_COLOR[cat.id] })),
  )
  const n = axes.length
  const ratios = axes.map((a) => qualityRatio(a.id, scores[a.id]))
  const step = (2 * Math.PI) / n

  return (
    <svg viewBox="-285 -222 570 452" className="w-full h-auto select-none" role="img" aria-label="Gráfico sensorial">
      {Array.from({ length: LEVELS }, (_, l) => {
        const r = ((l + 1) / LEVELS) * R
        return (
          <polygon
            key={l}
            points={axes.map((_, i) => point(i, r, n).join(',')).join(' ')}
            fill={l % 2 === 0 ? '#faf9f6' : '#ffffff'}
            stroke="#e7e5e0"
            strokeWidth={1}
          />
        )
      }).reverse()}

      {axes.map((a, i) => {
        const [x, y] = point(i, R, n)
        return <line key={a.id} x1={0} y1={0} x2={x} y2={y} stroke="#e7e5e0" strokeWidth={1} />
      })}

      {categories.map((cat) => {
        const first = axes.findIndex((a) => a.category === cat.id)
        const from = angle(first, n) - step / 2 + 0.03
        const to = angle(first + cat.criteria.length - 1, n) + step / 2 - 0.03
        return (
          <path
            key={cat.id}
            d={arc(from, to, R + 9)}
            fill="none"
            stroke={CATEGORY_COLOR[cat.id]}
            strokeWidth={6}
            strokeLinecap="round"
          />
        )
      })}

      {QUALITY_HEADERS.map((q, l) => {
        const r = ((LEVELS - l) / LEVELS) * R
        return (
          <text key={q.id} x={4} y={-r + 11} fontSize={9.5} fontWeight={600} fill="#a8a29e">
            {q.label}
          </text>
        )
      })}

      {compare && (
        <polygon
          points={polygon(
            axes.map((a) => compare[a.id] ?? 0),
            n,
          )}
          fill="rgb(120 113 108 / 0.08)"
          stroke="#78716c"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
      )}

      <polygon
        points={polygon(ratios, n)}
        fill="rgb(142 36 64 / 0.2)"
        stroke="#8e2440"
        strokeWidth={2.5}
        strokeLinejoin="round"
        className="transition-all duration-300"
      />

      {axes.map((a, i) => {
        const value = scores[a.id]
        if (value == null) return null
        const [x, y] = point(i, ratios[i] * R, n)
        return <circle key={a.id} cx={x} cy={y} r={5} fill={a.color} stroke="#fff" strokeWidth={2} />
      })}

      {axes.map((a, i) => {
        const [x, y] = point(i, R + 26, n)
        const cos = Math.cos(angle(i, n))
        const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end'
        const lines = splitLabel(AXIS_LABEL[a.id])
        const value = scores[a.id]
        const max = Math.max(...a.options)
        const dy = y < -R * 0.6 ? -(lines.length * 15) + 4 : y > R * 0.6 ? 6 : -((lines.length + 1) * 15) / 2 + 11
        return (
          <text key={a.id} x={x} y={y + dy} textAnchor={anchor} fontSize={14}>
            {lines.map((line, li) => (
              <tspan key={li} x={x} dy={li === 0 ? 0 : 15} fontWeight={800} fill={a.color}>
                {line}
              </tspan>
            ))}
            <tspan x={x} dy={15} fontWeight={700} fill={value == null ? '#d6d3d1' : '#57534e'}>
              {value == null ? '—' : `${value}/${max}`}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}
