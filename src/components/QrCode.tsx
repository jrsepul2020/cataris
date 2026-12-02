/** QR vía servicio público (sin dependencia npm). Requiere red. */
export function QrCode({
  data,
  size = 280,
  label,
}: {
  data: string
  size?: number
  label?: string
}) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(data)}`
  return (
    <figure className="inline-flex flex-col items-center gap-2">
      <img
        src={src}
        width={size}
        height={size}
        alt={label ? `Código QR: ${label}` : 'Código QR'}
        className="rounded-2xl bg-white border border-stone-200 shadow-sm"
      />
      {label ? (
        <figcaption className="text-xs font-bold text-stone-500 text-center max-w-[16rem]">
          {label}
        </figcaption>
      ) : null}
    </figure>
  )
}
