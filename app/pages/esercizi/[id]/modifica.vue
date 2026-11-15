<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'

definePageMeta({ layout: 'app', titolo: 'Modifica esercizio' })

/** Modifica un esercizio della libreria: si manda solo ciò che è cambiato. */
const route = useRoute()
const { api } = useApi()
const toast = useToast()
const id = computed(() => String(route.params.id))

const esercizio = ref<Esercizio | null>(null)
const libreria = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonTrovato = ref(false)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonTrovato.value = false
  try {
    ;[esercizio.value, libreria.value] = await Promise.all([
      api<Esercizio>(`/api/exercises/${encodeURIComponent(id.value)}`),
      api<Esercizio[]>('/api/exercises'),
    ])
  }
  catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) nonTrovato.value = true
    else errore.value = (err as Error).message
  }
  finally { caricamento.value = false }
}
onMounted(carica)

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: Record<string, string | null>) {
  if (Object.keys(corpo).length === 0) {
    toast.add({ title: 'Nessuna modifica da salvare', icon: 'i-lucide-info', color: 'neutral' })
    return
  }
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api(`/api/exercises/${encodeURIComponent(id.value)}`, { method: 'PATCH', body: corpo })
    await navigateTo(`/esercizi/${id.value}`)
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl space-y-4">
    <UButton :to="`/esercizi/${id}`" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">Torna all'esercizio</UButton>
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoVuoto v-else-if="nonTrovato" icona="i-lucide-search-x" titolo="Esercizio non trovato" descrizione="Potrebbe essere stato tolto dalla libreria.">
      <UButton to="/esercizi" icon="i-lucide-arrow-left">Torna alla libreria</UButton>
    </StatoVuoto>
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <FormEsercizio
      v-else-if="esercizio"
      :libreria="libreria"
      :iniziali="esercizio"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      etichetta-azione="Salva modifiche"
      @salva="salva"
      @annulla="navigateTo(`/esercizi/${id}`)"
    />
  </div>
</template>
