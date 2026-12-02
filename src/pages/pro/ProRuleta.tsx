import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, Sparkles } from 'lucide-react'
import {
  wineLabel,
  type ProAdminView,
  type ProParticipantAdmin,
  type ProWine,
} from '../../lib/proTasting'

const SEGMENT_COLORS = [
  '#e11d48', // rosa vivo
  '#f59e0b', // ámbar
  '#10b981', // verde
  '#3b82f6', // azul
  '#a855f7', // violeta
  '#ef4444', // rojo
  '#14b8a6', // turquesa
  '#f97316', // naranja
  '#ec4899', // magenta
  '#22c55e', // lima
  '#6366f1', // índigo
  '#eab308', // amarillo
]

const SPIN_MS = 4800

function truncateLabel(name: string, max = 14): string {
  const t = name.trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

export function ProRuleta({ view }: { view: ProAdminView }) {
  const tasters = useMemo(
    () => view.participants.filter((p) => !p.revoked),
    [view.participants],
  )
  const wines = view.wines

  const [selectedWineId, setSelectedWineId] = useState<string | null>(
    () => wines[0]?.sample_id ?? null,
  )
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<ProParticipantAdmin | null>(null)
  const spinRef = useRef<number | null>(null)
  const rotationRef = useRef(0)

  useEffect(() => {
    return () => {
      if (spinRef.current != null) cancelAnimationFrame(spinRef.current)
    }
  }, [])

  const selectedWine: ProWine | null =
    wines.find((w) => w.sample_id === selectedWineId) ?? null

  const n = tasters.length
  const slice = n > 0 ? 360 / n : 360

  function spin() {
    if (spinning || !selectedWine || n < 1) return
    setWinner(null)

    const winnerIndex = Math.floor(Math.random() * n)
    const chosen = tasters[winnerIndex]
    // Pointer at top (12 o'clock). Segment i centers at i*slice + slice/2 from 0° (3 o'clock in SVG default).
    // We draw with -90° offset so 0° is at top. Center of segment i is at i*slice + slice/2.
    const segmentCenter = winnerIndex * slice + slice / 2
    const current = ((rotationRef.current % 360) + 360) % 360
    // Want final rotation such that segmentCenter lands under the top pointer:
    // (rotation + segmentCenter) % 360 === 0  → rotation ≡ -segmentCenter
    const targetMod = (360 - segmentCenter) % 360
    const extraTurns = 5 + Math.floor(Math.random() * 3) // 5–7 full spins
    let delta = targetMod - current
    if (delta <= 0) delta += 360
    const totalDelta = extraTurns * 360 + delta
    const start = rotationRef.current
    const end = start + totalDelta
    const t0 = performance.now()

    setSpinning(true)
    if (spinRef.current != null) cancelAnimationFrame(spinRef.current)

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / SPIN_MS)
      const eased = easeOutCubic(p)
      const value = start + (end - start) * eased
      rotationRef.current = value
      setRotation(value)
      if (p < 1) {
        spinRef.current = requestAnimationFrame(tick)
      } else {
        rotationRef.current = end
        setRotation(end)
        setSpinning(false)
        setWinner(chosen)
        spinRef.current = null
      }
    }
    spinRef.current = requestAnimationFrame(tick)
  }

  function resetForAnother() {
    setWinner(null)
  }

  const canSpin = !!selectedWine && n >= 1 && !spinning

  return (
    <section className="rounded-2xl bg-white border border-stone-200/70 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
            Ruleta de la suerte
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Elige la botella y gira entre los asistentes. No se guarda el resultado.
          </p>
        </div>

        {wines.length === 0 ? (
          <p className="text-sm font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">
            Esta cata no tiene vinos. Añade muestras para poder sortear.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
              Botella a sortear
            </p>
            <div className="flex flex-wrap gap-2">
              {wines.map((w) => {
                const on = w.sample_id === selectedWineId
                return (
                  <button
                    key={w.sample_id}
                    type="button"
                    disabled={spinning}
                    onClick={() => {
                      setSelectedWineId(w.sample_id)
                      setWinner(null)
                    }}
                    className={`rounded-xl border-2 px-3 py-2 text-left text-sm font-bold transition disabled:opacity-50 ${
                      on
                        ? 'border-brand bg-brand-soft text-brand ring-2 ring-brand/20'
                        : 'border-stone-200 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    {wineLabel(w)}
                    {w.winery ? (
                      <span className="mt-0.5 block text-[11px] font-semibold text-stone-500">
                        {w.winery}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="relative px-4 py-8 sm:px-8 sm:py-10 bg-gradient-to-b from-[#faf8f5] to-[#f4f3ef]">
        {selectedWine && (
          <div className="mb-6 text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-brand">
              Sorteando
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-black text-stone-900">
              {wineLabel(selectedWine)}
            </p>
            {(selectedWine.winery || selectedWine.vintage) && (
              <p className="mt-1 text-sm font-semibold text-stone-500">
                {[selectedWine.winery, selectedWine.vintage].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        )}

        {n < 1 ? (
          <p className="text-center text-sm font-semibold text-stone-500 py-16">
            No hay catadores activos para el sorteo.
          </p>
        ) : (
          <div className="mx-auto flex flex-col items-center gap-6 max-w-lg">
            <div className="relative w-full max-w-[min(100%,22rem)] aspect-square">
              {/* Pointer */}
              <div
                className="absolute left-1/2 -translate-x-1/2 -top-1 z-20"
                aria-hidden
              >
                <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#8e2440] drop-shadow-md" />
              </div>

              <div
                className="absolute inset-0 rounded-full shadow-xl ring-4 ring-[#6b1a2a]/30"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? undefined : 'transform 0.2s ease-out',
                }}
              >
                <svg viewBox="0 0 100 100" className="w-full h-full rounded-full">
                  {n === 1 ? (
                    <g>
                      <circle cx="50" cy="50" r="50" fill={SEGMENT_COLORS[0]} />
                      <text
                        x="50"
                        y="42"
                        fill="#fff"
                        fontSize="5"
                        fontWeight="800"
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        {truncateLabel(tasters[0].display_name, 16)}
                      </text>
                    </g>
                  ) : (
                    tasters.map((p, i) => {
                      const start = (i * slice - 90) * (Math.PI / 180)
                      const end = ((i + 1) * slice - 90) * (Math.PI / 180)
                      const x1 = 50 + 50 * Math.cos(start)
                      const y1 = 50 + 50 * Math.sin(start)
                      const x2 = 50 + 50 * Math.cos(end)
                      const y2 = 50 + 50 * Math.sin(end)
                      const large = slice > 180 ? 1 : 0
                      const mid = ((i + 0.5) * slice - 90) * (Math.PI / 180)
                      const tx = 50 + 32 * Math.cos(mid)
                      const ty = 50 + 32 * Math.sin(mid)
                      const fill = SEGMENT_COLORS[i % SEGMENT_COLORS.length]
                      return (
                        <g key={p.id}>
                          <path
                            d={`M50 50 L${x1} ${y1} A50 50 0 ${large} 1 ${x2} ${y2} Z`}
                            fill={fill}
                            stroke="#fff"
                            strokeWidth="0.4"
                          />
                          <text
                            x={tx}
                            y={ty}
                            fill="#fff"
                            fontSize={n > 12 ? 3.2 : n > 8 ? 3.6 : 4.2}
                            fontWeight="800"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${(i + 0.5) * slice}, ${tx}, ${ty})`}
                          >
                            {truncateLabel(p.display_name, n > 10 ? 10 : 14)}
                          </text>
                        </g>
                      )
                    })
                  )}
                  <circle cx="50" cy="50" r="8" fill="#fff" />
                  <circle cx="50" cy="50" r="5.5" fill="#6b1a2a" />
                </svg>
              </div>
            </div>

            <button
              type="button"
              disabled={!canSpin}
              onClick={() => spin()}
              className="inline-flex items-center gap-2 rounded-2xl bg-brand px-8 py-3.5 text-base font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-40"
            >
              <Sparkles className="size-5" />
              {spinning ? 'Girando…' : 'Girar ruleta'}
            </button>
          </div>
        )}

        {winner && selectedWine && !spinning && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#1a0a0e]/75 backdrop-blur-[2px] p-6"
            role="dialog"
            aria-label="Ganador del sorteo"
          >
            <div className="w-full max-w-md rounded-3xl bg-white px-6 py-10 text-center shadow-2xl">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] text-brand">
                ¡Enhorabuena!
              </p>
              <p className="mt-4 text-4xl sm:text-5xl font-black text-stone-900 leading-tight break-words">
                {winner.display_name}
              </p>
              <p className="mt-4 text-sm font-semibold text-stone-500">se lleva</p>
              <p className="mt-1 text-xl sm:text-2xl font-black text-[#8e2440]">
                {wineLabel(selectedWine)}
              </p>
              <button
                type="button"
                onClick={resetForAnother}
                className="mt-8 inline-flex items-center gap-2 rounded-xl border-2 border-stone-200 px-5 py-3 text-sm font-extrabold text-stone-800 hover:bg-stone-50"
              >
                <RotateCcw className="size-4" />
                Otro sorteo
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
