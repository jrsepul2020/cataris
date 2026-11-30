import { Wine } from 'lucide-react'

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
  return (
    <span
      className={`${className} shrink-0 grid place-items-center rounded-2xl bg-gradient-to-br from-[#8e2440] to-[#5c1528] text-white shadow-md shadow-[#5c1528]/30`}
    >
      <Wine className="size-[45%]" />
    </span>
  )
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
