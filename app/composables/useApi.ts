/**
 * useApi — punto unico di passaggio per tutte le chiamate al backend.
 *
 * Nessuna pagina dovrebbe chiamare $fetch o useFetch direttamente: passando
 * tutte da qui, cinque cose restano identiche ovunque e si correggono in un
 * posto solo quando il backend cambia.
 *
 *   1. l'indirizzo del backend
 *   2. il token allegato nell'header Authorization
 *   3. il tempo massimo di attesa
 *   4. la traduzione degli errori in messaggi leggibili
 *   5. la disconnessione automatica quando la sessione scade
 *
 * Il punto 5 e' quello che rende il composable non facoltativo: se la regola
 * vivesse in trenta pagine, basterebbe che una se la dimenticasse perche'
 * l'utente resti davanti a una schermata vuota senza capire perche'.
 *
 * Questo file e' condiviso da tutto il gruppo: si modifica solo insieme
 * (sezione 12 del piano).
 */

// Errore con un messaggio gia' pronto da mostrare all'utente.
// Le pagine possono limitarsi a stampare err.message senza interpretare nulla.
export class ApiError extends Error {
  constructor(message: string, readonly statusCode?: number) {
    super(message)
    this.name = 'ApiError'
  }
}

// La forma delle risposte riuscite del backend (sezione 6.1 del piano):
// { success: true, data: { ... } }
type ApiSuccess<T> = { success: true, data: T }

type FetchOptions = Parameters<typeof $fetch.raw>[1]

export function useApi() {
  const config = useRuntimeConfig()

  // Il token vive in un cookie e non in localStorage: e' leggibile anche dal
  // server, quindi la scelta regge se un domani qualche pagina tornera' a
  // essere renderizzata lato server. Le opzioni stanno qui una volta sola,
  // cosi' non possono divergere fra un punto e l'altro dell'applicazione.
  const token = useCookie<string | null>('mt_token', {
    maxAge: 60 * 60 * 8,
    sameSite: 'lax',
  })

  // Stessa regola del middleware del backend: sotto /api/public/ non serve
  // essere autenticati. Serve a distinguere i due significati del 401:
  // su una rotta pubblica vuol dire "credenziali sbagliate", su una protetta
  // vuol dire "sessione scaduta" e va gestito con una disconnessione.
  function isPublicRoute(url: string): boolean {
    return url.startsWith('/api/public/')
  }

  async function toApiError(err: unknown, url: string): Promise<ApiError> {
    const e = err as { statusCode?: number, data?: { message?: string }, name?: string }

    // Attesa scaduta. La causa piu' frequente e' Redis spento: in quel caso il
    // backend non risponde affatto invece di rispondere con un errore.
    if (e?.name === 'TimeoutError' || e?.name === 'AbortError') {
      return new ApiError('Il backend non ha risposto in tempo. Controlla che sia avviato e che Redis sia in funzione.')
    }

    // Nessun codice di stato: la richiesta non e' proprio arrivata a destinazione.
    if (e?.statusCode === undefined) {
      return new ApiError(`Impossibile raggiungere il backend su ${config.public.apiBase}.`)
    }

    // 401 su rotta protetta: il token non vale piu'. Si cancella e si torna al
    // login. Il 403 invece NON disconnette: significa "so chi sei, ma questo
    // non ti compete", e rimandare al login confonderebbe l'utente.
    if (e.statusCode === 401 && !isPublicRoute(url)) {
      token.value = null
      await navigateTo('/login')
      return new ApiError('Sessione scaduta. Accedi di nuovo.', 401)
    }

    // Il backend manda messaggi gia' in italiano e pensati per l'utente finale,
    // ma solo dove usa createError. Dove lancia errori grezzi (per esempio nel
    // signup) Nitro li sanifica e arriva la stringa "Server Error", che a chi
    // legge non dice nulla: in quel caso e' meglio il messaggio generico.
    const messaggioDalBackend = e.data?.message
    if (messaggioDalBackend && messaggioDalBackend !== 'Server Error') {
      return new ApiError(messaggioDalBackend, e.statusCode)
    }

    // Rete di sicurezza, se arrivasse un errore senza messaggio.
    const generici: Record<number, string> = {
      400: 'Dati non validi.',
      401: 'Email o password non corretti.',
      403: 'Non hai i permessi per questa operazione.',
      404: 'Non esiste o e\' stato rimosso.',
      409: 'Esiste gia\' un elemento con questi dati.',
      422: 'Dati non accettati. Se ti stai registrando, l\'email potrebbe essere gia\' in uso.',
      500: 'Errore del server. Riprova fra qualche istante.',
    }
    return new ApiError(generici[e.statusCode] ?? 'Operazione non riuscita.', e.statusCode)
  }

  /**
   * Chiamata che restituisce la risposta HTTP intera, header compresi.
   * Serve solo quando gli header contano davvero: il caso tipico e' il login,
   * dove il token non sta nel corpo ma nell'header Authorization.
   */
  async function raw<T>(url: string, options: FetchOptions = {}) {
    try {
      return await $fetch.raw<T>(url, {
        baseURL: config.public.apiBase,
        timeout: 10_000,
        ...options,
        headers: {
          ...(token.value ? { Authorization: `Bearer ${token.value}` } : {}),
          ...options?.headers,
        },
      })
    }
    catch (err) {
      throw await toApiError(err, url)
    }
  }

  /**
   * Chiamata normale: restituisce direttamente il contenuto di data.
   * E' quella che useranno quasi tutte le pagine.
   *
   *   const checks = await api('/api/physical-checks?clientId=' + id)
   */
  async function api<T>(url: string, options: FetchOptions = {}): Promise<T> {
    const response = await raw<ApiSuccess<T>>(url, options)
    return response._data!.data
  }

  return { api, raw, token }
}
