export interface UserData {
  nombre: string
  email: string
  telefono: string
  countryCode: string
}

export interface StoreData {
  nombre_tienda: string
  subdominio: string
  categoria: string
  pais: string
  descripcion: string
}

export interface SessionStatus {
  session_id: string
  whatsapp_verified: boolean
  email_verified: boolean
  all_verified: boolean
}

export type RegistrationStep = 1 | 2 | 3 | 4 | 5

export const useRegistrationV2Store = defineStore('registrationV2', () => {
  // Country context
  const { country, countryCode: currentCountry } = useCountry()

  // State
  const sessionId = ref<string | null>(null)
  const currentStep = ref<RegistrationStep>(1)
  const userData = ref<UserData>({
    nombre: '',
    email: '',
    telefono: '',
    countryCode: country.value.phoneCode
  })
  const password = ref('')
  const storeData = ref<StoreData>({
    nombre_tienda: '',
    subdominio: '',
    categoria: '',
    pais: currentCountry.value,
    descripcion: ''
  })
  const whatsappVerified = ref(false)
  const emailVerified = ref(false)
  const codigo = ref<string | null>(null)
  const tiendaUrl = ref<string | null>(null)
  const panelUrl = ref<string | null>(null)
  const magicToken = ref<string | null>(null)

  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // Getters
  // WhatsApp OTP temporarily disabled — only email verification required
  const allVerified = computed(() => emailVerified.value)

  const maskedPhone = computed(() => {
    const phone = userData.value.telefono
    if (phone.length <= 4) return phone
    return '*'.repeat(phone.length - 4) + phone.slice(-4)
  })

  const maskedEmail = computed(() => {
    const email = userData.value.email
    const parts = email.split('@')
    if (parts.length !== 2) return email
    const name = parts[0] || ''
    const domain = parts[1] || ''
    const maskedName = name.slice(0, 2) + '****'
    const domainParts = domain.split('.')
    const ext = domainParts.pop() || ''
    const maskedDomain = domainParts.map(p => p.slice(0, 2) + '***').join('.') + '.' + ext
    return maskedName + '@' + maskedDomain
  })

  // Steps: 1=UserData, 2=Email OTP, 3=Password, 4=StoreData, 5=Success
  // (WhatsApp OTP step temporarily removed)
  const stepLabels = computed(() => [
    { number: 1, label: 'Tus datos' },
    { number: 2, label: 'Email' },
    { number: 3, label: 'Contraseña' },
    { number: 4, label: 'Tu tienda' },
    { number: 5, label: '¡Listo!' }
  ])

  // Actions
  async function startSession(): Promise<{ success: boolean; error?: string }> {
    isLoading.value = true
    error.value = null

    try {
      // Check if email already has an active trial before starting OTP
      const check = await $fetch<Record<string, unknown>>('/api/verificar-email', {
        method: 'POST',
        body: { email: userData.value.email },
        signal: AbortSignal.timeout(10000)
      })

      if (check.has_active_trial) {
        error.value = (check.message as string) || 'Este email ya tiene una prueba gratis activa.'
        return { success: false, error: error.value ?? undefined }
      }

      const result = await $fetch<Record<string, unknown>>('/api/otp/start-session', {
        method: 'POST',
        body: {
          nombre: userData.value.nombre,
          email: userData.value.email,
          telefono: userData.value.telefono
        },
        signal: AbortSignal.timeout(15000)
      })

      if (result.success && result.session_id) {
        sessionId.value = result.session_id as string
        umamiTrack('registro_inicio', { pais: country.value.code })
        return { success: true }
      } else {
        console.error('[startSession] respuesta inesperada de /api/otp/start-session', result)
        const detail = (result.error || result.message) as string | undefined
        error.value = detail || `Respuesta inesperada del servicio: ${JSON.stringify(result).slice(0, 200)}`
        return { success: false, error: error.value ?? undefined }
      }
    } catch (e: any) {
      error.value = e?.data?.data?.error || e?.data?.data?.message || e?.data?.message || 'Error de conexión'
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function sendWhatsAppCode(): Promise<{ success: boolean; error?: string }> {
    if (!sessionId.value) {
      return { success: false, error: 'Sesión no iniciada' }
    }

    isLoading.value = true
    error.value = null

    try {
      const result = await $fetch<Record<string, unknown>>('/api/otp/send-whatsapp', {
        method: 'POST',
        body: {
          session_id: sessionId.value,
          telefono: userData.value.telefono,
          country_code: userData.value.countryCode
        },
        signal: AbortSignal.timeout(15000)
      })

      if (result.success) {
        return { success: true }
      } else {
        error.value = (result.error as string) || 'Error al enviar código'
        return { success: false, error: error.value ?? undefined }
      }
    } catch {
      error.value = 'Error de conexión'
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function sendEmailCode(): Promise<{ success: boolean; error?: string }> {
    if (!sessionId.value) {
      return { success: false, error: 'Sesión no iniciada' }
    }

    isLoading.value = true
    error.value = null

    try {
      const result = await $fetch<Record<string, unknown>>('/api/otp/send-email', {
        method: 'POST',
        body: {
          session_id: sessionId.value,
          email: userData.value.email,
          nombre: userData.value.nombre,
          country: currentCountry.value
        },
        signal: AbortSignal.timeout(15000)
      })

      if (result.success) {
        return { success: true }
      } else {
        error.value = (result.error as string) || 'Error al enviar código'
        return { success: false, error: error.value ?? undefined }
      }
    } catch {
      error.value = 'Error de conexión'
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function verifyCode(type: 'whatsapp' | 'email', code: string): Promise<{ success: boolean; error?: string }> {
    if (!sessionId.value) {
      return { success: false, error: 'Sesión no iniciada' }
    }

    isLoading.value = true
    error.value = null

    try {
      const result = await $fetch<Record<string, unknown>>('/api/otp/verify', {
        method: 'POST',
        body: {
          session_id: sessionId.value,
          type,
          code
        },
        signal: AbortSignal.timeout(15000)
      })

      if (result.success) {
        if (type === 'whatsapp') {
          whatsappVerified.value = true
        } else {
          emailVerified.value = true
        }
        umamiTrack('registro_verificado', { pais: country.value.code, canal: type })
        return { success: true }
      } else {
        error.value = (result.error as string) || 'Código incorrecto'
        return { success: false, error: error.value ?? undefined }
      }
    } catch {
      error.value = 'Error de conexión'
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function createAccount(): Promise<{ success: boolean; codigo?: string; error?: string }> {
    if (!allVerified.value) {
      return { success: false, error: 'Verificaciones pendientes' }
    }

    isLoading.value = true
    error.value = null

    try {
      // origin_store: 1=PE, 2=EC, 3=CO
      const originStoreMap: Record<string, number> = { PE: 1, EC: 2, CO: 3 }
      const originStore = originStoreMap[country.value.code] ?? 1

      const result = await $fetch<Record<string, unknown>>('/api/registro-paso1', {
        method: 'POST',
        body: {
          name: userData.value.nombre,
          email: userData.value.email,
          phone: userData.value.telefono,
          client_password: password.value,
          origin_store: originStore,
          programa: useProgram().code.value || undefined,
          verified: true
        },
        signal: AbortSignal.timeout(15000)
      })

      // API returns error as string '0' or '1', use loose equality
      if (result.error == 0 || result.response === 'success') {
        codigo.value = result.cod as string
        rememberCodigo(codigo.value)
        password.value = '' // Clear password from memory after account creation
        umamiTrack('registro_cuenta_creada', { pais: country.value.code })
        return { success: true, codigo: result.cod as string }
      } else {
        // Strip HTML tags from error message (backend may return HTML)
        const rawMsg = ((result.message || result.msn || 'Error en el registro') as string)
        error.value = rawMsg.replace(/<[^>]*>/g, '')
        return { success: false, error: error.value ?? undefined }
      }
    } catch (e: any) {
      const rawMsg = e?.data?.data?.error || e?.data?.data?.message || e?.data?.message || 'Error de conexión'
      error.value = typeof rawMsg === 'string' ? rawMsg.replace(/<[^>]*>/g, '') : rawMsg
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function saveStoreConfig(): Promise<{ success: boolean; error?: string }> {
    if (!codigo.value) {
      return { success: false, error: 'Código de registro no encontrado' }
    }

    isLoading.value = true
    error.value = null

    try {
      const result = await $fetch<Record<string, unknown>>('/api/guardar-paso2', {
        method: 'POST',
        body: {
          codigo: codigo.value,
          nombre_tienda: storeData.value.nombre_tienda,
          subdominio: storeData.value.subdominio,
          categoria: storeData.value.categoria,
          pais: storeData.value.pais,
          descripcion: storeData.value.descripcion,
          // Solo para la Conversion API de Meta (se hashean en el servidor)
          nombre: userData.value.nombre,
          email: userData.value.email,
          telefono: `${userData.value.countryCode}${userData.value.telefono}`
        },
        signal: AbortSignal.timeout(15000)
      })

      if (result.error === 0 || !result.error) {
        const tienda = result.tienda as { url?: string } | undefined
        tiendaUrl.value = tienda?.url || `https://${storeData.value.subdominio}.${country.value.domain}`

        // Generate magic token for auto-login into the new backoffice
        if (codigo.value) {
          await generateMagicToken(codigo.value)
        }

        currentStep.value = 5
        rememberCodigo(null)
        return { success: true }
      } else {
        error.value = (result.message as string) || 'Error al guardar configuración'
        return { success: false, error: error.value ?? undefined }
      }
    } catch (e: any) {
      // Un 400 de validación trae su motivo; "Error de conexión" queda solo
      // para cuando de verdad no hubo respuesta.
      error.value = e?.data?.data?.message || e?.data?.message || 'Error de conexión'
      return { success: false, error: error.value ?? undefined }
    } finally {
      isLoading.value = false
    }
  }

  async function generateMagicToken(registroCodigo: string): Promise<void> {
    try {
      const result = await $fetch<{ error: number; data?: { token: string; tienda_id?: number } }>(
        '/api/generate-magic-token',
        {
          method: 'POST',
          body: { codigo: registroCodigo },
          signal: AbortSignal.timeout(15000)
        }
      )
      if (result.error === 0 && result.data?.token) {
        magicToken.value = result.data.token
        let url = `${country.value.adminUrl}/auth/magic?token=${result.data.token}`
        if (result.data.tienda_id) {
          url += `&tienda_id=${result.data.tienda_id}`
        }
        panelUrl.value = url
      }
    } catch {
      // Non-fatal: fallback panelUrl so the user is never left without a link
      panelUrl.value = `${country.value.adminUrl}/login`
    }
  }

  async function validateSubdomain(subdomain: string): Promise<{ disponible: boolean; mensaje?: string }> {
    try {
      const result = await $fetch<Record<string, unknown>>('/api/validar-subdominio', {
        method: 'POST',
        body: { subdominio: subdomain },
        signal: AbortSignal.timeout(15000)
      })
      return {
        disponible: result.disponible === true || result.disponible === 1,
        mensaje: (result.mensaje || result.message) as string | undefined
      }
    } catch {
      return { disponible: false, mensaje: 'Error al validar subdominio' }
    }
  }

  // El código une el paso "Contraseña" (crea la cuenta) con "Tu tienda" (crea
  // la tienda). Solo en memoria se perdía al recargar y la cuenta quedaba sin
  // tienda. Va en sessionStorage (no localStorage): en una computadora
  // compartida no debe sobrevivir a la pestaña. Si la cierra, el login lo retoma.
  const CODIGO_KEY = 'mt_registro_codigo'
  function rememberCodigo(value: string | null) {
    try {
      if (value) sessionStorage.setItem(CODIGO_KEY, value)
      else sessionStorage.removeItem(CODIGO_KEY)
    } catch { /* almacenamiento bloqueado: se sigue solo en memoria */ }
  }
  function savedCodigo(): string | null {
    try {
      return sessionStorage.getItem(CODIGO_KEY)
    } catch {
      return null
    }
  }

  /** Retoma el registro en "Tu tienda" con un código (del enlace del login o guardado). */
  function resumeWithCodigo(value: string) {
    reset()
    codigo.value = value
    rememberCodigo(value)
    currentStep.value = 4
  }

  function setStep(step: RegistrationStep) {
    currentStep.value = step
  }

  function nextStep() {
    if (currentStep.value < 5) {
      currentStep.value = (currentStep.value + 1) as RegistrationStep
    }
  }

  function previousStep() {
    if (currentStep.value > 1) {
      // If going back from verification steps, reset session and verifications
      if (currentStep.value <= 3) {
        sessionId.value = null
        whatsappVerified.value = false
        emailVerified.value = false
        currentStep.value = 1 // Go back to step 1 (user data)
      } else {
        currentStep.value = (currentStep.value - 1) as RegistrationStep
      }
    }
  }

  function clearError() {
    error.value = null
  }

  function reset() {
    sessionId.value = null
    currentStep.value = 1
    userData.value = { nombre: '', email: '', telefono: '', countryCode: country.value.phoneCode }
    password.value = ''
    storeData.value = { nombre_tienda: '', subdominio: '', categoria: '', pais: currentCountry.value, descripcion: '' }
    whatsappVerified.value = false
    emailVerified.value = false
    codigo.value = null
    tiendaUrl.value = null
    panelUrl.value = null
    magicToken.value = null
    isLoading.value = false
    error.value = null
  }

  return {
    sessionId,
    currentStep,
    userData,
    password,
    storeData,
    whatsappVerified,
    emailVerified,
    codigo,
    tiendaUrl,
    panelUrl,
    magicToken,
    isLoading,
    error,
    allVerified,
    maskedPhone,
    maskedEmail,
    stepLabels,
    savedCodigo,
    resumeWithCodigo,
    startSession,
    sendWhatsAppCode,
    sendEmailCode,
    verifyCode,
    createAccount,
    saveStoreConfig,
    generateMagicToken,
    validateSubdomain,
    setStep,
    nextStep,
    previousStep,
    clearError,
    reset
  }
})
