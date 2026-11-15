/**
 * L'agenda del trainer: raggruppare per giorno, convertire data e ora,
 * trovare le sovrapposizioni, costruire il corpo delle richieste.
 * Ricorda: le richieste degli appuntamenti sono in camelCase, le risposte in
 * snake_case.
 */
import type { Appuntamento, TipoAppuntamento } from './appuntamento'
import { DURATA_PREDEFINITA, fineAppuntamento } from './appuntamento'
import { isoInGiorno, oggiInGiorno } from './misurazione'

const mezzanotte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const formatoGiorno = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

/** "Oggi", "Domani", "Ieri", altrimenti "Martedì 17 novembre". */
export function etichettaGiorno(giorno: string, adesso: Date): string {
  const [a, m, g] = giorno.split('-').map(Number)
  const d = new Date(a!, m! - 1, g!)
  const diff = Math.round((d.getTime() - mezzanotte(adesso)) / 86_400_000)
  if (diff === 0) return 'Oggi'
  if (diff === 1) return 'Domani'
  if (diff === -1) return 'Ieri'
  const s = formatoGiorno.format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export type GiornoAgenda = { giorno: string, etichetta: string, appuntamenti: Appuntamento[] }

/**
 * Gli appuntamenti raggruppati per giorno locale. Dentro ogni giorno in ordine
 * di ora; i giorni in ordine crescente, o decrescente per i passati.
 */
export function raggruppaPerGiorno(appuntamenti: readonly Appuntamento[], adesso: Date, verso: 'crescente' | 'decrescente' = 'crescente'): GiornoAgenda[] {
  const gruppi = new Map<string, Appuntamento[]>()
  for (const a of appuntamenti) {
    const g = isoInGiorno(a.scheduled_at)
    const l = gruppi.get(g)
    if (l) l.push(a)
    else gruppi.set(g, [a])
  }
  const s = verso === 'crescente' ? 1 : -1
  return [...gruppi.entries()]
    .sort(([a], [b]) => s * a.localeCompare(b))
    .map(([giorno, l]) => ({
      giorno,
      etichetta: etichettaGiorno(giorno, adesso),
      appuntamenti: [...l].sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at)),
    }))
}

/** Giorno 'AAAA-MM-GG' e ora 'HH:MM' locali -> ISO. */
export function dataOraInIso(giorno: string, ora: string): string {
  const [a, m, g] = giorno.split('-').map(Number)
  const [h, min] = ora.split(':').map(Number)
  return new Date(a!, m! - 1, g!, h!, min!).toISOString()
}

/** ISO -> ora locale 'HH:MM'. */
export function isoInOra(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * Gli appuntamenti che si accavallano con [inizio, inizio + durata).
 * Due appuntamenti uno dopo l'altro (fine == inizio) non si accavallano.
 */
export function sovrapposizioni(inizioIso: string, elenco: readonly Appuntamento[], escludi?: string, durataMinuti = DURATA_PREDEFINITA): Appuntamento[] {
  const inizio = new Date(inizioIso).getTime()
  const fine = inizio + durataMinuti * 60_000
  return elenco.filter(a => a.id !== escludi
    && new Date(a.scheduled_at).getTime() < fine
    && fineAppuntamento(a).getTime() > inizio)
}

export type ValoriAppuntamento = {
  clientId: string | undefined
  tipo: TipoAppuntamento | undefined
  personalizzato: string
  giorno: string
  ora: string
  note: string
}

export type EsitoAppuntamento =
  | { ok: true, corpo: Record<string, string> }
  | { ok: false, problemi: string[] }

/**
 * Valida e costruisce il corpo, in camelCase. In creazione non si accettano
 * orari già passati (sarebbe quasi sempre un errore di data); in modifica sì,
 * perché si può correggere un appuntamento già avvenuto. In modifica si manda
 * solo ciò che è cambiato; le note svuotate diventano "" perché il backend non
 * accetta null.
 */
export function corpoAppuntamento(v: ValoriAppuntamento, iniziale: Appuntamento | null, adesso: Date): EsitoAppuntamento {
  const problemi: string[] = []
  if (!iniziale && !v.clientId) problemi.push('Scegli il cliente.')
  if (!v.tipo) problemi.push('Scegli il tipo di appuntamento.')
  if (v.tipo === 'altro' && !v.personalizzato.trim()) problemi.push('Per "Altro" scrivi di che appuntamento si tratta.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.giorno)) problemi.push('Indica il giorno.')
  if (!/^\d{2}:\d{2}$/.test(v.ora)) problemi.push('Indica l\'ora.')
  if (problemi.length) return { ok: false, problemi }

  const scheduledAt = dataOraInIso(v.giorno, v.ora)
  if (!iniziale && new Date(scheduledAt).getTime() < adesso.getTime() - 5 * 60_000) {
    return { ok: false, problemi: ['L\'orario è già passato: controlla giorno e ora.'] }
  }

  const corpo: Record<string, string> = {}
  if (!iniziale) {
    corpo.clientId = v.clientId!
    corpo.appointmentType = v.tipo!
    corpo.scheduledAt = scheduledAt
    if (v.tipo === 'altro') corpo.customType = v.personalizzato.trim()
    if (v.note.trim()) corpo.notes = v.note.trim()
  }
  else {
    if (v.tipo !== iniziale.appointment_type) corpo.appointmentType = v.tipo!
    if (v.tipo === 'altro' && v.personalizzato.trim() !== (iniziale.custom_type ?? '')) corpo.customType = v.personalizzato.trim()
    if (new Date(scheduledAt).getTime() !== new Date(iniziale.scheduled_at).getTime()) corpo.scheduledAt = scheduledAt
    if (v.note.trim() !== (iniziale.notes ?? '')) corpo.notes = v.note.trim()
  }
  return { ok: true, corpo }
}

/** Il giorno minimo dell'input data in creazione: oggi. */
export const oggi = oggiInGiorno
