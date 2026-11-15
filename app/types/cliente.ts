/**
 * I clienti visti da amministratore e collaboratore: le righe dell'elenco, il
 * dettaglio, lo stato da mostrare e i filtri. Gli endpoint sono quelli di
 * /api/users; il collaboratore vede solo i clienti che segue, e il filtro lo
 * applica il backend dentro la query.
 */
import type { Profilo } from './profilo'

/** Una riga di GET /api/users. */
export type ClienteRiga = {
  id: string
  name: string
  surname: string | null
  role: string | null
  is_active: boolean
  is_suspended: boolean
  has_pending_payment: boolean
  collaborator_id: string | null
  created_at: string
}

/** La risposta paginata di GET /api/users. */
export type PaginaUtenti = {
  users: ClienteRiga[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/** GET /api/users/:id: il profilo completo, con lo stato amministrativo. */
export type ClienteDettaglio = Omit<Profilo, 'gdpr_marketing_consent'> & {
  is_active: boolean
  is_suspended: boolean
  has_pending_payment: boolean
  collaborator_id: string | null
  updated_at: string
}

export function nomeCompleto(c: { name: string, surname: string | null }): string {
  return [c.name, c.surname].filter(Boolean).join(' ')
}

export type Stato = { label: string, color: 'success' | 'warning' | 'error' | 'neutral' }

/**
 * Gli stati da mostrare, dal più grave. Un cliente sospeso con un pagamento in
 * sospeso li mostra entrambi: sono due informazioni diverse.
 */
export function statiCliente(c: Pick<ClienteRiga, 'is_active' | 'is_suspended' | 'has_pending_payment'>): Stato[] {
  const stati: Stato[] = []
  if (c.is_suspended) stati.push({ label: 'Sospeso', color: 'error' })
  else if (!c.is_active) stati.push({ label: 'Non attivo', color: 'neutral' })
  if (c.has_pending_payment) stati.push({ label: 'Pagamento in sospeso', color: 'warning' })
  if (stati.length === 0) stati.push({ label: 'Attivo', color: 'success' })
  return stati
}

/** Anni compiuti alla data data, oppure null. */
export function eta(nascita: string | null, adesso: Date): number | null {
  if (!nascita) return null
  const n = new Date(`${nascita.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(n.getTime())) return null
  let anni = adesso.getFullYear() - n.getFullYear()
  const compleanno = new Date(adesso.getFullYear(), n.getMonth(), n.getDate())
  if (adesso < compleanno) anni--
  return anni
}

export type FiltroStato = 'tutti' | 'attivi' | 'sospesi'

/** I parametri di GET /api/users per un filtro di stato. */
export function parametriStato(f: FiltroStato): Record<string, string> {
  if (f === 'attivi') return { isActive: 'true', isSuspended: 'false' }
  if (f === 'sospesi') return { isSuspended: 'true' }
  return {}
}
