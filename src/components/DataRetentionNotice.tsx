import { Link } from 'react-router-dom'
import { Download, TriangleAlert } from 'lucide-react'

/** Aviso: los datos de la cata privada se borran en unos días. */
export function DataRetentionNotice({
  variant = 'admin',
  downloadHref,
  downloadLabel,
}: {
  variant?: 'admin' | 'taster'
  downloadHref?: string | null
  downloadLabel?: string
}) {
  const text =
    variant === 'admin'
      ? 'Los datos de esta cata privada se borrarán en unos días. Descarga el informe completo ahora y guárdalo o envíalo por WhatsApp.'
      : 'Los datos de esta cata privada se borrarán en unos días. Descarga tu informe ahora y guárdalo en tu dispositivo.'

  return (
    <aside
      role="status"
      className="rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3.5 text-amber-950 shadow-sm"
    >
      <div className="flex gap-3 items-start">
        <TriangleAlert className="size-5 shrink-0 text-amber-700 mt-0.5" aria-hidden />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
            Aviso importante
          </p>
          <p className="text-sm font-semibold leading-relaxed">{text}</p>
          {downloadHref && (
            <Link
              to={downloadHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-3 py-2 text-xs font-extrabold text-white hover:bg-amber-900"
            >
              <Download className="size-3.5" />
              {downloadLabel ??
                (variant === 'admin'
                  ? 'Descargar informe de cata'
                  : 'Descargar mi informe')}
            </Link>
          )}
        </div>
      </div>
    </aside>
  )
}
