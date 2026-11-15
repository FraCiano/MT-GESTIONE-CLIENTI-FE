<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'

definePageMeta({ layout: 'app', titolo: 'Nuovo esercizio' })

/**
 * Aggiunge un esercizio alla libreria (amministratore e collaboratore: la
 * pagina è riservata nel middleware). Il nome già usato arriva come 409 e si
 * mostra così com'è: il messaggio del backend è già chiaro.
 */
const { api } = useApi()
const libreria = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try { libreria.value = await api<Esercizio[]>('/api/exercises') }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}
onMounted(carica)

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: Record<string, string | null>) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    const creato = await api<Esercizio>('/api/exercises', { method: 'POST', body: corpo })
    await navigateTo(`/esercizi/${creato.id}`)
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl space-y-4">
    <UButton to="/esercizi" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">Libreria esercizi</UButton>
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <FormEsercizio v-else :libreria="libreria" :in-corso="inCorso" :errore="erroreSalvataggio" @salva="salva" @annulla="navigateTo('/esercizi')" />
  </div>
</template>
