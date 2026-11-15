<script setup lang="ts">
import type { CheckFisico } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Nuova misurazione' })

/**
 * Registra una misurazione nuova.
 *
 * La pagina fa poco di proposito: il modulo e le sue validazioni stanno in
 * FormMisurazione, condiviso con la modifica. Qui resta soltanto quello che
 * riguarda questa rotta: il client_id e la POST.
 */
const { api } = useApi()
const user = useUserStore()
const route = useRoute()

/**
 * Il trainer registra la misurazione di un cliente con ?cliente=<id>. Per un
 * cliente il parametro si ignora: registra sempre per sé (e il backend
 * rifiuterebbe comunque di scrivere per altri).
 */
const clienteRichiesto = computed(() => {
  if (user.isClient) return null
  const v = route.query.cliente
  return (Array.isArray(v) ? v[0] : v) || null
})
const perConto = computed(() => clienteRichiesto.value ?? user.profile?.id ?? null)
const elenco = computed(() => (clienteRichiesto.value ? `/clienti/${clienteRichiesto.value}/misurazioni` : '/check-fisici'))

const inCorso = ref(false)
const errore = ref<string | null>(null)

async function salva(corpo: Record<string, number | string | null>) {
  if (!perConto.value) return

  inCorso.value = true
  errore.value = null
  try {
    const creata = await api<CheckFisico>('/api/physical-checks', {
      method: 'POST',
      // client_id lo aggiunge la pagina e non il modulo: alla modifica non
      // serve, perche' la misurazione sa già di chi è.
      body: { client_id: perConto.value, ...corpo },
    })
    // Si va sul dettaglio e non sull'elenco: così vedi subito quello che hai
    // registrato, già messo a confronto con la misurazione precedente.
    await navigateTo(`/check-fisici/${creata.id}`)
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    inCorso.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UButton
      :to="elenco"
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
    >
      Tutte le misurazioni
    </UButton>

    <!-- Il trainer non ha misurazioni proprie: senza un cliente non c'è niente da registrare. -->
    <StatoVuoto
      v-if="!user.isClient && !clienteRichiesto"
      icona="i-lucide-users"
      titolo="Scegli prima un cliente"
      descrizione="Le misurazioni si registrano dalla scheda del cliente, nella sezione Misurazioni."
    >
      <UButton to="/clienti" icon="i-lucide-users">Vai ai clienti</UButton>
    </StatoVuoto>

    <FormMisurazione
      v-else
      :in-corso="inCorso"
      :errore="errore"
      etichetta-azione="Salva misurazione"
      @salva="salva"
      @annulla="navigateTo(elenco)"
    />
  </div>
</template>
