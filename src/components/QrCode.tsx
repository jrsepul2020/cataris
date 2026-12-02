import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** QR local (abre como URL al escanear o al tocar la imagen). */
export function QrCode({
  data,
  size = 280,
  label,
}: {
  data: string
  size?: number
  label?: string
}) {
  const [src, setSrc] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    let cancelled = false
    setErr('')
    const url = data.trim()
    if (!url) {
      setSrc('')
      return
    }
    void QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: size,
      color: { dark: '#1c1917', light: '#ffffff' },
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
  }, [data, size])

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
        href={data}
        target="_blank"
        rel="noopener noreferrer"
        className="block rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden focus:outline-none focus:ring-2 focus:ring-brand"
        title="Abrir enlace"
      >
        <img
          src={src}
          width={size}
          height={size}
          alt={label ? `Código QR: ${label}` : 'Código QR'}
          className="block"
        />
      </a>
      {label ? (
        <figcaption className="text-xs font-bold text-stone-500 text-center max-w-[16rem]">
          {label}
        </figcaption>
      ) : null}
      <a
        href={data}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[11px] font-bold text-brand hover:underline break-all max-w-[18rem] text-center"
      >
        Abrir enlace
      </a>
    </figure>
  )
}
