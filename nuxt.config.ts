// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',

  ssr: true,

  modules: [
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxt/content',
  ],

  css: [
    'bootstrap/dist/css/bootstrap.min.css',
    '~/assets/css/variables.css',
    '~/assets/css/base.css',
    '~/assets/css/components.css',
  ],

  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      meta: [
        { name: 'keywords', content: 'tienda virtual, comercio electrónico, tienda online' },
        { name: 'robots', content: 'all' },
        // Dublin Core (generic)
        { name: 'DC.subject', content: 'Comercio electrónico' },
        { name: 'DC.language', content: 'es' },
        { name: 'DC.creator', content: 'Tiendas Virtuales Latinoamérica' },
        { name: 'DC.publisher', content: 'Tiendas Virtuales Latinoamérica' },
        // Twitter card type
        { name: 'twitter:card', content: 'summary' },
        { name: 'twitter:widgets:link-color', content: '#cc0000' },
        { name: 'twitter:widgets:theme', content: 'dark' },
      ],
      script: [],
      link: [
        { rel: 'schema.DC', href: '//purl.org/dc/terms/' },
        // Touch Icons
        { rel: 'apple-touch-icon', sizes: '57x57', href: '/img/apple-touch-icon-57x57.png' },
        { rel: 'apple-touch-icon', sizes: '72x72', href: '/img/apple-touch-icon-72x72.png' },
        { rel: 'apple-touch-icon', sizes: '152x152', href: '/img/apple-touch-icon-152x152.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/img/apple-touch-icon-180x180.png' },
        // Favicons
        { rel: 'icon', href: '/img/favicon.ico' },
        { rel: 'icon', type: 'image/png', href: '/img/favicon-16x16.png', sizes: '16x16' },
        { rel: 'icon', type: 'image/png', href: '/img/favicon-32x32.png', sizes: '32x32' },
        // Google Fonts
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap' },
      ],
    },
  },

  runtimeConfig: {
    // Server-only (not exposed to client)
    apiToken: '',
    mtserviciosUrl: '',
    mtserviciosApiKey: '',
    // Token de la Conversion API de Meta (NUXT_META_CAPI_TOKEN). Vacío = no se envía.
    metaCapiToken: '',
    // Public (exposed to client)
    public: {
      siteUrl: 'https://mitienda.pe',
      defaultCountry: 'PE',
      chatWidgetUrl: 'https://cdn.jsdelivr.net/gh/mitienda-pe/mitienda-chat-widget@v1.2.0/dist',
      // Website "Landing MiTienda / TiendaBox" en Umami: uno solo para los tres
      // dominios, que se separan por hostname en el reporte del superadmin.
      umamiWebsiteId: 'dc4b2268-5f73-4ea4-91e0-5f370add85b3',
      umamiScriptUrl: 'https://analytics.mitienda.pe/script.js',
    },
  },

  routeRules: {
    // All pages use SSR (not prerender) because they need country detection
    // from the Host header to show the correct brand (MiTienda vs TiendaBox)

    // Legacy V1 registration → V2 (preserve SEO/bookmarks)
    '/prueba-gratis': { redirect: { to: '/registro-v2', statusCode: 301 } },
    '/prueba-gratis/**': { redirect: { to: '/registro-v2', statusCode: 301 } },

    // La landing del POS se mudó a pos.mitienda.pe, que ahora es la canónica.
    // Ojo: routeRules no distingue host, así que tiendabox.co/.ec también caen
    // aquí — a una página con marca MiTienda, soles y SUNAT. Por eso el enlace
    // del footer solo se muestra en Perú; esto es solo por si queda un bookmark.
    '/punto-de-venta': { redirect: { to: 'https://pos.mitienda.pe/', statusCode: 301 } },
    '/pos': { redirect: { to: 'https://pos.mitienda.pe/', statusCode: 301 } },

    // Botón "Hablar con un asesor" de las plantillas de WhatsApp (Sent): Meta
    // no acepta enlaces wa.me en los botones, así que pasan por aquí. 302 para
    // poder cambiar el número sin que quede en caché. Lo usan plantillas ya
    // aprobadas: no borrar.
    '/asesor': {
      redirect: {
        to: 'https://wa.me/51967797232?text=Hola%2C%20vengo%20de%20un%20aviso%20de%20MiTienda%20por%20WhatsApp',
        statusCode: 302,
      },
    },
  },

  typescript: {
    strict: true,
  },

  nitro: {
    preset: 'node-server',
  },

  vite: {
    optimizeDeps: {
      include: ['bootstrap'],
    },
  },
})
