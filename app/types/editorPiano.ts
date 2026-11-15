/**
 * La logica dell'editor del piano alimentare.
 *
 * A differenza della scheda, il backend non permette di modificare pasti e
 * alimenti: la PATCH cambia solo il nome. "Modificare" un piano significa
 * quindi crearne una NUOVA VERSIONE (POST), e la precedente viene archiviata
 * dal backend. Non ci sono id da conservare: si parte da una copia.
 *
 * La creazione nel backend non è atomica (archivia, poi inserisce piano,
 * pasti e alimenti in passaggi separati): per non lasciare un piano a metà,
 * qui si valida tutto prima di inviare.
 */
import type { PianoCompleto, TipoPasto } from './nutrizione'
import { PASTI } from './nutrizione'

export type AlimentoEditor = {
  chiave: string
  nome: string
  grammi: number | undefined
  calorie: number | undefined
  proteine: number | undefined
  carboidrati: number | undefined
  grassi: number | undefined
  note: string
}

export type PastoEditor = { chiave: string, tipo: TipoPasto | undefined, alimenti: AlimentoEditor[] }
export type StatoPiano = { nome: string, pasti: PastoEditor[] }

let n = 0
const chiave = () => `p${Date.now().toString(36)}${(n++).toString(36)}`

export function alimentoVuoto(): AlimentoEditor {
  return { chiave: chiave(), nome: '', grammi: undefined, calorie: undefined, proteine: undefined, carboidrati: undefined, grassi: undefined, note: '' }
}

/** Il primo tipo di pasto non ancora usato, nell'ordine della giornata. */
export function prossimoTipo(pasti: readonly PastoEditor[]): TipoPasto | undefined {
  const usati = new Set(pasti.map(p => p.tipo))
  return (['colazione', 'spuntino_mattina', 'pranzo', 'spuntino_pomeriggio', 'cena', 'pre_workout', 'post_workout'] as TipoPasto[]).find(t => !usati.has(t))
}

export function pastoVuoto(pasti: readonly PastoEditor[] = []): PastoEditor {
  return { chiave: chiave(), tipo: prossimoTipo(pasti), alimenti: [alimentoVuoto()] }
}

export function statoVuoto(): StatoPiano {
  return { nome: '', pasti: [pastoVuoto()] }
}

/** Una copia del piano esistente, per la nuova versione. Il nome resta da scegliere. */
export function statoDaPiano(piano: PianoCompleto): StatoPiano {
  return {
    nome: '',
    pasti: piano.mt_nutrition_meals.map(p => ({
      chiave: chiave(),
      tipo: p.meal_type,
      alimenti: p.mt_nutrition_meal_items.map(a => ({
        chiave: chiave(),
        nome: a.food_name,
        grammi: a.quantity_grams,
        calorie: a.calories ?? undefined,
        proteine: a.proteins ?? undefined,
        carboidrati: a.carbs ?? undefined,
        grassi: a.fats ?? undefined,
        note: a.notes ?? '',
      })),
    })),
  }
}

const valido = (x: number | undefined) => x === undefined || (Number.isFinite(x) && x >= 0)

/** I problemi da correggere, con la posizione. Elenco vuoto = si può salvare. */
export function validaPiano(stato: StatoPiano): string[] {
  const problemi: string[] = []
  if (!stato.nome.trim()) problemi.push('Dai un nome al piano.')
  if (stato.pasti.length === 0) problemi.push('Serve almeno un pasto.')
  const tipi = new Set<string>()
  stato.pasti.forEach((p, i) => {
    const dove = p.tipo ? PASTI[p.tipo].label : `Pasto ${i + 1}`
    if (!p.tipo) problemi.push(`Pasto ${i + 1}: scegli di che pasto si tratta.`)
    else if (tipi.has(p.tipo)) problemi.push(`${dove}: c'è già un altro pasto dello stesso tipo.`)
    if (p.tipo) tipi.add(p.tipo)
    if (p.alimenti.length === 0) problemi.push(`${dove}: aggiungi almeno un alimento.`)
    p.alimenti.forEach((a, j) => {
      const riga = `${dove}, alimento ${j + 1}`
      if (!a.nome.trim()) problemi.push(`${riga}: scrivi il nome.`)
      if (!a.grammi || a.grammi <= 0) problemi.push(`${riga}: indica i grammi.`)
      if (![a.calorie, a.proteine, a.carboidrati, a.grassi].every(valido)) problemi.push(`${riga}: i valori nutrizionali non possono essere negativi.`)
    })
  })
  return problemi
}

/** Il corpo della POST, in camelCase; i valori mancanti si omettono. */
export function corpoPiano(stato: StatoPiano, clientId: string) {
  return {
    clientId,
    name: stato.nome.trim(),
    meals: stato.pasti.map(p => ({
      mealType: p.tipo!,
      items: p.alimenti.map(a => ({
        foodName: a.nome.trim(),
        quantityGrams: a.grammi!,
        ...(a.calorie !== undefined && { calories: a.calorie }),
        ...(a.proteine !== undefined && { proteins: a.proteine }),
        ...(a.carboidrati !== undefined && { carbs: a.carboidrati }),
        ...(a.grassi !== undefined && { fats: a.grassi }),
        ...(a.note.trim() && { notes: a.note.trim() }),
      })),
    })),
  }
}

/** Le calorie della giornata mentre si compila, per avere il conto sott'occhio. */
export function caloriePiano(stato: StatoPiano): { totale: number, completo: boolean } {
  let totale = 0
  let completo = true
  for (const p of stato.pasti) for (const a of p.alimenti) {
    if (a.calorie === undefined) completo = false
    else totale += a.calorie
  }
  return { totale, completo }
}
