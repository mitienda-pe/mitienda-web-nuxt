import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { COUNTRY_CONFIGS, DOMAIN_COUNTRY_MAP, DEFAULT_COUNTRY } from '~/config/countries'
import type { CountryCode } from '~/config/countries'
import { metaEventIds } from '~/utils/metaEventIds'

// Conversion API de Meta para los registros de la landing.
//
// Complementa al pixel (utils/trackers.ts), no lo reemplaza: cada evento lleva
// el mismo event_id que el pixel usa en la página de "completar", y Meta
// descarta el duplicado. Lo que aporta es el evento que el navegador no mandó
// (bloqueadores, ITP) y mejor coincidencia por email/teléfono hasheados.
//
// Respeta el consentimiento: si el visitante no aceptó la categoría
// "marketing" del banner, no se envía nada, igual que con el pixel.
//
// Nunca hace fallar el registro: cualquier error se loguea y se ignora.

const GRAPH_VERSION = 'v21.0'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function hasMarketingConsent(event: H3Event): boolean {
  const raw = getCookie(event, 'cc_cookie')
  if (!raw) return false
  try {
    const parsed = JSON.parse(decodeURIComponent(raw))
    return Array.isArray(parsed?.categories) && parsed.categories.includes('marketing')
  } catch {
    return false
  }
}

function countryForRequest(event: H3Event) {
  const config = useRuntimeConfig()
  const host = (getRequestHost(event, { xForwardedHost: true }) || '').split(':')[0]
  const countryCode = DOMAIN_COUNTRY_MAP[host]
    || (config.public.defaultCountry as CountryCode)
    || DEFAULT_COUNTRY
  return COUNTRY_CONFIGS[countryCode]
}

export interface RegistrationLead {
  codigo: string
  email?: string
  telefono?: string // con código de país, solo dígitos o con '+'
  nombre?: string
  pais?: string
}

export async function sendRegistrationToMeta(event: H3Event, lead: RegistrationLead): Promise<void> {
  try {
    const token = useRuntimeConfig().metaCapiToken as string
    const country = countryForRequest(event)
    const pixelId = country?.fbPixelId || ''
    if (!token || !pixelId || !lead.codigo) return
    if (!hasMarketingConsent(event)) return

    const userData: Record<string, unknown> = {
      client_ip_address: getRequestIP(event, { xForwardedFor: true }),
      client_user_agent: getRequestHeader(event, 'user-agent'),
      external_id: [sha256(lead.codigo)],
    }
    const fbp = getCookie(event, '_fbp')
    const fbc = getCookie(event, '_fbc')
    if (fbp) userData.fbp = fbp
    if (fbc) userData.fbc = fbc

    const email = lead.email?.trim().toLowerCase()
    if (email) userData.em = [sha256(email)]
    const phone = lead.telefono?.replace(/\D/g, '')
    if (phone) userData.ph = [sha256(phone)]
    const firstName = lead.nombre?.trim().split(/\s+/)[0]?.toLowerCase()
    if (firstName) userData.fn = [sha256(firstName)]
    const leadCountry = lead.pais?.trim().toLowerCase()
    if (leadCountry) userData.country = [sha256(leadCountry)]

    const ids = metaEventIds(lead.codigo)
    const eventTime = Math.floor(Date.now() / 1000)
    const sourceUrl = getRequestHeader(event, 'referer') || undefined
    const base = { event_time: eventTime, action_source: 'website', event_source_url: sourceUrl, user_data: userData }

    await $fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: 'POST',
      query: { access_token: token },
      body: {
        data: [
          { ...base, event_name: 'CompleteRegistration', event_id: ids.completeRegistration, custom_data: { registration_type: 'otp_verified' } },
          // Meta exige value + currency en StartTrial; la prueba es gratis → 0.
          { ...base, event_name: 'StartTrial', event_id: ids.startTrial, custom_data: { value: 0, currency: country.currency.code } },
        ],
      },
      timeout: 3000,
    })
  } catch (error: any) {
    console.error('Meta CAPI: no se pudo enviar el registro', error?.data?.error?.message || error?.message)
  }
}
