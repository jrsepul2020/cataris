import type { QualityTone } from './criteria'

/** Tono suave en reposo (el color vivo queda para el pulsado) */
export const TONE_IDLE: Record<QualityTone, string> = {
  excelente: 'bg-[#c9eed8] text-[#0f4f2e] border-[#a4e0bd]',
  muy_bueno: 'bg-[#dcf0bf] text-[#34590f] border-[#c3e496]',
  bueno: 'bg-[#ffeeb0] text-[#6b4e00] border-[#f8dd7c]',
  adecuado: 'bg-[#ffd9bd] text-[#7f360a] border-[#fcbf92]',
  insuficiente: 'bg-[#ffcfd4] text-[#8a1822] border-[#f9adb5]',
}

/** Color vivo al pulsar */
export const TONE_ACTIVE: Record<QualityTone, string> = {
  excelente: 'bg-[#1f9d5c] text-white border-[#1f9d5c] shadow-md',
  muy_bueno: 'bg-[#76b82a] text-white border-[#76b82a] shadow-md',
  bueno: 'bg-[#f2b705] text-[#3b2a00] border-[#f2b705] shadow-md',
  adecuado: 'bg-[#f57c22] text-white border-[#f57c22] shadow-md',
  insuficiente: 'bg-[#e5394a] text-white border-[#e5394a] shadow-md',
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
