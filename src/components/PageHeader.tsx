import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  titleClassName = 'text-[1.75rem] sm:text-4xl',
  subtitleClassName = '',
}: {
  eyebrow?: ReactNode
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
  titleClassName?: string
  subtitleClassName?: string
}) {
  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-brand-light via-brand to-brand-dark text-white">
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-white/[0.04]" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-16 sm:pt-9 sm:pb-20 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              {eyebrow}
            </div>
          )}
          <h1 className={`mt-1 font-black tracking-tight leading-tight ${titleClassName}`}>
            {title}
          </h1>
          {subtitle && (
            <p className={`mt-1.5 text-sm sm:text-[15px] text-brand-muted/80 ${subtitleClassName}`}>{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

/** Contenedor de contenido que se solapa con la cabecera */
export function PageBody({ children }: { children: ReactNode }) {
  return (
    <div className="relative max-w-6xl mx-auto px-3 sm:px-8 -mt-10 sm:-mt-12 pb-10 space-y-5 sm:space-y-6">
      {children}
    </div>
  )
}

export function Card({
  title,
  action,
  children,
  className = '',
  bodyClassName = '',
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section
      className={`min-w-0 max-w-full overflow-hidden rounded-2xl bg-white border border-stone-200/70 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-18px_rgb(26_67_46/0.25)] ${className}`}
    >
      {title && (
        <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-stone-100 min-w-0">
          <h2 className="min-w-0 flex-1 text-[12px] sm:text-[13px] font-extrabold uppercase tracking-[0.1em] text-stone-500 leading-snug">
            {title}
          </h2>
          {action && <div className="shrink-0 max-w-[40%]">{action}</div>}
        </div>
      )}
      <div className={`min-w-0 ${bodyClassName}`}>{children}</div>
    </section>
  )
}
