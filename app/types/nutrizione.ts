/**
 * Il piano alimentare: piano -> pasti -> alimenti, con la logica pura per
 * ordinarlo, sommare i valori nutrizionali e capire qual è il prossimo pasto.
 * Le richieste usano camelCase, le risposte snake_case (come gli appuntamenti).
 */
import { archiviati, attivo } from './archivio'

export type TipoPasto =
  | 'colazione' | 'spuntino_mattina' | 'pranzo' | 'spuntino_pomeriggio' | 'cena'
  | 'pre_workout' | 'post_workout'

export type Alimento = {
  id: string
  meal_id: string
  food_name: string
  quantity_grams: number
  calories: number | null
  proteins: number | null
  carbs: number | null
  fats: number | null
  notes: string | null
  order_index: number
}

export type Pasto = {
  id: string
  nutrition_plan_id: string
  meal_type: TipoPasto
  order_index: number
  mt_nutrition_meal_items: Alimento[]
}

export type PianoRiepilogo = {
  id: string
  client_id: string
  name: string
  status: 'active' | 'archived'
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type PianoCompleto = PianoRiepilogo & { mt_nutrition_meals: Pasto[] }

/**
 * Etichetta, icona e ora tipica (in minuti dalla mezzanotte) di ogni pasto.
 * Pre e post allenamento non hanno un'ora: dipendono da quando ci si allena,
 * quindi non vengono mai proposti come "prossimo pasto".
 */
export const PASTI: Record<TipoPasto, { label: string, icona: string, minuti: number | null }> = {
  colazione: { label: 'Colazione', icona: 'i-lucide-coffee', minuti: 7 * 60 + 30 },
  spuntino_mattina: { label: 'Spuntino di metà mattina', icona: 'i-lucide-apple', minuti: 10 * 60 + 30 },
  pranzo: { label: 'Pranzo', icona: 'i-lucide-utensils', minuti: 13 * 60 },
  spuntino_pomeriggio: { label: 'Merenda', icona: 'i-lucide-cookie', minuti: 16 * 60 + 30 },
  cena: { label: 'Cena', icona: 'i-lucide-soup', minuti: 20 * 60 },
  pre_workout: { label: 'Prima dell\'allenamento', icona: 'i-lucide-zap', minuti: null },
  post_workout: { label: 'Dopo l\'allenamento', icona: 'i-lucide-battery-charging', minuti: null },
}

/** L'ordine naturale della giornata, per ordinare quando order_index manca o è pari. */
const ORDINE_NATURALE: TipoPasto[] = ['colazione', 'spuntino_mattina', 'pranzo', 'pre_workout', 'post_workout', 'spuntino_pomeriggio', 'cena']

export function etichettaPasto(tipo: string): string {
  return PASTI[tipo as TipoPasto]?.label ?? 'Pasto'
}

export function iconaPasto(tipo: string): string {
  return PASTI[tipo as TipoPasto]?.icona ?? 'i-lucide-utensils'
}

/** Pasti e alimenti in ordine; una copia, i dati ricevuti non si toccano. */
export function ordinaPiano(piano: PianoCompleto): PianoCompleto {
  const naturale = (t: string) => {
    const i = ORDINE_NATURALE.indexOf(t as TipoPasto)
    return i === -1 ? ORDINE_NATURALE.length : i
  }
  return {
    ...piano,
    mt_nutrition_meals: [...(piano.mt_nutrition_meals ?? [])]
      .sort((a, b) => a.order_index - b.order_index || naturale(a.meal_type) - naturale(b.meal_type))
      .map(p => ({
        ...p,
        mt_nutrition_meal_items: [...(p.mt_nutrition_meal_items ?? [])].sort((a, b) => a.order_index - b.order_index),
      })),
  }
}

export type Totali = {
  calorie: number
  proteine: number
  carboidrati: number
  grassi: number
  /** false se almeno un alimento non ha il valore: il totale è parziale. */
  completo: boolean
}

/**
 * La somma dei valori nutrizionali. Un valore mancante non vale zero: il
 * totale si dichiara parziale, così il cliente non legge 1200 kcal dove
 * potrebbero essere 1350.
 */
export function totali(alimenti: readonly Alimento[]): Totali {
  const t: Totali = { calorie: 0, proteine: 0, carboidrati: 0, grassi: 0, completo: true }
  for (const a of alimenti) {
    if (a.calories === null || a.proteins === null || a.carbs === null || a.fats === null) t.completo = false
    t.calorie += a.calories ?? 0
    t.proteine += a.proteins ?? 0
    t.carboidrati += a.carbs ?? 0
    t.grassi += a.fats ?? 0
  }
  return t
}

export function totaliPiano(piano: PianoCompleto): Totali {
  return totali(piano.mt_nutrition_meals.flatMap(p => p.mt_nutrition_meal_items))
}

/**
 * Il prossimo pasto con un orario, rispetto all'ora data. Un pasto resta
 * "il prossimo" per un'ora dopo il suo orario tipico (si sta mangiando).
 * Dopo cena: nessuno, finché non torna la colazione del giorno dopo.
 * Restituisce l'id del pasto, o null.
 */
export function prossimoPasto(pasti: readonly Pasto[], adesso: Date): string | null {
  const minuti = adesso.getHours() * 60 + adesso.getMinutes()
  let migliore: { id: string, minuti: number } | null = null
  for (const p of pasti) {
    const m = PASTI[p.meal_type]?.minuti
    if (m === null || m === undefined) continue
    if (m + 60 < minuti) continue
    if (!migliore || m < migliore.minuti) migliore = { id: p.id, minuti: m }
  }
  return migliore?.id ?? null
}

/** 1234.5 -> "1.235"; 12.34 -> "12" (i grammi di macro si leggono interi). */
export function intero(n: number): string {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 }).format(n)
}

/** Il piano attivo, oppure null. Logica comune in archivio.ts. */
export const pianoAttivo = attivo<PianoRiepilogo>

/** Gli archiviati, dal più recente. */
export const pianiArchiviati = archiviati<PianoRiepilogo>
