<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { VoceDiario } from '~/types/diario'
import { formattaCarico, raggruppaPerEsercizio, riassuntoVoce } from '~/types/diario'

/**
 * Il diario di un cliente: gli esercizi registrati, dal più recente, ognuno
 * con l'ultima esecuzione e il record.
 *
 * Lo usano il cliente (/diario, senza clientId) e il trainer
 * (/clienti/[id]/diario, con il clientId). Per il trainer è in sola lettura:
 * niente "Registra allenamento", e lo storico si apre con ?cliente=.
 */
const props = withDefaults(defineProps<{ clientId?: string | null }>(), { clientId: null })
const { api } = useApi()
const q = computed(() => (props.clientId ? `?clientId=${encodeURIComponent(props.clientId)}` : ''))
const storico = (exerciseId: string) => `/diario/esercizio/${exerciseId}${props.clientId ? `?cliente=${encodeURIComponent(props.clientId)}` : ''}`

const voci = ref<VoceDiario[]>([])
const libreria = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    // Le due richieste non dipendono l'una dall'altra: partono insieme.
    ;[voci.value, libreria.value] = await Promise.all([
      api<VoceDiario[]>(`/api/workout-logs${q.value}`),
      api<Esercizio[]>('/api/exercises'),
    ])
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const gruppi = computed(() => raggruppaPerEsercizio(voci.value, libreria.value))

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">
        <template v-if="!caricamento && !errore && gruppi.length">
          {{ voci.length }} {{ voci.length === 1 ? 'registrazione' : 'registrazioni' }}
          su {{ gruppi.length }} {{ gruppi.length === 1 ? 'esercizio' : 'esercizi' }}
        </template>
      </p>
      <UButton v-if="!clientId" to="/diario/nuovo" icon="i-lucide-plus" class="shrink-0">
        Registra allenamento
      </UButton>
    </div>

    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <StatoVuoto
      v-else-if="gruppi.length === 0"
      icona="i-lucide-notebook-pen"
      :titolo="clientId ? 'Il diario è vuoto' : 'Il tuo diario è vuoto'"
      :descrizione="clientId ? 'Il cliente non ha ancora registrato allenamenti.' : 'Registra carico, ripetizioni e serie dopo ogni esercizio: qui vedrai i tuoi progressi nel tempo.'"
    >
      <UButton v-if="!clientId" to="/diario/nuovo" icon="i-lucide-plus">
        Registra il primo allenamento
      </UButton>
    </StatoVuoto>

    <div v-else class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <UPageCard
        v-for="g in gruppi"
        :key="g.exercise_id"
        :to="storico(g.exercise_id)"
        class="transition-colors hover:border-primary/50"
      >
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-3">
            <p class="font-medium" :class="g.esercizio ? 'text-highlighted' : 'text-muted'">
              {{ g.esercizio?.name ?? 'Esercizio non più in libreria' }}
            </p>
            <UBadge v-if="g.record !== null" variant="subtle" icon="i-lucide-trophy" class="shrink-0">
              {{ formattaCarico(g.record) }} kg
            </UBadge>
          </div>
          <p class="text-lg font-semibold text-highlighted">{{ riassuntoVoce(g.ultima) }}</p>
          <p class="text-sm text-muted">
            Ultima volta il {{ formatoData.format(new Date(g.ultima.logged_at)) }}
            · {{ g.voci.length }} {{ g.voci.length === 1 ? 'registrazione' : 'registrazioni' }}
          </p>
        </div>
      </UPageCard>
    </div>
  </div>
</template>
