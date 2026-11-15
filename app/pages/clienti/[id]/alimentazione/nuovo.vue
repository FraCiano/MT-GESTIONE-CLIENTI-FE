<script setup lang="ts">
import type { PianoCompleto, PianoRiepilogo } from '~/types/nutrizione'
import type { StatoPiano } from '~/types/editorPiano'
import { corpoPiano, statoDaPiano, statoVuoto } from '~/types/editorPiano'
import { ordinaPiano, pianoAttivo } from '~/types/nutrizione'

definePageMeta({ layout: 'app', titolo: 'Nuovo piano alimentare' })

/**
 * Crea un piano alimentare per il cliente, da zero o, con ?da=<id>, come
 * nuova versione di un piano esistente (una sua copia). Il backend archivia
 * da solo il piano attivo: lo si dice prima.
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const toast = useToast()
const { cliente: confermato } = useCliente(id)

const attivo = ref<PianoRiepilogo | null>(null)
const iniziale = ref<StatoPiano | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const elenco = await api<PianoRiepilogo[]>(`/api/nutrition-plans?clientId=${encodeURIComponent(id.value)}`)
    attivo.value = pianoAttivo(elenco)
    const da = typeof route.query.da === 'string' ? route.query.da : null
    // La copia vale solo se il piano è davvero di questo cliente.
    if (da && elenco.some(p => p.id === da)) iniziale.value = statoDaPiano(ordinaPiano(await api<PianoCompleto>(`/api/nutrition-plans/${encodeURIComponent(da)}`)))
    else iniziale.value = statoVuoto()
  }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })

const sporco = ref(false)
const { libera } = useGuardiaUscita(sporco)
const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(stato: StatoPiano) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api('/api/nutrition-plans', { method: 'POST', body: corpoPiano(stato, id.value) })
    libera()
    toast.add({ title: 'Piano alimentare creato', icon: 'i-lucide-check', color: 'success' })
    await navigateTo(`/clienti/${id.value}/alimentazione`)
  }
  catch (err) { erroreSalvataggio.value = (err as Error).message }
  finally { inCorso.value = false }
}
</script>

<template>
  <ClienteTestata :id="id">
    <StatoCaricamento v-if="caricamento" :righe="4" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <template v-else-if="iniziale">
      <UAlert
        v-if="attivo"
        color="warning"
        variant="subtle"
        icon="i-lucide-archive"
        title="Il piano attivo verrà archiviato"
        :description="`Salvando, «${attivo.name}» passa fra i piani precedenti e il cliente vedrà il nuovo.`"
      />
      <EditorPiano
        :iniziale="iniziale"
        :in-corso="inCorso"
        :errore="erroreSalvataggio"
        @salva="salva"
        @sporco="v => sporco = v"
        @annulla="navigateTo(`/clienti/${id}/alimentazione`)"
      />
    </template>
  </ClienteTestata>
</template>
