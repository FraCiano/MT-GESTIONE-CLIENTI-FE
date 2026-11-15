/**
 * La scheda di allenamento: la forma del dato annidato che restituisce il
 * backend, e la logica pura per ordinarlo e per capire quale sessione tocca
 * oggi. La usano la pagina del cliente e, più avanti, l'editor del PT.
 */
import type { Esercizio } from './esercizio'

/** Una riga di mt_workout_plans, come arriva dall'elenco. */
export type SchedaRiepilogo = {
  id: string
  client_id: string
  name: string
  description: string | null
  status: 'active' | 'archived'
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type EsercizioSessione = {
  id: string
  session_id: string
  exercise_id: string
  sets: number
  /** Testo e non numero: ammette "8-10", "max", "30 sec". */
  reps: string
  rest_seconds: number | null
  notes: string | null
  order_index: number
  /** L'esercizio in libreria; null se nel frattempo è stato cancellato. */
  mt_exercises: Esercizio | null
}

export type Sessione = {
  id: string
  workout_plan_id: string
  label: string | null
  suggested_day: string | null
  order_index: number
  mt_workout_session_exercises: EsercizioSessione[]
}

/** La scheda completa, come la restituisce GET /api/workout-plans/:id. */
export type SchedaCompleta = SchedaRiepilogo & {
  mt_workout_sessions: Sessione[]
}

/**
 * Sessioni ed esercizi arrivano in ordine NON garantito: si ordinano per
 * order_index, a parità per id così l'ordine resta stabile fra un caricamento
 * e l'altro. Restituisce una copia: i dati ricevuti non si toccano.
 */
export function ordinaScheda(scheda: SchedaCompleta): SchedaCompleta {
  const perIndice = <T extends { order_index: number, id: string }>(a: T, b: T) =>
    a.order_index - b.order_index || a.id.localeCompare(b.id)
  return {
    ...scheda,
    mt_workout_sessions: [...(scheda.mt_workout_sessions ?? [])]
      .sort(perIndice)
      .map(s => ({ ...s, mt_workout_session_exercises: [...(s.mt_workout_session_exercises ?? [])].sort(perIndice) })),
  }
}

/** La scheda da mostrare: quella attiva, oppure nessuna. */
export function schedaAttiva(schede: readonly SchedaRiepilogo[]): SchedaRiepilogo | null {
  return schede.find(s => s.status === 'active') ?? null
}

/** Le archiviate, dalla più recente. */
export function schedeArchiviate(schede: readonly SchedaRiepilogo[]): SchedaRiepilogo[] {
  return schede
    .filter(s => s.status === 'archived')
    .sort((a, b) => (b.archived_at ?? b.created_at).localeCompare(a.archived_at ?? a.created_at))
}

// ── Giorni della settimana ──────────────────────────────────

/** Nell'ordine di Date.getDay(): 0 è domenica. */
const GIORNI = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'] as const
const NOMI_GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'] as const

/**
 * Da "lunedi", "Lunedì", "LUNEDÌ" all'indice del giorno, oppure null.
 * Nel database il giorno è testo libero: oggi è scritto senza accento, ma un
 * PT potrebbe scriverlo con.
 */
export function indiceGiorno(giorno: string | null | undefined): number | null {
  if (!giorno) return null
  const pulito = giorno.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  const i = GIORNI.indexOf(pulito as typeof GIORNI[number])
  return i === -1 ? null : i
}

/** "lunedi" -> "Lunedì"; un valore non riconosciuto si mostra così com'è. */
export function nomeGiorno(giorno: string | null | undefined): string | null {
  const i = indiceGiorno(giorno)
  return i === null ? (giorno || null) : NOMI_GIORNI[i]!
}

export type SessioneSuggerita = {
  /** Posizione nell'elenco ordinato delle sessioni. */
  indice: number
  /** 0 = oggi, 1 = domani, ... ; null se nessuna sessione ha un giorno. */
  fraGiorni: number | null
}

/**
 * Quale sessione proporre aprendo la scheda: quella di oggi, altrimenti la
 * prossima in calendario. Se nessuna sessione ha un giorno indicato, la prima.
 * È la scelta che risparmia un tocco al cliente in palestra.
 */
export function sessioneSuggerita(sessioni: readonly Sessione[], oggi: Date): SessioneSuggerita {
  const giornoOggi = oggi.getDay()
  let migliore: SessioneSuggerita = { indice: 0, fraGiorni: null }
  sessioni.forEach((s, indice) => {
    const g = indiceGiorno(s.suggested_day)
    if (g === null) return
    const fra = (g - giornoOggi + 7) % 7
    if (migliore.fraGiorni === null || fra < migliore.fraGiorni) migliore = { indice, fraGiorni: fra }
  })
  return migliore
}

/** "Oggi", "Domani", "Fra 3 giorni". */
export function quando(fraGiorni: number | null): string | null {
  if (fraGiorni === null) return null
  if (fraGiorni === 0) return 'Oggi'
  if (fraGiorni === 1) return 'Domani'
  return `Fra ${fraGiorni} giorni`
}

// ── Presentazione ───────────────────────────────────────────

/** L'etichetta della sessione; se manca, una lettera in base alla posizione. */
export function etichettaSessione(sessione: Sessione, indice: number): string {
  return sessione.label?.trim() || `Sessione ${String.fromCharCode(65 + indice)}`
}

/** 45 -> "45 s", 60 -> "1 min", 90 -> "1 min 30 s"; null o 0 -> null. */
export function formattaRecupero(secondi: number | null | undefined): string | null {
  if (!secondi || secondi <= 0) return null
  const min = Math.floor(secondi / 60)
  const sec = secondi % 60
  if (min === 0) return `${sec} s`
  return sec === 0 ? `${min} min` : `${min} min ${sec} s`
}

/**
 * "Full body dimagrimento" -> "scheda-full-body-dimagrimento.pdf".
 * Il nome lo decide il frontend perché l'header Content-Disposition del
 * backend non è fra quelli esposti dal CORS: JavaScript non lo può leggere.
 */
export function nomeFilePdf(nomeScheda: string): string {
  const slug = nomeScheda.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `scheda-${slug || 'allenamento'}.pdf`
}
