import type { Appuntamento } from '~/types/appuntamento'
import type { PaginaUtenti } from '~/types/cliente'
import { nomeCompleto } from '~/types/cliente'

/**
 * L'agenda di chi la guarda, con i nomi dei clienti.
 *  - amministratore: una sola richiesta, il backend restituisce tutto;
 *  - collaboratore: il backend vuole sempre un clientId, quindi si prendono i
 *    suoi clienti (il filtro lo fa il backend) e gli appuntamenti di ognuno.
 */
export function useAgenda() {
  const { api } = useApi()
  const user = useUserStore()

  const appuntamenti = ref<Appuntamento[]>([])
  const clienti = ref<{ id: string, nome: string }[]>([])
  const caricamento = ref(true)
  const errore = ref<string | null>(null)

  const nomi = computed(() => new Map(clienti.value.map(c => [c.id, c.nome])))

  async function carica() {
    caricamento.value = true
    errore.value = null
    try {
      const r = await api<PaginaUtenti>('/api/users?role=CLIENTE&pageSize=100')
      clienti.value = r.users.map(c => ({ id: c.id, nome: nomeCompleto(c) }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
      if (user.isAdmin) {
        appuntamenti.value = await api<Appuntamento[]>('/api/appuntamenti')
      }
      else {
        const perCliente = await Promise.all(clienti.value.map(c =>
          api<Appuntamento[]>(`/api/appuntamenti?clientId=${encodeURIComponent(c.id)}`)))
        appuntamenti.value = perCliente.flat()
      }
    }
    catch (err) { errore.value = (err as Error).message }
    finally { caricamento.value = false }
  }

  return { appuntamenti, clienti, nomi, caricamento, errore, carica }
}
