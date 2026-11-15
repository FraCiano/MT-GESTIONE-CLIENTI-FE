/**
 * Il profilo dell'utente e il profilo di allenamento: la forma dei dati e le
 * opzioni fra cui scegliere, con etichette, descrizioni e icone.
 *
 * Le opzioni stanno qui e non nelle pagine perché le usano sia l'onboarding
 * sia il profilo, e i valori devono restare identici agli enum del backend
 * (types/profile.types.ts nel backend): il PATCH è .strict() e rifiuta
 * qualunque valore diverso con un 400.
 */
import type { Obiettivo } from './misurazione'

export type Opzione<T extends string = string> = {
  valore: T
  label: string
  descrizione?: string
  icona?: string
}

export type LivelloAttivita = 'SEDENTARIO' | 'MODERATAMENTE_ATTIVO' | 'MOLTO_ATTIVO'
export type LivelloEsperienza = 'PRINCIPIANTE' | 'INTERMEDIO' | 'AVANZATO'
export type LuogoAllenamento = 'PALESTRA' | 'HOME_GYM' | 'CORPO_LIBERO'
export type DurataSeduta = 'MIN_30_45' | 'MIN_60' | 'MIN_75_90'
export type OreSonno = 'MENO_6' | 'ORE_6_7' | 'ORE_7_8' | 'PIU_8'

export const OBIETTIVI: Opzione<Obiettivo>[] = [
  { valore: 'MASSA', label: 'Aumento massa muscolare', icona: 'i-lucide-dumbbell' },
  { valore: 'DIMAGRIMENTO', label: 'Perdita di peso e definizione', icona: 'i-lucide-flame' },
  { valore: 'RICOMPOSIZIONE', label: 'Ricomposizione corporea', icona: 'i-lucide-zap' },
  { valore: 'SALUTE', label: 'Salute, postura ed energia', icona: 'i-lucide-heart-pulse' },
  { valore: 'PERFORMANCE', label: 'Preparazione atletica e performance', icona: 'i-lucide-trophy' },
]

export const ESPERIENZE: Opzione<LivelloEsperienza>[] = [
  { valore: 'PRINCIPIANTE', label: 'Principiante', descrizione: 'Meno di 6 mesi di allenamento costante, o mai allenato.', icona: 'i-lucide-sprout' },
  { valore: 'INTERMEDIO', label: 'Intermedio', descrizione: 'Da 6 mesi a 2 anni di allenamento costante.', icona: 'i-lucide-trending-up' },
  { valore: 'AVANZATO', label: 'Avanzato', descrizione: 'Oltre 2 anni di allenamento costante, con tecnica consolidata.', icona: 'i-lucide-award' },
]

export const LUOGHI: Opzione<LuogoAllenamento>[] = [
  { valore: 'PALESTRA', label: 'Palestra commerciale', descrizione: 'Hai accesso a macchinari e pesi liberi.', icona: 'i-lucide-building-2' },
  { valore: 'HOME_GYM', label: 'Home gym', descrizione: 'Ti alleni a casa con attrezzatura tua.', icona: 'i-lucide-house' },
  { valore: 'CORPO_LIBERO', label: 'A corpo libero o al parco', descrizione: 'Poca o nessuna attrezzatura.', icona: 'i-lucide-trees' },
]

export const DURATE: Opzione<DurataSeduta>[] = [
  { valore: 'MIN_30_45', label: '30-45 minuti' },
  { valore: 'MIN_60', label: '60 minuti' },
  { valore: 'MIN_75_90', label: '75-90 minuti' },
]

export const LIVELLI_ATTIVITA: Opzione<LivelloAttivita>[] = [
  { valore: 'SEDENTARIO', label: 'Sedentario', descrizione: 'Lavoro da scrivania, pochi passi al giorno.', icona: 'i-lucide-armchair' },
  { valore: 'MODERATAMENTE_ATTIVO', label: 'Moderatamente attivo', descrizione: 'In piedi per buona parte della giornata.', icona: 'i-lucide-footprints' },
  { valore: 'MOLTO_ATTIVO', label: 'Molto attivo', descrizione: 'Lavoro fisico pesante o in continuo movimento.', icona: 'i-lucide-bike' },
]

