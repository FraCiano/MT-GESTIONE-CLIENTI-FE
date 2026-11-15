/**
 * Il diario degli allenamenti: una riga per ogni esercizio eseguito, con
 * carico, ripetizioni e serie. È agganciato all'esercizio e non alla scheda
 * (decisione del piano): il cliente registra anche senza scheda, e il PT può
 * riscrivere le schede senza toccare lo storico.
 *
 * Qui la forma del dato e la logica pura: raggruppare per esercizio, trovare
 * il record, preparare i punti del grafico, validare e costruire il corpo
 * delle richieste.
 */
import type { Esercizio } from './esercizio'
import { giornoInIso, isoInGiorno, oggiInGiorno } from './misurazione'

/** Una riga di mt_workout_logs, come la restituisce il backend. */
export type VoceDiario = {
  id: string
  client_id: string
  exercise_id: string
  session_exercise_id: string | null
  workout_plan_id: string | null
  logged_at: string
  weight_used: number | null
  reps_done: number | null
  sets_done: number | null
  notes: string | null
}

const dataDi = (v: VoceDiario) => new Date(v.logged_at).getTime()

/** Dalla più recente; a parità di istante, per id così l'ordine è stabile. */
export function ordinaVoci(voci: readonly VoceDiario[]): VoceDiario[] {
  return [...voci].sort((a, b) => dataDi(b) - dataDi(a) || a.id.localeCompare(b.id))
}

/** Il carico più alto mai registrato su un esercizio, oppure null. */
export function record(voci: readonly VoceDiario[]): number | null {
  const carichi = voci.map(v => v.weight_used).filter((c): c is number => c !== null && c > 0)
  return carichi.length ? Math.max(...carichi) : null
}

/**
 * Le voci che, quando sono state registrate, hanno battuto il record di
 * allora. La prima voce con un carico conta come primo record: è il punto da
 * cui si parte.
 */
export function vociRecord(voci: readonly VoceDiario[]): Set<string> {
  const cronologiche = [...ordinaVoci(voci)].reverse()
  const ids = new Set<string>()
  let massimo = 0
  for (const v of cronologiche) {
    if (v.weight_used !== null && v.weight_used > massimo) {
      massimo = v.weight_used
      ids.add(v.id)
    }
  }
  return ids
}

export type GruppoEsercizio = {
  exercise_id: string
  /** null se l'esercizio non è più in libreria. */
  esercizio: Esercizio | null
  voci: VoceDiario[]
  ultima: VoceDiario
  record: number | null
}

/**
 * Le voci raggruppate per esercizio, dal più allenato di recente. Il nome
 * dell'esercizio non arriva con la voce: si prende dalla libreria.
 */
export function raggruppaPerEsercizio(
  voci: readonly VoceDiario[],
  libreria: readonly Esercizio[],
): GruppoEsercizio[] {
  const perId = new Map(libreria.map(e => [e.id, e]))
  const gruppi = new Map<string, VoceDiario[]>()
  for (const v of voci) {
    const g = gruppi.get(v.exercise_id)
    if (g) g.push(v)
    else gruppi.set(v.exercise_id, [v])
  }
  return [...gruppi.entries()]
    .map(([exercise_id, lista]) => {
      const ordinate = ordinaVoci(lista)
      return { exercise_id, esercizio: perId.get(exercise_id) ?? null, voci: ordinate, ultima: ordinate[0]!, record: record(ordinate) }
    })
    .sort((a, b) => dataDi(b.ultima) - dataDi(a.ultima))
}

export type PuntoGrafico = { quando: number, carico: number, id: string }

/**
 * I punti per il grafico dell'andamento: in ordine di tempo, solo le voci con
 * un carico. Se nello stesso giorno ci sono più voci si tiene il carico più
 * alto: il grafico racconta i progressi, non le serie di riscaldamento.
 */
export function puntiAndamento(voci: readonly VoceDiario[]): PuntoGrafico[] {
  const perGiorno = new Map<string, PuntoGrafico>()
  for (const v of voci) {
    if (v.weight_used === null || v.weight_used <= 0) continue
    const d = new Date(v.logged_at)
    const giorno = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const attuale = perGiorno.get(giorno)
    if (!attuale || v.weight_used > attuale.carico) perGiorno.set(giorno, { quando: d.getTime(), carico: v.weight_used, id: v.id })
  }
  return [...perGiorno.values()].sort((a, b) => a.quando - b.quando)
}

/** "3 × 10 · 60 kg", con le parti che ci sono. */
export function riassuntoVoce(v: Pick<VoceDiario, 'sets_done' | 'reps_done' | 'weight_used'>): string {
  const parti: string[] = []
  if (v.sets_done !== null && v.reps_done !== null) parti.push(`${v.sets_done} × ${v.reps_done}`)
  else if (v.sets_done !== null) parti.push(`${v.sets_done} serie`)
  else if (v.reps_done !== null) parti.push(`${v.reps_done} rip.`)
  if (v.weight_used !== null) parti.push(`${formattaCarico(v.weight_used)} kg`)
  return parti.join(' · ') || 'Nessun dato'
}

/** 62.5 -> "62,5"; 60 -> "60". */
export function formattaCarico(kg: number): string {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(kg)
}

// ── Modulo: validazione e corpo delle richieste ─────────────

