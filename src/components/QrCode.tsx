import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'

/** Convierte cualquier enlace en URL absoluta https reconocible por cámaras. */
export function normalizeQrUrl(raw: string): string {
  let trimmed = raw.trim().replace(/[\u200B-\u200D\uFEFF]/g, '')
  if (!trimmed) return ''

  // Si por error guardaron la URL completa como "token", úsala tal cual
  if (/^https?:\/\//i.test(trimmed) && trimmed.includes('/unirse/')) {
    try {
      return normalizeBasic(trimmed)
    } catch {
      /* fall through */
    }
  }

  return normalizeBasic(trimmed)
}

function normalizeBasic(trimmed: string): string {
  const base =
    typeof window !== 'undefined' ? window.location.origin : 'https://cataris.pro'
  const u = new URL(trimmed, base)
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('protocol')
  }
  const local =
    u.hostname === 'localhost' ||
    u.hostname === '127.0.0.1' ||
    u.hostname.endsWith('.local')
  if (!local) u.protocol = 'https:'
  u.hostname = u.hostname.toLowerCase()
  u.hash = ''
  u.search = ''
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
    u.pathname = u.pathname.replace(/\/+$/, '')
  }
  return u.href
}

/**
 * QR en canvas a resolución nativa (sin reescalar PNG).
 * Incluye QR alternativo online por si la cámara falla con el local.
 */
export function QrCode({
  data,
  size = 360,
  label,
}: {
  data: string
  size?: number
  label?: string
}) {
  const url = useMemo(() => {
    try {
      return normalizeQrUrl(data)
    } catch {
      return ''
    }
  }, [data])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [err, setErr] = useState('')
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)

  const cssSize = Math.max(size, 300)

  // QR online (quickchart) — muchas cámaras lo leen bien como URL
  const altSrc = url
    ? `https://quickchart.io/qr?text=${encodeURIComponent(url)}&size=${cssSize}&margin=2&ecLevel=M&dark=000000&light=ffffff`
    : ''

  useEffect(() => {
    let cancelled = false
    setErr('')
    setReady(false)

    if (!url || !/^https?:\/\//i.test(url)) {
      setErr('El enlace no es una URL válida (debe ser https://…).')
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
    const px = Math.round(cssSize * dpr)

    canvas.style.width = `${cssSize}px`
    canvas.style.height = `${cssSize}px`
    canvas.width = px
    canvas.height = px

    void QRCode.toCanvas(canvas, url, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: px,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then(() => {
        if (!cancelled) setReady(true)
      })
      .catch(() => {
        if (!cancelled) setErr('No se pudo generar el QR local')
      })

    return () => {
      cancelled = true
    }
  }, [url, cssSize])

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* ignore */
    }
  }

  return (
    <figure className="inline-flex flex-col items-center gap-3 w-full max-w-[24rem]">
      {err && <p className="text-sm font-semibold text-rose-700">{err}</p>}

      <div className="relative rounded-2xl bg-white p-4 border border-stone-200 shadow-sm">
        {!ready && !err && (
          <div className="absolute inset-4 rounded-xl bg-stone-100 animate-pulse" aria-hidden />
        )}
        <canvas
          ref={canvasRef}
          className="block bg-white mx-auto"
          aria-label={label ? `Código QR: ${label}` : 'Código QR'}
        />
      </div>

      {label ? (
        <figcaption className="text-xs font-bold text-stone-500 text-center">
          {label}
        </figcaption>
      ) : null}

      {altSrc && (
        <div className="text-center space-y-1">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
            QR alternativo (prueba este si el de arriba falla)
          </p>
          <img
            src={altSrc}
            width={cssSize}
            height={cssSize}
            alt="QR alternativo"
            className="mx-auto rounded-2xl border border-stone-200 bg-white p-2"
          />
        </div>
      )}

      <p className="text-[10px] text-stone-400 text-center leading-snug px-2">
        Escanea con <span className="font-bold">otro móvil</span>. Debe salir «Abrir enlace».
        Si sale «Buscar» o «Copiar», usa los botones de abajo o el QR alternativo.
      </p>

      <p className="text-[11px] font-mono font-bold text-stone-800 break-all text-center select-all px-2">
        {url || '—'}
      </p>

      <div className="flex flex-wrap gap-2 justify-center">
        <a
          href={url || undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
        >
          Abrir enlace
        </a>
        <button
          type="button"
          onClick={() => void copyUrl()}
          disabled={!url}
          className="inline-flex rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 disabled:opacity-40"
        >
          {copied ? 'Copiado' : 'Copiar URL'}
        </button>
      </div>
    </figure>
  )
}
