import type { Obiettivo } from '~/types/misurazione'

/**
 * Store dell'utente collegato.
 *
 * Risponde alla domanda "chi sei": id, nome e ruolo dell'utente, disponibili
 * a tutte le pagine senza che ciascuna li richieda al backend.
 *
 * Perché serve: al login il backend risponde con { id, email, role }, ma
 * quelle informazioni vanno tenute da qualche parte. Senza, la dashboard non
 * sa che nome mostrare né quale menu costruire, e non abbiamo l'id da passare
 * agli endpoint che lo richiedono (per esempio client_id nei check fisici).
 *
 * Attenzione: uno store vive nella memoria del browser e si svuota a ogni
 * ricaricamento della pagina. Il cookie col token invece sopravvive. Per
 * questo esiste fetchMe(): ricostruisce lo store partendo dal token.
 */

export type UserRole = 'ADMIN' | 'COLLABORATOR' | 'CLIENTE'

type Profile = {
  id: string
  role: UserRole
  fullName: string
  email: string | null
}

// La risposta di GET /api/ping, che oltre a confermare il token restituisce
// il profilo dell'utente: la usiamo per ricostruire lo store dopo un
// ricaricamento, perché un endpoint dedicato non esiste ancora.
type PingData = {
  message: string
  user: { id: string, role: UserRole, full_name: string }
}

type LoginData = { id: string, email: string, role: UserRole }

export const useUserStore = defineStore('user', () => {
  const profile = ref<Profile | null>(null)
  const loading = ref(false)

  const isLoggedIn = computed(() => profile.value !== null)
  const role = computed(() => profile.value?.role ?? null)
  const isAdmin = computed(() => role.value === 'ADMIN')
  const isCollaborator = computed(() => role.value === 'COLLABORATOR')
  const isClient = computed(() => role.value === 'CLIENTE')

  /**
   * Esegue l'accesso e riempie lo store.
   * Il token non viene restituito nel corpo ma nell'header Authorization:
   * viene letto qui e conservato nel cookie gestito dal composable.
   */
  async function login(email: string, password: string) {
    const { raw, token } = useApi()
    loading.value = true

    try {
      const response = await raw<{ success: true, data: LoginData }>(
        '/api/public/auth/login',
        { method: 'POST', body: { email, password } },
      )

      const authHeader = response.headers.get('authorization')
      if (!authHeader) {
        throw new Error(
          'Accesso riuscito, ma il token non e\' leggibile dal browser. '
          + 'Al backend manca l\'header Access-Control-Expose-Headers: Authorization.',
        )
      }

      token.value = authHeader.replace(/^Bearer\s+/i, '')

      const dati = response._data!.data
      profile.value = {
        id: dati.id,
        email: dati.email,
        role: dati.role,
        // Il login non restituisce il nome: si recupera subito dopo.
        fullName: dati.email,
      }

      // Completa il profilo col nome vero. Se fallisce non è grave:
      // l'accesso è comunque avvenuto.
      await fetchMe().catch(() => {})

      return profile.value
    }
    finally {
      loading.value = false
    }
  }

  /**
   * Ricostruisce lo store partendo dal token già presente nel cookie.
   * Va chiamata all'avvio dell'applicazione e dopo ogni ricaricamento.
   */
  async function fetchMe() {
    const { api, token } = useApi()
    if (!token.value) {
      profile.value = null
      return null
    }

    loading.value = true
    try {
      const dati = await api<PingData>('/api/ping')
      profile.value = {
        id: dati.user.id,
        role: dati.user.role,
        fullName: dati.user.full_name,
        email: profile.value?.email ?? null,
      }
      return profile.value
    }
    finally {
      loading.value = false
    }
  }

  /**
   * Dice se il profilo di allenamento e' gia' stato compilato.
   *   true  -> completo
   *   false -> da completare
   *   null  -> non lo sappiamo (endpoint non ancora disponibile)
   *
   * Il criterio e' la presenza dell'altezza: si valorizza solo durante
   * l'onboarding, quindi se c'e' l'onboarding e' stato fatto. Cosi' evitiamo
   * di chiedere al backend una colonna in piu' solo per ricordarcelo.
   */
  const profiloCompleto = ref<boolean | null>(null)

  /**
   * L'obiettivo del cliente (lifestyle_goal). Serve a leggere le variazioni
   * delle misurazioni: per chi mette massa un chilo in piu' e' un progresso,
   * per chi dimagrisce e' il contrario. Arriva dalla stessa richiesta che
   * verifica il profilo, quindi non costa una chiamata in piu'.
   */
  const obiettivo = ref<Obiettivo | null>(null)
  /** Distinto da obiettivo === null, che e' un esito legittimo (non impostato). */
  const obiettivoCaricato = ref(false)

  async function verificaProfiloCompleto() {
    const { api, token } = useApi()
    if (!token.value) {
      profiloCompleto.value = null
      return null
    }

    try {
      const dati = await api<{ height: number | null, lifestyle_goal: Obiettivo | null }>('/api/users/me')
      profiloCompleto.value = dati.height !== null && dati.height !== undefined
      obiettivo.value = dati.lifestyle_goal ?? null
      obiettivoCaricato.value = true
    }
    catch {
      // L'endpoint non esiste ancora: restiamo nel dubbio invece di dare una
      // risposta sbagliata.
      profiloCompleto.value = null
    }
    return profiloCompleto.value
  }

  /**
   * Carica l'obiettivo una volta sola. Le pagine che colorano le variazioni lo
   * chiamano senza preoccuparsi se qualcun altro l'ha gia' fatto.
   */
  async function caricaObiettivo() {
    if (!obiettivoCaricato.value) await verificaProfiloCompleto()
    return obiettivo.value
  }

  /** Cancella token e profilo, e riporta al login. */
  async function logout() {
    const { token } = useApi()
    token.value = null
    profile.value = null
    profiloCompleto.value = null
    obiettivo.value = null
    obiettivoCaricato.value = false
    // I clienti aperti da amministratore e collaboratore restano in una
    // memoria condivisa: all'uscita si svuota, perché chi entra dopo nella
    // stessa scheda del browser potrebbe non avere diritto di vederli.
    svuotaClienti()
    await navigateTo('/login')
  }

  return {
    profile, loading, profiloCompleto, obiettivo,
    isLoggedIn, role, isAdmin, isCollaborator, isClient,
    login, fetchMe, logout, verificaProfiloCompleto, caricaObiettivo,
  }
})
