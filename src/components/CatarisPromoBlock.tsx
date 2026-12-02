import { BrandMark } from './BrandMark'
import { CATARIS_PROMO, catarisWebUrl } from '../lib/catarisPromo'

/** Bloque discreto de publicidad CATARIS PRO para informes / impresión. */
export function CatarisPromoBlock({ compact = false }: { compact?: boolean }) {
  const web = catarisWebUrl()
  return (
    <aside
      className={`rounded-2xl border border-stone-200 bg-stone-50 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } print:border print:bg-white`}
    >
      <div className="flex items-start gap-3">
        <BrandMark className={compact ? 'size-10' : 'size-12'} size="sm" />
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand">
            Promocionado por {CATARIS_PROMO.product}
          </p>
          <p className={`mt-1 font-black text-stone-900 ${compact ? 'text-sm' : 'text-base'}`}>
            {CATARIS_PROMO.tagline}
          </p>
          {!compact && (
            <p className="mt-2 text-xs text-stone-600 leading-relaxed">{CATARIS_PROMO.what}</p>
          )}
        </div>
      </div>
      <ul className={`mt-3 grid gap-1.5 ${compact ? '' : 'sm:grid-cols-3'}`}>
        {CATARIS_PROMO.types.map((t) => (
          <li
            key={t.id}
            className="rounded-lg bg-white border border-stone-100 px-2.5 py-1.5 text-[11px]"
          >
            <span className="font-extrabold text-brand">{t.title}</span>
            <span className="text-stone-500"> · {t.desc}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-stone-500">
        <span className="font-bold text-stone-700">{CATARIS_PROMO.webLabel}:</span>{' '}
        {web || CATARIS_PROMO.defaultWebHint}
        <span className="mx-1.5 text-stone-300">·</span>
        <span className="font-bold text-stone-700">{CATARIS_PROMO.contactLabel}:</span>{' '}
        {CATARIS_PROMO.contactValue}
      </p>
    </aside>
  )
}
