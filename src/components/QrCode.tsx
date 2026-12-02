import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'

/** Convierte cualquier enlace en URL absoluta http(s) reconocible por cámaras. */
export function normalizeQrUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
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
    u.hash = ''
    return u.toString()
  } catch {
    if (/^https?:\/\//i.test(trimmed)) return trimmed
    return `https://${trimmed.replace(/^\/+/, '')}`
  }
}

/** QR local: URL https absoluta, alto contraste y margen amplio para cámaras. */
export function QrCode({
  data,
  size = 320,
  label,
}: {
  data: string
  size?: number
  label?: string
}) {
  const url = useMemo(() => normalizeQrUrl(data), [data])
  const [src, setSrc] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    let cancelled = false
    setErr('')
    setSrc('')
    if (!url || !/^https?:\/\//i.test(url)) {
      setErr('El enlace no es una URL válida para QR.')
      return
    }

    // Generar a 2× para nitidez en pantallas retina / al escanear otra pantalla
    const px = Math.max(size, 280) * 2
    void QRCode.toDataURL(url, {
      errorCorrectionLevel: 'H',
      margin: 4,
      width: px,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl)
      })
      .catch(() => {
        if (!cancelled) {
          setSrc('')
          setErr('No se pudo generar el QR')
        }
      })

    return () => {
      cancelled = true
    }
  }, [url, size])

  if (err) {
    return <p className="text-sm font-semibold text-rose-700">{err}</p>
  }

  if (!src) {
    return (
      <div
        className="rounded-2xl bg-stone-100 animate-pulse"
        style={{ width: size, height: size }}
        aria-hidden
      />
    )
  }

  return (
    <figure className="inline-flex flex-col items-center gap-2">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="block rounded-2xl bg-white p-3 border border-stone-200 shadow-sm overflow-hidden focus:outline-none focus:ring-2 focus:ring-brand"
        title="Abrir enlace"
      >
        <img
          src={src}
          width={size}
          height={size}
          alt={label ? `Código QR: ${label}` : 'Código QR'}
          className="block bg-white"
          style={{ imageRendering: 'crisp-edges' }}
        />
      </a>
      {label ? (
        <figcaption className="text-xs font-bold text-stone-500 text-center max-w-[18rem]">
          {label}
        </figcaption>
      ) : null}
      <p className="text-[10px] text-stone-400 text-center max-w-[18rem] leading-snug">
        Escanea con <span className="font-bold">otro</span> móvil. Si dice «buscar/copiar»,
        pulsa el enlace de abajo.
      </p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[11px] font-bold text-brand hover:underline break-all max-w-[18rem] text-center"
      >
        {url}
      </a>
    </figure>
  )
}
