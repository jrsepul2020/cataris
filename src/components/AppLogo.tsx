import { BrandMark } from './BrandMark'

export function AppLogo({ logo, className = 'size-11' }: { logo: string | null; className?: string }) {
  if (logo) {
    return (
      <img
        src={logo}
        alt=""
        className={`${className} shrink-0 rounded-2xl object-contain bg-white ring-1 ring-stone-200 shadow-sm`}
      />
    )
  }
  return <BrandMark className={`${className} shadow-sm ring-1 ring-stone-200/80`} alt="" />
}

/** Reduce la imagen a un PNG cuadrado (encaja sin recortar) para guardarla en localStorage */
export function resizeLogo(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')!
      const scale = Math.min(size / img.width, size / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    img.src = url
  })
}
