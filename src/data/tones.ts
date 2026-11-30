import type { QualityTone } from './criteria'

/** Tono suave en reposo (el color vivo queda para el pulsado) */
export const TONE_IDLE: Record<QualityTone, string> = {
  excelente: 'bg-[#f0faf4] text-[#2c6448] border-[#d9f0e2]',
  muy_bueno: 'bg-[#f4faeb] text-[#4a6b26] border-[#e2f0cf]',
  bueno: 'bg-[#fffae8] text-[#7d6418] border-[#f8ecc2]',
  adecuado: 'bg-[#fff4ec] text-[#8c4d22] border-[#fbe1cf]',
  insuficiente: 'bg-[#fff1f2] text-[#93353e] border-[#f9d8db]',
}

/** Color al pulsar (algo más sobrio que el vivo puro) */
export const TONE_ACTIVE: Record<QualityTone, string> = {
  excelente: 'bg-[#3c9a69] text-white border-[#3c9a69] shadow-md',
  muy_bueno: 'bg-[#8ab456] text-white border-[#8ab456] shadow-md',
  bueno: 'bg-[#e6bd45] text-[#3b2a00] border-[#e6bd45] shadow-md',
  adecuado: 'bg-[#e58e4f] text-white border-[#e58e4f] shadow-md',
  insuficiente: 'bg-[#d95963] text-white border-[#d95963] shadow-md',
}

/** Cabeceras de calidad: fondo pastel y letra oscura de su color */
export const TONE_HEADER: Record<QualityTone, string> = {
  excelente: 'bg-[#dcf6e7] text-[#145c37]',
  muy_bueno: 'bg-[#ebf7da] text-[#3d6a14]',
  bueno: 'bg-[#fff5cf] text-[#7a5900]',
  adecuado: 'bg-[#ffe8d6] text-[#94430f]',
  insuficiente: 'bg-[#ffe0e3] text-[#9a1f29]',
}

/** Fondo de color para la etiqueta de cada bloque (letra blanca) */
export const CATEGORY_COLOR: Record<string, string> = {
  vista: '#d9861c',
  olfato: '#8e5bc9',
  sabor: '#2a9460',
  global: '#cf4848',
}

export const TOTAL_SCORE_COLOR = 'text-[#c0392b]'
export const DONE_CHECK = 'bg-[#1f9d5c] border-[#1f9d5c] text-white'
