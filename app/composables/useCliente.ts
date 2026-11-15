import type { ClienteDettaglio } from '~/types/cliente'

/**
 * Il cliente aperto dall'amministratore o dal collaboratore, condiviso fra la
 * testata e le sottopagine di /clienti/[id]: c'è UNA sola copia per cliente,
 * così una modifica fatta in una sottopagina (per esempio l'assegnazione del
 * collaboratore) si vede subito anche nella testata.
 *
 * Sicurezza: ogni apertura rilegge il cliente dal backend. Se il backend
 * risponde 404 la copia si cancella. Una copia rimasta in memoria non deve
 * mai essere mostrata a un utente diverso che magari non ha diritto di
 * vederla: per questo l'uscita svuota tutto (svuotaClienti, chiamata dallo
 * store al logout) e nessuna pagina si fida della memoria senza rileggere.
 *
 * Il collaboratore che apre un cliente non suo riceve 404 e non 403: il
 * backend non conferma nemmeno che quel cliente esista.
 */
const condivisi = new Map<string, Ref<ClienteDettaglio | null>>()

function condiviso(id: string): Ref<ClienteDettaglio | null> {
  let r = condivisi.get(id)
  if (!r) {
    r = ref(null)
    condivisi.set(id, r)
  }
  return r
}

/** Si chiama all'uscita: nessun dato di un cliente sopravvive al logout. */
export function svuotaClienti() {
  for (const r of condivisi.values()) r.value = null
  condivisi.clear()
}

export function useCliente(id: Ref<string> | string) {
  const { api } = useApi()
  const idCliente = computed(() => unref(id))
  const cliente = computed(() => condiviso(idCliente.value).value)

  const caricamento = ref(true)
  const errore = ref<string | null>(null)
  const nonTrovato = ref(false)

  async function carica() {
    const chiave = idCliente.value
    caricamento.value = true
    errore.value = null
    nonTrovato.value = false
    try {
      condiviso(chiave).value = await api<ClienteDettaglio>(`/api/users/${encodeURIComponent(chiave)}`)
    }
    catch (err) {
      const stato = (err as { statusCode?: number }).statusCode
      if (stato === 404 || stato === 403) {
        condiviso(chiave).value = null
        nonTrovato.value = true
      }
      else errore.value = (err as Error).message
    }
    finally {
      caricamento.value = false
    }
  }

  /** Aggiorna la copia condivisa dopo una modifica: la vede anche la testata. */
  function aggiorna(c: ClienteDettaglio) {
    condiviso(c.id).value = c
  }

  return { cliente, caricamento, errore, nonTrovato, carica, aggiorna }
}
