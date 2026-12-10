import { DOMAIN_COUNTRY_MAP } from '~/config/countries'

// Umami (analytics.mitienda.pe) es la analítica propia de la landing: no usa
// cookies ni guarda datos personales, así que carga SIN esperar al banner de
// consentimiento, a diferencia de GA y el píxel de Meta. Por eso sus números
// salen más altos que los de GA: GA solo ve a quien aceptó cookies.
//
// `data-domains` limita el registro a los dominios de producción: localhost,
// los previews de Netlify y cualquier copia de la página no ensucian el
// reporte. Los cambios de ruta de Nuxt (pushState) los registra el script solo.
export default defineNuxtPlugin(() => {
  const { umamiWebsiteId, umamiScriptUrl } = useRuntimeConfig().public
  if (!umamiWebsiteId || document.querySelector('script[data-website-id]')) return

  const script = document.createElement('script')
  script.src = umamiScriptUrl as string
  script.defer = true
  script.dataset.websiteId = umamiWebsiteId as string
  script.dataset.domains = Object.keys(DOMAIN_COUNTRY_MAP).join(',')
  document.head.appendChild(script)
})
