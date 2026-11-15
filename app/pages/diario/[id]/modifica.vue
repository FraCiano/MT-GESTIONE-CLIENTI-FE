<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { VoceDiario } from '~/types/diario'

definePageMeta({ layout: 'app', titolo: 'Modifica allenamento' })

/**
 * Corregge una voce del diario. Il modulo è lo stesso della registrazione:
 * parte precompilato, e un campo svuotato viene azzerato con un null
 * esplicito (vedi corpoVoce). Dopo il salvataggio si torna allo storico
 * dell'esercizio, dove si vede l'effetto della correzione.
 */
const route = useRoute()
const { api } = useApi()

const id = computed(() => String(route.params.id))
const voce = ref<VoceDiario | null>(null)
const libreria = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonDisponibile = ref(false)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonDisponibile.value = false
  try {
    ;[voce.value, libreria.value] = await Promise.all([
      api<VoceDiario>(`/api/workout-logs/${encodeURIComponent(id.value)}`),
      api<Esercizio[]>('/api/exercises'),
    ])
  }
  catch (err) {
    const stato = (err as { statusCode?: number }).statusCode
    if (stato === 404 || stato === 403) nonDisponibile.value = true
    else errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: Record<string, string | number | null>) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    const aggiornata = await api<VoceDiario>(`/api/workout-logs/${encodeURIComponent(id.value)}`, { method: 'PATCH', body: corpo })
    await navigateTo(`/diario/esercizio/${aggiornata.exercise_id}`)
  }
  catch (err) {
    erroreSalvataggio.value = (err as Error).message
  }
  finally {
    inCorso.value = false
  }
}

const indietro = computed(() => (voce.value ? `/diario/esercizio/${voce.value.exercise_id}` : '/diario'))
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4">
    <UButton :to="indietro" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">
      Indietro
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="3" />

    <StatoVuoto
      v-else-if="nonDisponibile"
      icona="i-lucide-lock"
      titolo="Registrazione non disponibile"
      descrizione="Non esiste più oppure non è tra le tue."
    >
      <UButton to="/diario" icon="i-lucide-arrow-left">Vai al diario</UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <FormVoceDiario
      v-else-if="voce"
      :libreria="libreria"
      :iniziali="voce"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      etichetta-azione="Salva modifiche"
      @salva="salva"
      @annulla="navigateTo(indietro)"
    />
  </div>
</template>
