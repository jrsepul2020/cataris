/** Sello CATARIS PRO — icono de marca por defecto */
export const BRAND_MARK_SRC = '/brand/cataris-pro-256.png'
export const BRAND_MARK_SRC_SM = '/brand/cataris-pro-128.png'

export function BrandMark({
  className = 'size-11',
  alt = 'CATARIS',
  size = 'md',
}: {
  className?: string
  alt?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const src = size === 'sm' ? BRAND_MARK_SRC_SM : BRAND_MARK_SRC
  return (
    <img
      src={src}
      alt={alt}
      className={`${className} shrink-0 rounded-full object-cover bg-white`}
      draggable={false}
    />
  )
}
