/**
 * Gli appuntamenti: la forma del dato, la divisione fra in programma e
 * passati, le etichette, e il file .ics per aggiungerli al calendario del
 * telefono (che porta con sé il promemoria).
 *
 * Attenzione a un'incoerenza del backend: le RICHIESTE usano camelCase
 * (clientId, scheduledAt, appointmentType), le RISPOSTE snake_case
 * (client_id, scheduled_at, appointment_type).
 */

export type TipoAppuntamento = 'allenamento' | 'valutazione' | 'consulenza_nutrizionale' | 'altro'

/** Una riga di mt_appointments, come la restituisce il backend. */
export type Appuntamento = {
  id: string
  client_id: string
  staff_id: string | null
  appointment_type: TipoAppuntamento
  custom_type: string | null
  scheduled_at: string
  duration_minutes: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

export const TIPI: Record<TipoAppuntamento, { label: string, icona: string }> = {
  allenamento: { label: 'Allenamento', icona: 'i-lucide-dumbbell' },
  valutazione: { label: 'Valutazione', icona: 'i-lucide-clipboard-check' },
  consulenza_nutrizionale: { label: 'Consulenza nutrizionale', icona: 'i-lucide-apple' },
  altro: { label: 'Altro', icona: 'i-lucide-calendar' },
}

/** Il nome da mostrare: per "altro" la descrizione libera, se c'è. */
export function etichettaTipo(a: Pick<Appuntamento, 'appointment_type' | 'custom_type'>): string {
  if (a.appointment_type === 'altro' && a.custom_type?.trim()) return a.custom_type.trim()
  return TIPI[a.appointment_type]?.label ?? 'Appuntamento'
}

export function iconaTipo(tipo: string): string {
  return TIPI[tipo as TipoAppuntamento]?.icona ?? 'i-lucide-calendar'
}

/** Senza durata indicata si considera un'ora: è la durata tipica di una seduta. */
export const DURATA_PREDEFINITA = 60

export function fineAppuntamento(a: Pick<Appuntamento, 'scheduled_at' | 'duration_minutes'>): Date {
  return new Date(new Date(a.scheduled_at).getTime() + (a.duration_minutes ?? DURATA_PREDEFINITA) * 60_000)
}

/**
 * In programma e passati. Un appuntamento resta "in programma" finché non è
 * finito: durante la seduta è ancora quello che conta, non uno passato.
 * In programma dal più vicino; passati dal più recente.
 */
export function dividi(appuntamenti: readonly Appuntamento[], adesso: Date) {
  const t = adesso.getTime()
  const inProgramma = appuntamenti.filter(a => fineAppuntamento(a).getTime() > t)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  const passati = appuntamenti.filter(a => fineAppuntamento(a).getTime() <= t)
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))
  return { inProgramma, passati }
}

const formatoOra = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })
const formatoGiorno = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

/** Mezzanotte locale del giorno di una data: per contare i giorni di calendario. */
const mezzanotte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/**
 * "In corso", "Oggi alle 18:00", "Domani alle 18:00", "Fra 5 giorni",
 * contando i giorni di calendario e non le ventiquattro ore: alle 23 di
 * sera, un appuntamento alle 9 del mattino dopo è "domani".
 */
export function quandoRelativo(a: Pick<Appuntamento, 'scheduled_at' | 'duration_minutes'>, adesso: Date): string {
  const inizio = new Date(a.scheduled_at)
  if (inizio <= adesso && fineAppuntamento(a) > adesso) return 'In corso'
  const giorni = Math.round((mezzanotte(inizio) - mezzanotte(adesso)) / 86_400_000)
  const ora = formatoOra.format(inizio)
  if (giorni === 0) return `Oggi alle ${ora}`
  if (giorni === 1) return `Domani alle ${ora}`
  if (giorni > 1 && giorni < 7) return `Fra ${giorni} giorni`
  if (giorni === -1) return `Ieri alle ${ora}`
  return `${formatoGiorno.format(inizio)} alle ${ora}`
}

/**
 * La sola distanza, per gli elenchi dove la data è già scritta accanto:
 * "In corso", "Oggi", "Domani", "Fra 3 giorni"; oltre la settimana null,
 * perché ripetere la data per intero sarebbe solo rumore.
 */
export function distanzaBreve(a: Pick<Appuntamento, 'scheduled_at' | 'duration_minutes'>, adesso: Date): string | null {
  const inizio = new Date(a.scheduled_at)
  if (inizio <= adesso && fineAppuntamento(a) > adesso) return 'In corso'
  const giorni = Math.round((mezzanotte(inizio) - mezzanotte(adesso)) / 86_400_000)
  if (giorni === 0) return 'Oggi'
  if (giorni === 1) return 'Domani'
  if (giorni > 1 && giorni < 7) return `Fra ${giorni} giorni`
  return null
}

export function dataEstesa(iso: string): string {
  const s = formatoGiorno.format(new Date(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function ora(iso: string): string {
  return formatoOra.format(new Date(iso))
}

// ── File .ics per il calendario ─────────────────────────────

/**
 * Protegge un testo dentro un file .ics (RFC 5545): barra rovesciata, punto e
 * virgola, virgola e a capo hanno un significato nel formato.
 *
 * Sicurezza: le note le scrive il PT, e un a capo non protetto
 * permetterebbe di aggiungere al file righe nuove, cioè campi veri. Per
 * esempio "\nDTSTART:..." sposterebbe l'orario, "BEGIN:VALARM" aggiungerebbe un
 * allarme. Dopo la protezione restano testo.
 */
export function proteggiIcs(testo: string): string {
  return testo
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** 2026-11-17T17:00:00.000Z -> 20261117T170000Z */
function dataIcs(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/**
 * Le righe più lunghe di 75 caratteri vanno spezzate (RFC 5545, 3.1): la
 * continuazione inizia con uno spazio. Si conta sui caratteri, che per il
 * testo italiano bastano.
 */
function piega(riga: string): string {
  const pezzi: string[] = []
  for (let i = 0; i < riga.length; i += i === 0 ? 75 : 74) pezzi.push(riga.slice(i, i + (i === 0 ? 75 : 74)))
  return pezzi.join('\r\n ')
}

/**
 * Il file .ics di un appuntamento, con un promemoria un'ora prima.
 * L'UID resta lo stesso per lo stesso appuntamento: riaggiungendolo, il
 * calendario lo aggiorna invece di duplicarlo.
 */
export function creaIcs(a: Appuntamento, adesso: Date = new Date()): string {
  const titolo = `${etichettaTipo(a)} — MT Gestione Clienti`
  const righe = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MT Gestione Clienti//Appuntamenti//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${proteggiIcs(a.id)}@mt-gestione-clienti`,
    `DTSTAMP:${dataIcs(adesso)}`,
    `DTSTART:${dataIcs(new Date(a.scheduled_at))}`,
    `DTEND:${dataIcs(fineAppuntamento(a))}`,
    `SUMMARY:${proteggiIcs(titolo)}`,
    ...(a.notes?.trim() ? [`DESCRIPTION:${proteggiIcs(a.notes.trim())}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${proteggiIcs(titolo)}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return `${righe.map(piega).join('\r\n')}\r\n`
}

/** "appuntamento-2026-11-17.ics" */
export function nomeFileIcs(a: Pick<Appuntamento, 'scheduled_at'>): string {
  const d = new Date(a.scheduled_at)
  const g = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return `appuntamento-${g}.ics`
}
