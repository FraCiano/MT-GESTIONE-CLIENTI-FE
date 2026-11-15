/**
 * Middleware di accesso, globale: gira prima che QUALUNQUE pagina venga
 * disegnata, a ogni cambio di indirizzo.
 *
 * Risponde alla domanda "puoi stare qui": chi non ha il token viene mandato
 * al login, chi ce l'ha non deve rivedere il modulo di accesso, e chi non ha
 * il ruolo giusto non entra in una pagina che non gli compete.
 *
 * Il controllo sul ruolo è la parte che si dimentica più spesso: nascondere
 * un pulsante non è protezione, perché la pagina resta raggiungibile
 * scrivendo l'indirizzo a mano.
 *
 * Il file si chiama .global perché valga ovunque senza doverlo dichiarare in
 * ogni pagina.
 */

import type { UserRole } from '~/stores/user'

// Pagine raggiungibili senza aver effettuato l'accesso.
const ROTTE_PUBBLICHE = ['/login', '/registrazione']

// Pagine riservate a certi ruoli. Chi non è nell'elenco riceve un rifiuto.
// Le voci si aggiungono man mano che nascono le sezioni riservate.
const ROTTE_PER_RUOLO: Record<string, UserRole[]> = {
  '/clienti': ['ADMIN', 'COLLABORATOR'],
  '/agenda': ['ADMIN', 'COLLABORATOR'],
  '/esercizi/nuovo': ['ADMIN', 'COLLABORATOR'],
}

// Pagine riservate che non si riconoscono da un prefisso, perché in mezzo
// c'è un identificativo: /esercizi/<id> è per tutti, /esercizi/<id>/modifica no.
const PERCORSI_PER_RUOLO: { percorso: RegExp, ruoli: UserRole[] }[] = [
  { percorso: /^\/esercizi\/[^/]+\/modifica\/?$/, ruoli: ['ADMIN', 'COLLABORATOR'] },
]

export default defineNuxtRouteMiddleware(async (to) => {
  const { token } = useApi()
  const user = useUserStore()

  const ePubblica = ROTTE_PUBBLICHE.some(r => to.path === r || to.path.startsWith(`${r}/`))

  // Senza token non si entra da nessuna parte, tranne le pagine pubbliche.
  if (!token.value) {
    return ePubblica ? undefined : navigateTo('/login')
  }

  // Il token c'è ma lo store è vuoto: è appena stata ricaricata la pagina.
  // Lo store vive in memoria e si azzera, il cookie no: si ricostruisce.
  if (!user.isLoggedIn) {
    try {
      await user.fetchMe()
    }
    catch {
      // Token non più valido: il composable ha già cancellato il cookie e
      // avviato il ritorno al login.
      return
    }
  }

  // Chi è già dentro non deve rivedere il modulo di accesso.
  if (ePubblica) {
    return navigateTo('/')
  }

  // Controllo del ruolo sulle sezioni riservate.
  const ruoliAmmessi = Object.entries(ROTTE_PER_RUOLO)
    .find(([prefisso]) => to.path === prefisso || to.path.startsWith(`${prefisso}/`))?.[1]
    ?? PERCORSI_PER_RUOLO.find(r => r.percorso.test(to.path))?.ruoli

  if (ruoliAmmessi && user.role && !ruoliAmmessi.includes(user.role)) {
    // Non è una disconnessione: l'utente è riconosciuto, semplicemente quella
    // pagina non gli compete. Rimandarlo al login sarebbe fuorviante.
    return abortNavigation({
      statusCode: 403,
      message: 'Questa sezione non e\' accessibile con il tuo ruolo.',
    })
  }
})
