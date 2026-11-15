/**
 * La logica della home del cliente. Il grosso è già nei moduli di scheda,
 * appuntamenti e nutrizione: qui si mettono insieme, e c'è l'unica regola
 * nuova, quella dell'allenamento in presenza.
 */
import type { Appuntamento } from './appuntamento'
import { fineAppuntamento } from './appuntamento'

/** Mezzanotte locale del giorno dato, spostata di `giorni`. */
export function giornoFra(adesso: Date, giorni: number): Date {
  return new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + giorni)
}

export function stessoGiorno(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/**
 * Se in quel giorno c'è un appuntamento di allenamento non ancora finito,
 * la sessione della scheda si farà in presenza del trainer: la home lo dice,
 * così il cliente non pensa di allenarsi da solo.
 */
export function allenamentoInPresenza(
  appuntamenti: readonly Appuntamento[],
  giorno: Date,
  adesso: Date,
): Appuntamento | null {
  return appuntamenti
    .filter(a => a.appointment_type === 'allenamento'
      && stessoGiorno(new Date(a.scheduled_at), giorno)
      && fineAppuntamento(a) > adesso)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0] ?? null
}

/** "Buongiorno" / "Buon pomeriggio" / "Buonasera", dall'ora locale. */
export function saluto(adesso: Date): string {
  const h = adesso.getHours()
  if (h >= 5 && h < 13) return 'Buongiorno'
  if (h >= 13 && h < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}