export const ORE_SONNO: Opzione<OreSonno>[] = [
  { valore: 'MENO_6', label: 'Meno di 6 ore' },
  { valore: 'ORE_6_7', label: '6-7 ore' },
  { valore: 'ORE_7_8', label: '7-8 ore' },
  { valore: 'PIU_8', label: 'Più di 8 ore' },
]

/** Allenamenti a settimana: sul database è testo, da '1' a '7'. */
export const FREQUENZE = ['1', '2', '3', '4', '5', '6', '7'] as const

export const ETICHETTE_STRESS: Record<number, string> = {
  1: 'Basso, mi sento rilassato',
  2: 'Contenuto',
  3: 'Nella media',
  4: 'Alto',
  5: 'Molto elevato',
}

/** Zone degli infortuni e attrezzi: testo libero sul database, separato da virgole. */
export const ZONE_INFORTUNIO = ['Schiena e lombare', 'Ginocchia', 'Spalle', 'Cervicale', 'Anche', 'Caviglie']
export const ATTREZZI = ['Manubri', 'Bilanciere e ghisa', 'Panchetta', 'Elastici o kettlebell', 'Sbarra per trazioni']

/** L'etichetta di un valore, oppure null se il valore manca o è sconosciuto. */
export function etichettaDi(opzioni: readonly Opzione[], valore: string | null | undefined): string | null {
  if (!valore) return null
  return opzioni.find(o => o.valore === valore)?.label ?? null
}

/** "Manubri, Panchetta" -> ['Manubri', 'Panchetta']; il contrario con join(', '). */
export function elencoDaTesto(testo: string | null | undefined): string[] {
  return (testo ?? '').split(',').map(s => s.trim()).filter(Boolean)
}

/** GET /api/users/me: il profilo dell'utente collegato. */
export type Profilo = {
  id: string
  name: string
  surname: string | null
  phone: string | null
  city: string | null
  birth_date: string | null
  gender: 'M' | 'F' | null
  height: number | null
  lifestyle_goal: Obiettivo | null
  activity_level: LivelloAttivita | null
  training_frequency: string | null
  pathologies: string | null
  food_intolerances: string | null
  gdpr_consent: boolean
  gdpr_biometric_consent: boolean
  gdpr_marketing_consent: boolean
  role: string
  created_at: string
}

/** GET /api/users/me/training-profile; null se l'onboarding non è mai stato fatto. */
export type ProfiloAllenamento = {
  user_id: string
  experience_level: LivelloEsperienza | null
  training_place: LuogoAllenamento | null
  equipment: string | null
  session_duration: DurataSeduta | null
  has_injuries: boolean | null
  injury_areas: string | null
  injury_notes: string | null
  occupation: string | null
  sleep_hours: OreSonno | null
  stress_level: number | null
}

/**
 * Solo i campi cambiati rispetto ai valori di partenza, così una PATCH non
 * riscrive ciò che l'utente non ha toccato. Le stringhe vuote diventano null:
 * per il backend null azzera il campo, e "" non sarebbe un valore sensato.
 */
export function differenze<T extends Record<string, unknown>>(iniziali: T, attuali: T): Partial<T> {
  const fuori: Partial<T> = {}
  for (const chiave of Object.keys(attuali) as (keyof T)[]) {
    let v = attuali[chiave] as unknown
    if (typeof v === 'string') v = v.trim() === '' ? null : v.trim()
    let prima = iniziali[chiave] as unknown
    if (typeof prima === 'string') prima = prima.trim() === '' ? null : prima.trim()
    if (v !== prima) fuori[chiave] = v as T[keyof T]
  }
  return fuori
}
