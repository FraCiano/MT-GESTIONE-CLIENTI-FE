<script setup lang="ts">
definePageMeta({ layout: 'app', titolo: 'Nuovo appuntamento' })

/**
 * Fissa un appuntamento. Con ?cliente=<id> il cliente è già scelto (si arriva
 * dalla sua pagina) e dopo il salvataggio si torna lì; il parametro vale solo
 * se il cliente è fra quelli visibili.
 */
const route = useRoute()
const { api } = useApi()
const toast = useToast()
const { appuntamenti, clienti, nomi, caricamento, errore, carica } = useAgenda()
onMounted(carica)

const richiesto = computed(() => {
  const c = route.query.cliente
  const id = Array.isArray(c) ? c[0] : c
  return id && clienti.value.some(x => x.id === id) ? id : null
})
const indietro = computed(() => (richiesto.value ? `/clienti/${richiesto.value}/appuntamenti` : '/agenda'))

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)
async function salva(corpo: Record<string, string>) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api('/api/appuntamenti', { method: 'POST', body: corpo })
    toast.add({ title: 'Appuntamento fissato', icon: 'i-lucide-check', color: 'success' })
    await navigateTo(indietro.value)
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4">
    <UButton :to="indietro" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">Indietro</UButton>
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <StatoVuoto v-else-if="clienti.length === 0" icona="i-lucide-users" titolo="Nessun cliente" descrizione="Non hai clienti a cui fissare un appuntamento." />
    <FormAppuntamento
      v-else
      :clienti="clienti"
      :agenda="appuntamenti"
      :nomi="nomi"
      :cliente-iniziale="richiesto"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      @salva="salva"
      @annulla="navigateTo(indietro)"
    />
  </div>
</template>
