<script setup lang="ts">
import type { Appuntamento } from '~/types/appuntamento'

definePageMeta({ layout: 'app', titolo: 'Appuntamento' })

/** Modifica o disdetta di un appuntamento (amministratore e collaboratore). */
const route = useRoute()
const { api } = useApi()
const toast = useToast()
const id = computed(() => String(route.params.id))
const { appuntamenti, clienti, nomi, caricamento: caricamentoAgenda, carica: caricaAgenda } = useAgenda()

const appuntamento = ref<Appuntamento | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonTrovato = ref(false)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonTrovato.value = false
  try { appuntamento.value = await api<Appuntamento>(`/api/appuntamenti/${encodeURIComponent(id.value)}`) }
  catch (err) {
    const s = (err as { statusCode?: number }).statusCode
    if (s === 404 || s === 403) nonTrovato.value = true
    else errore.value = (err as Error).message
  }
  finally { caricamento.value = false }
}
onMounted(() => { carica(); caricaAgenda() })

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)
async function salva(corpo: Record<string, string>) {
  if (Object.keys(corpo).length === 0) {
    toast.add({ title: 'Nessuna modifica da salvare', icon: 'i-lucide-info', color: 'neutral' })
    return
  }
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api(`/api/appuntamenti/${encodeURIComponent(id.value)}`, { method: 'PATCH', body: corpo })
    toast.add({ title: 'Appuntamento aggiornato', icon: 'i-lucide-check', color: 'success' })
    await navigateTo('/agenda')
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}

const conferma = ref(false)
const disdetta = ref(false)
const erroreDisdetta = ref<string | null>(null)
async function disdici() {
  disdetta.value = true
  erroreDisdetta.value = null
  try {
    await api(`/api/appuntamenti/${encodeURIComponent(id.value)}`, { method: 'DELETE' })
    toast.add({ title: 'Appuntamento disdetto', icon: 'i-lucide-check', color: 'success' })
    await navigateTo('/agenda')
  }
  catch (err) { erroreDisdetta.value = (err as Error).message }
  finally { disdetta.value = false }
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4">
    <UButton to="/agenda" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">Agenda</UButton>
    <StatoCaricamento v-if="caricamento || caricamentoAgenda" :righe="3" />
    <StatoVuoto v-else-if="nonTrovato" icona="i-lucide-calendar-x" titolo="Appuntamento non trovato" descrizione="È stato disdetto, oppure riguarda un cliente che non segui.">
      <UButton to="/agenda" icon="i-lucide-arrow-left">Torna all'agenda</UButton>
    </StatoVuoto>
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <template v-else-if="appuntamento">
      <FormAppuntamento
        :clienti="clienti"
        :agenda="appuntamenti"
        :nomi="nomi"
        :iniziale="appuntamento"
        :in-corso="inCorso"
        :errore="erroreSalvataggio"
        @salva="salva"
        @annulla="navigateTo('/agenda')"
      />
      <UButton color="error" variant="subtle" icon="i-lucide-calendar-x" @click="conferma = true">Disdici l'appuntamento</UButton>
      <UModal v-model:open="conferma" title="Disdire l'appuntamento?" description="Viene cancellato e il cliente non lo vedrà più fra i suoi appuntamenti. Avvisalo tu: l'app non manda notifiche.">
        <template #footer>
          <div class="w-full space-y-3">
            <UAlert v-if="erroreDisdetta" color="error" variant="subtle" title="Disdetta non riuscita" :description="erroreDisdetta" />
            <div class="flex justify-end gap-2">
              <UButton color="neutral" variant="ghost" :disabled="disdetta" @click="conferma = false">Annulla</UButton>
              <UButton color="error" :loading="disdetta" @click="disdici">Disdici</UButton>
            </div>
          </div>
        </template>
      </UModal>
    </template>
  </div>
</template>
