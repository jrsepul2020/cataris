import { BrandMark } from './BrandMark'
import { CATARIS_PROMO } from '../lib/catarisPromo'

/** Bloque visible de publicidad CATARIS PRO para informes / impresión. */
export function CatarisPromoBlock({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      className={`rounded-2xl border-2 border-brand/30 bg-brand-soft ${
        compact ? 'p-4' : 'p-5 sm:p-7'
      } print:border print:bg-[#fbf0f3]`}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <BrandMark className={compact ? 'size-12' : 'size-16'} size="md" />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-brand">
            Promocionado por {CATARIS_PROMO.product}
          </p>
          <p className={`mt-1.5 font-black text-stone-900 ${compact ? 'text-base' : 'text-xl sm:text-2xl'}`}>
            {CATARIS_PROMO.tagline}
          </p>
          {!compact && (
            <p className="mt-2 text-sm text-stone-700 leading-relaxed">{CATARIS_PROMO.what}</p>
          )}
        </div>
      </div>

      <ul className={`mt-4 grid gap-2 ${compact ? '' : 'sm:grid-cols-3'}`}>
        {CATARIS_PROMO.types.map((t) => (
          <li
            key={t.id}
            className="rounded-xl bg-white border border-brand/15 px-3 py-2.5 text-xs sm:text-sm"
          >
            <span className="font-extrabold text-brand">{t.title}</span>
            <span className="text-stone-600"> · {t.desc}</span>
          </li>
        ))}
      </ul>

      <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm font-semibold text-stone-800">
        <span>
          Web:{' '}
          <a
            href={CATARIS_PROMO.web}
            target="_blank"
            rel="noopener noreferrer"
            className="font-extrabold text-brand underline underline-offset-2"
          >
            {CATARIS_PROMO.web.replace(/^https?:\/\//, '')}
          </a>
        </span>
        <span className="hidden sm:inline text-stone-300" aria-hidden>
          ·
        </span>
        <span>
          Email:{' '}
          <a
            href={`mailto:${CATARIS_PROMO.email}`}
            className="font-extrabold text-brand underline underline-offset-2"
          >
            {CATARIS_PROMO.email}
          </a>
        </span>
        <span className="hidden sm:inline text-stone-300" aria-hidden>
          ·
        </span>
        <span>
          WhatsApp:{' '}
          <a
            href={CATARIS_PROMO.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="font-extrabold text-brand underline underline-offset-2"
          >
            {CATARIS_PROMO.phoneDisplay}
          </a>
        </span>
      </p>
    </aside>
  )
}
