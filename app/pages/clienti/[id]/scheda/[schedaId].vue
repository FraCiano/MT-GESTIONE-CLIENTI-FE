<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { SchedaCompleta } from '~/types/scheda'
import type { StatoEditor } from '~/types/editorScheda'
import { statoDaScheda } from '~/types/editorScheda'
import { ordinaScheda } from '~/types/scheda'

definePageMeta({ layout: 'app', titolo: 'Modifica scheda' })

/**
 * Modifica la scheda attiva di un cliente. La PATCH sincronizza la
 * struttura: l'editor conserva gli id di ciò che arriva dal backend, così gli
 * allenamenti registrati dalla scheda restano collegati alle loro righe.
 * Le schede archiviate si consultano e basta; una scheda di un altro cliente
 * (id scambiato nell'indirizzo) risulta non trovata.
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const idScheda = computed(() => String(route.params.schedaId))
const { api } = useApi()
const toast = useToast()
const { cliente: confermato } = useCliente(id)

const libreria = ref<Esercizio[]>([])
const scheda = ref<SchedaCompleta | null>(null)
const iniziale = ref<StatoEditor | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonModificabile = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonModificabile.value = null
  try {
    const [lib, s] = await Promise.all([
      api<Esercizio[]>('/api/exercises'),
      api<SchedaCompleta>(`/api/workout-plans/${encodeURIComponent(idScheda.value)}`),
    ])
    libreria.value = lib
    if (s.client_id !== id.value) nonModificabile.value = 'Questa scheda non è di questo cliente.'
    else if (s.status !== 'active') nonModificabile.value = 'Le schede archiviate si consultano e basta: per cambiare programma, crea una scheda nuova.'
    else {
      scheda.value = ordinaScheda(s)
      iniziale.value = statoDaScheda(scheda.value)
    }
  }
  catch (err) {
    const stato = (err as { statusCode?: number }).statusCode
    if (stato === 404 || stato === 403) nonModificabile.value = 'Scheda non trovata.'
    else errore.value = (err as Error).message
  }
  finally { caricamento.value = false }
}
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })

const sporco = ref(false)
const { libera } = useGuardiaUscita(sporco)
const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: object) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api(`/api/workout-plans/${encodeURIComponent(idScheda.value)}`, { method: 'PATCH', body: corpo })
    libera()
    toast.add({ title: 'Scheda salvata', icon: 'i-lucide-check', color: 'success' })
    await navigateTo(`/clienti/${id.value}/scheda`)
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}
</script>

<template>
  <ClienteTestata :id="id">
    <StatoCaricamento v-if="caricamento" :righe="4" />
    <StatoVuoto v-else-if="nonModificabile" icona="i-lucide-lock" titolo="Scheda non modificabile" :descrizione="nonModificabile">
      <UButton :to="`/clienti/${id}/scheda`" icon="i-lucide-arrow-left">Torna alla scheda</UButton>
    </StatoVuoto>
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <EditorScheda
      v-else-if="iniziale"
      :iniziale="iniziale"
      :libreria="libreria"
      modo="modifica"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      @salva="salva"
      @sporco="v => sporco = v"
      @annulla="navigateTo(`/clienti/${id}/scheda`)"
    />
  </ClienteTestata>
</template>
