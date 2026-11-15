/**
 * Schede di allenamento e piani alimentari funzionano allo stesso modo: ce n'è
 * al più uno attivo, e i precedenti restano archiviati. Questa è la logica
 * comune, per non scriverla due volte.
 */
type Archiviabile = { status: string, archived_at: string | null, created_at: string }

/** Quello attivo, oppure null. */
export function attivo<T extends Archiviabile>(elementi: readonly T[]): T | null {
  return elementi.find(e => e.status === 'active') ?? null
}

/** Gli archiviati, dal più recente. */
export function archiviati<T extends Archiviabile>(elementi: readonly T[]): T[] {
  return elementi
    .filter(e => e.status === 'archived')
    .sort((a, b) => (b.archived_at ?? b.created_at).localeCompare(a.archived_at ?? a.created_at))
}
