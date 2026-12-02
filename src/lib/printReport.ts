export function printReport() {
  window.print()
}

export function enterProjection(el?: HTMLElement | null) {
  const node = el ?? document.documentElement
  if (!node.requestFullscreen) return false
  void node.requestFullscreen().catch(() => {
    /* móvil / denegado: el usuario sigue viendo la página a pantalla casi completa */
  })
  return true
}

export function exitProjection() {
  if (document.fullscreenElement) void document.exitFullscreen()
}
