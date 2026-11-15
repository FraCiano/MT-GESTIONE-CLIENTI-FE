<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import {
  coloreDifficolta, etichetta, filtraEsercizi, ordinaPerNome, valoriDistinti,
} from '~/types/esercizio'

definePageMeta({ layout: 'app', titolo: 'Libreria esercizi' })

/**
 * La libreria degli esercizi, per tutti i ruoli.
 *
 * Si scarica l'elenco intero una volta e si filtra nel browser: sono poche
 * decine di righe, e così la ricerca risponde a ogni tasto senza aspettare la
 * rete — che in palestra, sul telefono, è spesso lenta.
 *
 * I filtri vivono nell'indirizzo (?q=…&gruppo=…&attrezzatura=…): tornando
 * indietro dal dettaglio si ritrova la ricerca com'era.
 */
const { api } = useApi()
const user = useUserStore()
const route = useRoute()
const router = useRouter()

const esercizi = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    esercizi.value = ordinaPerNome(await api<Esercizio[]>('/api/exercises'))
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

// ── Filtri, sincronizzati con l'indirizzo ───────────────────
/** Un parametro della query può arrivare come elenco: si tiene il primo. */
function leggi(nome: string): string {
  const v = route.query[nome]
  return (Array.isArray(v) ? v[0] : v) ?? ''
}

const testo = ref(leggi('q'))
const gruppo = ref(leggi('gruppo'))
const attrezzatura = ref(leggi('attrezzatura'))

// USelect non accetta '' come valore di un'opzione (reka-ui lo rifiuta con un
// errore), quindi "tutte" ha un valore sentinella.
const TUTTE = '__tutte__'
const attrezzaturaScelta = computed({
  get: () => attrezzatura.value || TUTTE,
  set: (v: string) => { attrezzatura.value = v === TUTTE ? '' : v },
})

watch([testo, gruppo, attrezzatura], ([q, g, a]) => {
  // replace e non push: digitare una ricerca non deve riempire la cronologia
  // del pulsante "indietro" con una voce per ogni lettera.
  router.replace({
    query: { ...(q && { q }), ...(g && { gruppo: g }), ...(a && { attrezzatura: a }) },
  })
})

const gruppi = computed(() => valoriDistinti(esercizi.value, 'muscle_group'))
const opzioniAttrezzatura = computed(() => [
  { label: 'Tutte le attrezzature', value: TUTTE },
  ...valoriDistinti(esercizi.value, 'equipment_type').map(v => ({ label: etichetta(v), value: v })),
])

const risultati = computed(() => filtraEsercizi(esercizi.value, {
  testo: testo.value, gruppo: gruppo.value, attrezzatura: attrezzatura.value,
}))

const filtriAttivi = computed(() => Boolean(testo.value || gruppo.value || attrezzatura.value))

function azzeraFiltri() {
  testo.value = ''
  gruppo.value = ''
  attrezzatura.value = ''
}
</script>

<template>
  <div class="space-y-4">
    <StatoCaricamento v-if="caricamento" :righe="5" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <StatoVuoto
      v-else-if="esercizi.length === 0"
      icona="i-lucide-dumbbell"
      titolo="La libreria è vuota"
      :descrizione="user.isClient ? 'Non ci sono ancora esercizi. Quando il tuo trainer ne aggiungerà, li troverai qui.' : 'Aggiungi il primo esercizio alla libreria.'"
    >
      <UButton v-if="!user.isClient" to="/esercizi/nuovo" icon="i-lucide-plus">Nuovo esercizio</UButton>
    </StatoVuoto>

    <template v-else>
      <!-- La libreria la gestiscono amministratore e collaboratore. -->
      <div v-if="!user.isClient" class="flex justify-end">
        <UButton to="/esercizi/nuovo" icon="i-lucide-plus">Nuovo esercizio</UButton>
      </div>
      <div class="flex flex-col gap-3 sm:flex-row">
        <UInput
          v-model="testo"
          icon="i-lucide-search"
          placeholder="Cerca per nome o muscolo"
          class="w-full sm:flex-1"
          :ui="{ trailing: 'pe-1' }"
        >
          <template v-if="testo" #trailing>
            <UButton
              color="neutral"
              variant="link"
              size="sm"
              icon="i-lucide-x"
              aria-label="Cancella la ricerca"
              @click="testo = ''"
            />
          </template>
        </UInput>
        <USelect
          v-model="attrezzaturaScelta"
          :items="opzioniAttrezzatura"
          class="w-full sm:w-56"
          aria-label="Filtra per attrezzatura"
        />
      </div>

      <!-- Sul telefono i gruppi scorrono in orizzontale: si cambia gruppo con
           un tocco, senza aprire un menu. -->
      <div class="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        <UButton
          :variant="gruppo === '' ? 'solid' : 'outline'"
          size="sm"
          class="shrink-0"
          @click="gruppo = ''"
        >
          Tutti
        </UButton>
        <UButton
          v-for="g in gruppi"
          :key="g"
          :variant="gruppo === g ? 'solid' : 'outline'"
          size="sm"
          class="shrink-0"
          :aria-pressed="gruppo === g"
          @click="gruppo = gruppo === g ? '' : g"
        >
          {{ etichetta(g) }}
        </UButton>
      </div>

      <p class="text-sm text-muted" aria-live="polite">
        {{ risultati.length }} {{ risultati.length === 1 ? 'esercizio' : 'esercizi' }}
        <template v-if="filtriAttivi"> su {{ esercizi.length }}</template>
      </p>

      <StatoVuoto
        v-if="risultati.length === 0"
        icona="i-lucide-search-x"
        titolo="Nessun esercizio corrisponde"
        descrizione="Prova con meno parole, oppure togli un filtro."
      >
        <UButton icon="i-lucide-filter-x" @click="azzeraFiltri">
          Azzera i filtri
        </UButton>
      </StatoVuoto>

      <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <UPageCard
          v-for="e in risultati"
          :key="e.id"
          :to="`/esercizi/${e.id}`"
          class="transition-colors hover:border-primary/50"
        >
          <div class="space-y-2">
            <p class="font-medium text-highlighted">{{ e.name }}</p>
            <div class="flex flex-wrap gap-1.5">
              <UBadge variant="subtle" size="sm">{{ etichetta(e.muscle_group) }}</UBadge>
              <UBadge
                v-if="e.difficulty_level"
                :color="coloreDifficolta(e.difficulty_level)"
                variant="subtle"
                size="sm"
              >
                {{ etichetta(e.difficulty_level) }}
              </UBadge>
            </div>
            <p v-if="e.primary_muscle || e.equipment_type" class="text-sm text-muted">
              <template v-if="e.primary_muscle">{{ etichetta(e.primary_muscle) }}</template>
              <template v-if="e.primary_muscle && e.equipment_type"> · </template>
              <template v-if="e.equipment_type">{{ etichetta(e.equipment_type) }}</template>
            </p>
          </div>
        </UPageCard>
      </div>
    </template>
  </div>
</template>
