<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { SchedaCompleta, SchedaRiepilogo } from '~/types/scheda'
import type { StatoEditor } from '~/types/editorScheda'
import { statoDaScheda, statoVuoto } from '~/types/editorScheda'
import { ordinaScheda, schedaAttiva } from '~/types/scheda'

definePageMeta({ layout: 'app', titolo: 'Nuova scheda' })

/**
 * Crea una scheda per il cliente. Il backend archivia da solo la scheda
 * attiva: lo si dice prima, come chiede il piano. Si può partire da zero
 * oppure da una copia della scheda attuale, che è il caso più frequente (si
 * cambia qualcosa per il blocco successivo): la copia non porta con sé gli
 * id, perché è una scheda nuova, e il nome si lascia vuoto perché deve essere
 * diverso (il backend lo vuole unico per cliente).
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const toast = useToast()
const { cliente: confermato } = useCliente(id)

const libreria = ref<Esercizio[]>([])
const attiva = ref<SchedaCompleta | null>(null)
const iniziale = ref<StatoEditor | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const [lib, elenco] = await Promise.all([
      api<Esercizio[]>('/api/exercises'),
      api<SchedaRiepilogo[]>(`/api/workout-plans?clientId=${encodeURIComponent(id.value)}`),
    ])
    libreria.value = lib
    const a = schedaAttiva(elenco)
    attiva.value = a ? ordinaScheda(await api<SchedaCompleta>(`/api/workout-plans/${encodeURIComponent(a.id)}`)) : null
    iniziale.value = statoVuoto()
  }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })

/** Ricomincia dalla copia della scheda attuale (l'editor si rimonta con la chiave). */
const versione = ref(0)
function copiaAttuale() {
  if (!attiva.value) return
  iniziale.value = { ...statoDaScheda(attiva.value), name: '' }
  versione.value++
}

const sporco = ref(false)
const { libera } = useGuardiaUscita(sporco)
const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: object) {
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    await api('/api/workout-plans', { method: 'POST', body: { client_id: id.value, ...corpo } })
    libera()
    toast.add({ title: 'Scheda creata', icon: 'i-lucide-check', color: 'success' })
    await navigateTo(`/clienti/${id.value}/scheda`)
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
        v-if="attiva"
        color="warning"
        variant="subtle"
        icon="i-lucide-archive"
        title="La scheda attiva verrà archiviata"
        :description="`Salvando, «${attiva.name}» passa fra le schede precedenti e il cliente vedrà la nuova.`"
      >
        <template #actions>
          <UButton size="sm" variant="outline" color="neutral" icon="i-lucide-copy" @click="copiaAttuale">Parti da una copia</UButton>
        </template>
      </UAlert>
      <EditorScheda
        :key="versione"
        :iniziale="iniziale"
        :libreria="libreria"
        modo="crea"
        :in-corso="inCorso"
        :errore="erroreSalvataggio"
        @salva="salva"
        @sporco="v => sporco = v"
        @annulla="navigateTo(`/clienti/${id}/scheda`)"
      />
    </template>
  </ClienteTestata>
</template>
