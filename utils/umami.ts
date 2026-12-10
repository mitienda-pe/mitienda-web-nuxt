declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number | boolean>) => void }
  }
}

/**
 * Evento personalizado de Umami. Los nombres son los pasos del embudo que lee
 * el superadmin (Analítica de la landing): renombrarlos parte el histórico.
 *
 * Si el script todavía no cargó, el evento se pierde: Umami no tiene cola como
 * gtag. Para los pasos del registro no importa, porque ocurren segundos
 * después de cargar la página.
 */
export function umamiTrack(event: string, data?: Record<string, string | number | boolean>): void {
  if (!import.meta.client) return
  window.umami?.track(event, data)
}
