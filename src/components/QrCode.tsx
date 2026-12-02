import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

/**
 * QR nativo en canvas. Escalable y legible por lectores de cámara.
 */
export function QrCode({
  data,
  size = 240,
  label,
  className = '',
}: {
  data: string
  size?: number
  label?: string
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !data) return
    let cancelled = false
    setErr('')
    void QRCode.toCanvas(canvas, data, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    }).catch(() => {
      if (!cancelled) setErr('No se pudo generar el QR')
    })
    return () => {
      cancelled = true
    }
  }, [data, size])

  if (!data) return null

  return (
    <div className={`inline-flex flex-col items-center gap-2 ${className}`}>
      {label && (
        <p className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
          {label}
        </p>
      )}
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="rounded-xl bg-white border border-stone-200 shadow-sm"
        style={{ width: size, height: size }}
        aria-label={label ? `Código QR: ${label}` : 'Código QR'}
      />
      {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
    </div>
  )
}
