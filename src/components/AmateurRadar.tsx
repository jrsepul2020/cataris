import {
  AMATEUR_CRITERIA,
  AMATEUR_MAX,
  type AmateurScoreMap,
} from '../data/amateurCriteria'

const N = AMATEUR_CRITERIA.length
const R = 130
const LEVELS = AMATEUR_MAX

function angle(i: number) {
  return -Math.PI / 2 + (i * 2 * Math.PI) / N
}

function point(i: number, r: number): [number, number] {
  return [Math.cos(angle(i)) * r, Math.sin(angle(i)) * r]
}

function polygon(ratios: number[]) {
  return ratios.map((v, i) => point(i, Math.max(v, 0.02) * R).join(',')).join(' ')
}

function splitLabel(label: string): string[] {
  const words = label.split(' ')
  return words.length > 1 && label.length > 12 ? [words[0], words.slice(1).join(' ')] : [label]
}

export function AmateurRadar({ scores }: { scores: AmateurScoreMap }) {
  const ratios = AMATEUR_CRITERIA.map((c) => (scores[c.id] ?? 0) / AMATEUR_MAX)

  return (
    <svg
      viewBox="-260 -210 520 420"
      className="w-full h-auto select-none"
      role="img"
      aria-label="Gráfico organoléptico amateur"
    >
      {Array.from({ length: LEVELS }, (_, l) => {
        const r = ((l + 1) / LEVELS) * R
        return (
          <polygon
            key={l}
            points={AMATEUR_CRITERIA.map((_, i) => point(i, r).join(',')).join(' ')}
            fill={l % 2 === 0 ? '#faf9f6' : '#ffffff'}
            stroke="#e7e5e0"
            strokeWidth={1}
          />
        )
      }).reverse()}

      {AMATEUR_CRITERIA.map((c, i) => {
        const [x, y] = point(i, R)
        return <line key={c.id} x1={0} y1={0} x2={x} y2={y} stroke="#e7e5e0" strokeWidth={1} />
      })}

      {Array.from({ length: LEVELS }, (_, l) => {
        const r = ((l + 1) / LEVELS) * R
        return (
          <text key={l} x={4} y={-r + 10} fontSize={10} fontWeight={600} fill="#a8a29e">
            {l + 1}
          </text>
        )
      })}

      <polygon
        points={polygon(ratios)}
        fill="rgb(142 36 64 / 0.2)"
        stroke="#8e2440"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      {AMATEUR_CRITERIA.map((c, i) => {
        const value = scores[c.id]
        if (value == null) return null
        const [x, y] = point(i, ratios[i] * R)
        return <circle key={c.id} cx={x} cy={y} r={5} fill="#8e2440" stroke="#fff" strokeWidth={2} />
      })}

      {AMATEUR_CRITERIA.map((c, i) => {
        const [x, y] = point(i, R + 28)
        const cos = Math.cos(angle(i))
        const anchor = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end'
        const lines = splitLabel(c.label)
        const value = scores[c.id]
        const dy =
          y < -R * 0.55
            ? -(lines.length * 14) + 2
            : y > R * 0.55
              ? 6
              : -((lines.length + 1) * 14) / 2 + 10
        return (
          <text key={c.id} x={x} y={y + dy} textAnchor={anchor} fontSize={13}>
            {lines.map((line, li) => (
              <tspan key={li} x={x} dy={li === 0 ? 0 : 14} fontWeight={800} fill="#6b1a2a">
                {c.icon} {line}
              </tspan>
            ))}
            <tspan x={x} dy={14} fontWeight={700} fill={value == null ? '#d6d3d1' : '#57534e'}>
              {value == null ? '—' : `${value}/${AMATEUR_MAX}`}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}
