/**
 * La libreria esercizi: la forma del dato e la logica pura per cercare e
 * filtrare. Sta qui e non nella pagina perché la usano anche la scheda e il
 * diario, e perché è collaudabile senza montare nulla.
 */

/** Una riga di mt_exercises, come la restituisce il backend. */
export type Esercizio = {
  id: string
  name: string
  muscle_group: string
  description: string | null
  primary_muscle: string | null
  secondary_muscle: string | null
  tertiary_muscle: string | null
  exercise_type: string | null
  equipment_type: string | null
  equipment: string | null
  difficulty_level: string | null
  video_url: string | null
  created_at: string
  updated_at: string
}

export type FiltriEsercizi = {
  testo: string
  /** Gruppo muscolare; stringa vuota = tutti. */
  gruppo: string
  /** Tipo di attrezzatura; stringa vuota = tutti. */
  attrezzatura: string
}

/**
 * Minuscolo e senza accenti: "Panca piána" e "panca piana" devono trovarsi a
 * vicenda. Chi scrive dal telefono, in palestra, gli accenti non li mette.
 */
export function normalizzaTesto(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/**
 * Filtra la libreria. La ricerca guarda il nome e i muscoli coinvolti, così
 * "quadricipiti" trova anche gli esercizi che non lo hanno nel nome.
 * Ogni parola cercata deve comparire da qualche parte: "panca incl" trova
 * "Panca inclinata con manubri".
 */
export function filtraEsercizi(esercizi: readonly Esercizio[], filtri: FiltriEsercizi): Esercizio[] {
  const parole = normalizzaTesto(filtri.testo).split(/\s+/).filter(Boolean)

  return esercizi.filter((e) => {
    if (filtri.gruppo && e.muscle_group !== filtri.gruppo) return false
    if (filtri.attrezzatura && e.equipment_type !== filtri.attrezzatura) return false
    if (parole.length === 0) return true

    const pagliaio = normalizzaTesto([
      e.name, e.muscle_group, e.primary_muscle, e.secondary_muscle, e.tertiary_muscle, e.equipment,
    ].filter(Boolean).join(' '))
    return parole.every(p => pagliaio.includes(p))
  })
}

/** Ordine alfabetico italiano: il backend restituisce l'elenco al contrario. */
export function ordinaPerNome(esercizi: readonly Esercizio[]): Esercizio[] {
  return [...esercizi].sort((a, b) => a.name.localeCompare(b.name, 'it'))
}

/**
 * I valori presenti per un campo, senza doppioni e in ordine alfabetico.
 * Le opzioni dei filtri nascono dai dati e non da un elenco scritto a mano:
 * nel database sono testo libero, e un gruppo nuovo deve comparire da solo.
 */
export function valoriDistinti(
  esercizi: readonly Esercizio[],
  campo: 'muscle_group' | 'equipment_type' | 'difficulty_level',
): string[] {
  const valori = new Set<string>()
  for (const e of esercizi) {
    const v = e[campo]
    if (v) valori.add(v)
  }
  return [...valori].sort((a, b) => a.localeCompare(b, 'it'))
}

/** "corpo libero" -> "Corpo libero": nel database i valori sono in minuscolo. */
export function etichetta(valore: string): string {
  return valore.charAt(0).toUpperCase() + valore.slice(1)
}

/** Il colore del distintivo di difficoltà; neutro per valori sconosciuti. */
export function coloreDifficolta(livello: string | null): 'success' | 'warning' | 'error' | 'neutral' {
  switch (livello) {
    case 'base': return 'success'
    case 'intermedio': return 'warning'
    case 'avanzato': return 'error'
    default: return 'neutral'
  }
}

/**
 * Un indirizzo è sicuro da mettere in un link solo se è http o https.
 *
 * Il backend valida video_url con z.string().url(), ma per quel controllo
 * anche `javascript:alert(1)` è un URL valido: in un <a href> verrebbe
 * eseguito al click, dentro la pagina e con il token dell'utente a portata di
 * mano. Qui si scarta tutto ciò che non è una pagina web.
 */
export function urlSicuro(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  }
  catch {
    return null
  }
}