export type ValoriModulo = {
  exercise_id: string | null
  giorno: string
  weight_used: number | null | undefined
  reps_done: number | null | undefined
  sets_done: number | null | undefined
  notes: string
}

export type EsitoVoce =
  | { ok: true, corpo: Record<string, string | number | null> }
  | { ok: false, problemi: string[] }

/** Limiti larghi: fermano i refusi ("625" invece di "62.5"), non i campioni. */
const LIMITI = {
  weight_used: { max: 500, nome: 'Carico', unita: 'kg' },
  reps_done: { max: 200, nome: 'Ripetizioni', unita: '' },
  sets_done: { max: 30, nome: 'Serie', unita: '' },
} as const

const numero = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/**
 * Valida e costruisce il corpo. In creazione si mandano i campi compilati; in
 * modifica, come per le misurazioni, un campo svuotato va mandato come null,
 * perché per il backend l'assenza significa "non toccare".
 *
 * Se la data è oggi si registra l'ora vera: in un giorno con due allenamenti
 * l'ordine resta giusto. Un giorno passato si fissa a mezzogiorno, così il
 * fuso orario non lo sposta.
 */
export function corpoVoce(
  valori: ValoriModulo,
  opzioni: { iniziali?: VoceDiario | null, adesso?: Date } = {},
): EsitoVoce {
  const { iniziali = null, adesso = new Date() } = opzioni
  const problemi: string[] = []

  if (!valori.exercise_id) problemi.push('Scegli l\'esercizio.')

  const misure = {
    weight_used: numero(valori.weight_used),
    reps_done: numero(valori.reps_done),
    sets_done: numero(valori.sets_done),
  }
  if (misure.weight_used === null && misure.reps_done === null && misure.sets_done === null) {
    problemi.push('Indica almeno carico, ripetizioni o serie.')
  }
  for (const [campo, limite] of Object.entries(LIMITI) as [keyof typeof LIMITI, typeof LIMITI[keyof typeof LIMITI]][]) {
    const v = misure[campo]
    if (v === null) continue
    if (v < 0) problemi.push(`${limite.nome}: non può essere negativo.`)
    else if (v > limite.max) problemi.push(`${limite.nome}: ${v}${limite.unita ? ` ${limite.unita}` : ''} non sembra plausibile (massimo ${limite.max}).`)
    if (campo !== 'weight_used' && !Number.isInteger(v)) problemi.push(`${limite.nome}: dev'essere un numero intero.`)
  }

  const giorno = valori.giorno || oggiInGiorno()
  if (giorno > oggiInGiorno()) problemi.push('La data non può essere nel futuro.')

  if (problemi.length) return { ok: false, problemi }

  const logged_at = giorno === oggiInGiorno() ? adesso.toISOString() : giornoInIso(giorno)
  const note = valori.notes.trim()

  const corpo: Record<string, string | number | null> = { exercise_id: valori.exercise_id! }

  if (iniziali) {
    // In modifica la data cambia solo se l'utente l'ha cambiata davvero:
    // altrimenti si conserverebbe il giorno ma si perderebbe l'ora originale.
    const giornoIniziale = isoInGiorno(iniziali.logged_at)
    if (giorno !== giornoIniziale) corpo.logged_at = logged_at
    for (const campo of ['weight_used', 'reps_done', 'sets_done'] as const) {
      if (misure[campo] !== null) corpo[campo] = misure[campo]
      else if (iniziali[campo] !== null) corpo[campo] = null
    }
    corpo.notes = note || null
  }
  else {
    corpo.logged_at = logged_at
    for (const campo of ['weight_used', 'reps_done', 'sets_done'] as const) {
      if (misure[campo] !== null) corpo[campo] = misure[campo]
    }
    if (note) corpo.notes = note
  }

  return { ok: true, corpo }
}

/**
 * Le tacche dell'asse dei carichi: numeri tondi (passi di 1, 2, 2,5 o 5 per
 * una potenza di dieci) che contengono tutti i valori, in 3-5 tacche.
 * Un asse che va da 61,3 a 67,8 si legge male; da 60 a 70 a passi di 2,5 sì.
 */
export function taccheAsse(minimo: number, massimo: number): number[] {
  if (!Number.isFinite(minimo) || !Number.isFinite(massimo)) return [0, 1]
  if (minimo > massimo) [minimo, massimo] = [massimo, minimo]
  // Un solo valore (o tutti uguali): si apre una finestra attorno.
  const ampiezza = massimo - minimo || Math.max(Math.abs(massimo) * 0.2, 1)
  const grezzo = ampiezza / 3
  const potenza = 10 ** Math.floor(Math.log10(grezzo))
  const passo = [1, 2, 2.5, 5, 10].map(m => m * potenza).find(p => p >= grezzo)!
  let basso = Math.floor(minimo / passo) * passo
  let alto = Math.ceil(massimo / passo) * passo
  if (alto === basso) { basso -= passo; alto += passo }
  // I carichi non sono mai negativi: l'asse non scende sotto zero.
  if (basso < 0 && minimo >= 0) basso = 0
  const tacche: number[] = []
  for (let t = basso; t <= alto + passo / 1000; t += passo) tacche.push(Number(t.toFixed(4)))
  return tacche
}
