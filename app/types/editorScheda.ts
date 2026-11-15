/**
 * La logica dell'editor della scheda, separata dall'interfaccia: lo stato del
 * modulo, le operazioni (aggiungi, togli, sposta), la validazione e il corpo
 * delle richieste. È la parte più delicata del frontend, perché sbagliarla
 * non dà un errore: distrugge in silenzio i collegamenti.
 *
 * La regola del backend (PATCH /api/workout-plans/:id con `sessions`):
 *   - elemento CON id      -> aggiornato, mantiene l'identificativo;
 *   - elemento SENZA id    -> creato come nuovo;
 *   - elemento ASSENTE     -> rimosso.
 * Le voci del diario registrate dalla scheda puntano alla riga con il suo id:
 * se l'editor perdesse gli id, il backend ricreerebbe le righe e quelle voci
 * resterebbero scollegate (il database le conserva, con il collegamento a
 * null). Per questo ogni elemento arrivato dal backend porta con sé il suo
 * id fino al salvataggio, e i nuovi non ne hanno.
 */
import type { SchedaCompleta } from './scheda'

export type RigaEditor = {
  /** Chiave locale e stabile, per il v-for: non è l'id del backend. */
  chiave: string
  /** Presente solo se la riga arriva dal backend. */
  id?: string
  exercise_id: string | undefined
  sets: number | undefined
  reps: string
  rest_seconds: number | undefined
  notes: string
}

export type SessioneEditor = {
  chiave: string
  id?: string
  label: string
  suggested_day: string | null
  righe: RigaEditor[]
}

export type StatoEditor = {
  name: string
  description: string
  sessioni: SessioneEditor[]
}

let contatore = 0
const nuovaChiave = () => `k${Date.now().toString(36)}${(contatore++).toString(36)}`

export function rigaVuota(): RigaEditor {
  return { chiave: nuovaChiave(), exercise_id: undefined, sets: 3, reps: '10', rest_seconds: 90, notes: '' }
}

/** La lettera della prossima sessione: A, B, C… dopo quelle presenti. */
export function prossimaEtichetta(sessioni: readonly SessioneEditor[]): string {
  return String.fromCharCode(65 + sessioni.length)
}

export function sessioneVuota(sessioni: readonly SessioneEditor[] = []): SessioneEditor {
  return { chiave: nuovaChiave(), label: prossimaEtichetta(sessioni), suggested_day: null, righe: [rigaVuota()] }
}

/** Una scheda nuova: una sessione con un esercizio da scegliere. */
export function statoVuoto(): StatoEditor {
  return { name: '', description: '', sessioni: [sessioneVuota()] }
}

/**
 * Dalla scheda del backend allo stato dell'editor, nell'ordine giusto e con
 * gli id conservati. Si aspetta una scheda già ordinata (ordinaScheda).
 */
export function statoDaScheda(scheda: SchedaCompleta): StatoEditor {
  return {
    name: scheda.name,
    description: scheda.description ?? '',
    sessioni: scheda.mt_workout_sessions.map(s => ({
      chiave: nuovaChiave(),
      id: s.id,
      label: s.label ?? '',
      suggested_day: s.suggested_day,
      righe: s.mt_workout_session_exercises.map(e => ({
        chiave: nuovaChiave(),
        id: e.id,
        exercise_id: e.exercise_id,
        sets: e.sets,
        reps: e.reps,
        rest_seconds: e.rest_seconds ?? undefined,
        notes: e.notes ?? '',
      })),
    })),
  }
}

/** Sposta un elemento di una posizione; fuori dai bordi non fa nulla. Restituisce una copia. */
export function sposta<T>(elenco: readonly T[], indice: number, verso: -1 | 1): T[] {
  const altro = indice + verso
  if (indice < 0 || indice >= elenco.length || altro < 0 || altro >= elenco.length) return [...elenco]
  const copia = [...elenco]
  ;[copia[indice], copia[altro]] = [copia[altro]!, copia[indice]!]
  return copia
}

/**
 * I problemi da correggere prima di salvare, con la posizione per trovarli
 * ("Sessione B, esercizio 2: …"). Elenco vuoto = si può salvare.
 */
export function validaStato(stato: StatoEditor): string[] {
  const problemi: string[] = []
  if (!stato.name.trim()) problemi.push('Dai un nome alla scheda.')
  if (stato.sessioni.length === 0) problemi.push('Serve almeno una sessione.')
  const etichette = new Set<string>()
  stato.sessioni.forEach((s, i) => {
    const dove = `Sessione ${s.label.trim() || i + 1}`
    if (!s.label.trim()) problemi.push(`Sessione ${i + 1}: manca il nome.`)
    else if (etichette.has(s.label.trim().toLowerCase())) problemi.push(`${dove}: c'è già un'altra sessione con questo nome.`)
    etichette.add(s.label.trim().toLowerCase())
    if (s.righe.length === 0) problemi.push(`${dove}: aggiungi almeno un esercizio.`)
    s.righe.forEach((r, j) => {
      const riga = `${dove}, esercizio ${j + 1}`
      if (!r.exercise_id) problemi.push(`${riga}: scegli l'esercizio.`)
      if (!Number.isInteger(r.sets) || (r.sets ?? 0) < 1) problemi.push(`${riga}: le serie devono essere almeno 1.`)
      if (!r.reps.trim()) problemi.push(`${riga}: indica le ripetizioni (anche "8-10", "max", "30 sec").`)
      if (r.rest_seconds !== undefined && (!Number.isInteger(r.rest_seconds) || r.rest_seconds < 0)) problemi.push(`${riga}: il recupero non può essere negativo.`)
    })
  })
  return problemi
}

type CorpoEsercizio = { id?: string, exercise_id: string, sets: number, reps: string, rest_seconds: number | null, notes: string | null, order_index: number }
type CorpoSessione = { id?: string, label: string, suggested_day: string | null, order_index: number, exercises: CorpoEsercizio[] }

/**
 * Il corpo della richiesta. order_index nasce dalla posizione nell'elenco
 * (da 1, come le schede esistenti): riordinare nell'editor significa
 * riordinare davvero. Gli id si mandano solo in modifica: in creazione il
 * backend non li accetta e li genera da sé.
 *
 * Da chiamare solo dopo validaStato senza problemi.
 */
export function corpoScheda(stato: StatoEditor, modo: 'crea' | 'modifica') {
  const conId = <T extends object>(id: string | undefined, resto: T) => (modo === 'modifica' && id ? { id, ...resto } : resto)
  const sessions: CorpoSessione[] = stato.sessioni.map((s, i) => conId(s.id, {
    label: s.label.trim(),
    suggested_day: s.suggested_day || null,
    order_index: i + 1,
    exercises: s.righe.map((r, j) => conId(r.id, {
      exercise_id: r.exercise_id!,
      sets: r.sets!,
      reps: r.reps.trim(),
      rest_seconds: r.rest_seconds ?? null,
      notes: r.notes.trim() || null,
      order_index: j + 1,
    })),
  }))
  return {
    name: stato.name.trim(),
    description: stato.description.trim() || null,
    sessions,
  }
}

export const GIORNI_SETTIMANA = [
  { label: 'Lunedì', value: 'lunedi' },
  { label: 'Martedì', value: 'martedi' },
  { label: 'Mercoledì', value: 'mercoledi' },
  { label: 'Giovedì', value: 'giovedi' },
  { label: 'Venerdì', value: 'venerdi' },
  { label: 'Sabato', value: 'sabato' },
  { label: 'Domenica', value: 'domenica' },
]
