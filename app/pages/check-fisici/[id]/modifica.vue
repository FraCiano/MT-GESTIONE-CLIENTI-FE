<script setup lang="ts">
import type { CheckFisico } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Modifica misurazione' })

/**
 * Modifica una misurazione esistente.
 *
 * Il modulo è lo stesso della creazione: cambia soltanto che parte
 * precompilato e che il salvataggio è una PATCH. La differenza che conta sta
 * dentro FormMisurazione: in modifica un campo svuotato viene azzerato con un
 * null esplicito, perché per il backend l'assenza di un campo significa "non
 * toccare" e non "cancella".
 */
const route = useRoute()
const { api } = useApi()

const id = computed(() => String(route.params.id))

const check = ref<CheckFisico | null>(null)
const caricamento = ref(true)
const erroreCaricamento = ref<string | null>(null)
const nonTrovata = ref(false)

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  erroreCaricamento.value = null
  nonTrovata.value = false
  try {
    check.value = await api<CheckFisico>(`/api/physical-checks/${id.value}`)
  }
  catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) nonTrovata.value = true
    else erroreCaricamento.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

async function salva(corpo: Record<string, number | string | null>) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api(`/api/physical-checks/${id.value}`, { method: 'PATCH', body: corpo })
    // Si torna al dettaglio: è lì che si vede l'effetto della modifica, col
    // confronto già ricalcolato.
    await navigateTo(`/check-fisici/${id.value}`)
  }
  catch (err) {
    erroreSalvataggio.value = (err as Error).message
  }
  finally {
    inCorso.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UButton
      :to="`/check-fisici/${id}`"
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
    >
      Torna al dettaglio
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoVuoto
      v-else-if="nonTrovata"
      icona="i-lucide-search-x"
      titolo="Misurazione non trovata"
      descrizione="Il collegamento potrebbe essere vecchio, oppure la misurazione è stata cancellata."
    >
      <UButton to="/check-fisici" icon="i-lucide-arrow-left">
        Torna all'elenco
      </UButton>
    </StatoVuoto>

    <StatoErrore
      v-else-if="erroreCaricamento"
      :messaggio="erroreCaricamento"
      @riprova="carica"
    />

    <!-- Il modulo legge i valori iniziali alla creazione: lo si monta solo
         quando i dati sono arrivati. -->
    <FormMisurazione
      v-else-if="check"
      :iniziali="check"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      etichetta-azione="Salva modifiche"
      @salva="salva"
      @annulla="navigateTo(`/check-fisici/${id}`)"
    />
  </div>
</template>
