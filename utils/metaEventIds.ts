// event_id compartidos entre el pixel (navegador) y la Conversion API
// (server/utils/metaCapi.ts): con el mismo id Meta cuenta un solo evento.
export function metaEventIds(codigo: string) {
  return {
    completeRegistration: `reg-${codigo}`,
    startTrial: `trial-${codigo}`,
  }
}
