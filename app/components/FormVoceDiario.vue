<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { VoceDiario } from '~/types/diario'
import { corpoVoce, ordinaVoci, riassuntoVoce } from '~/types/diario'
import { etichetta, ordinaPerNome } from '~/types/esercizio'
import { isoInGiorno, oggiInGiorno } from '~/types/misurazione'

/**
 * Il modulo di una voce del diario, per creare e per modificare.
 *
 * È pensato per la palestra: carico, ripetizioni e serie hanno i pulsanti
 * + e −, e scegliendo un esercizio si precompilano con i valori dell'ultima
 * volta. Di solito si ripete o si aumenta di poco: uno o due tocchi.
 *
 * Come FormMisurazione, il componente non parla col backend per salvare:
 * valida e consegna un corpo pronto. Legge però lo storico dell'esercizio
 * scelto, per mostrare "Ultima volta" e precompilare.
 */
const props = withDefaults(defineProps<{
  libreria: Esercizio[]
  /** Assente in creazione, presente in modifica. */
  iniziali?: VoceDiario | null
  /** Esercizio già scelto, per esempio arrivando dalla scheda. */
  esercizioIniziale?: string | null
  inCorso?: boolean
  errore?: string | null
  etichettaAzione?: string
}>(), {
  iniziali: null,
  esercizioIniziale: null,
  inCorso: false,
  errore: null,
  etichettaAzione: 'Salva allenamento',
})

const emit = defineEmits<{
  salva: [corpo: Record<string, string | number | null>]
  annulla: []
}>()

const { api } = useApi()
const inModifica = computed(() => props.iniziali !== null)
const oggi = oggiInGiorno()

// undefined e non null per "nessuna scelta": è ciò che USelectMenu si aspetta.
const esercizio = ref<string | undefined>(props.iniziali?.exercise_id ?? props.esercizioIniziale ?? undefined)
const giorno = ref(props.iniziali ? isoInGiorno(props.iniziali.logged_at) : oggi)
const carico = ref<number | undefined>(props.iniziali?.weight_used ?? undefined)
const ripetizioni = ref<number | undefined>(props.iniziali?.reps_done ?? undefined)
const serie = ref<number | undefined>(props.iniziali?.sets_done ?? undefined)
const note = ref(props.iniziali?.notes ?? '')

const opzioni = computed(() => ordinaPerNome(props.libreria).map(e => ({
  label: e.name,
  value: e.id,
  description: etichetta(e.muscle_group),
})))

// ── "Ultima volta" ──────────────────────────────────────────
const ultima = ref<VoceDiario | null>(null)

async function caricaUltima(id: string | undefined) {
  ultima.value = null
  if (!id) return
  try {
    const voci = await api<VoceDiario[]>(`/api/workout-logs?exerciseId=${encodeURIComponent(id)}`)
    // In modifica la voce che si sta correggendo non è "l'ultima volta".
    ultima.value = ordinaVoci(voci).find(v => v.id !== props.iniziali?.id) ?? null
  }
  catch {
    // È un aiuto, non un requisito: se non arriva, il modulo funziona lo stesso.
  }
  // Si precompila solo in creazione e solo se l'utente non ha ancora scritto
  // niente: non si sovrascrive mai un valore inserito a mano.
  if (!inModifica.value && ultima.value && carico.value === undefined
    && ripetizioni.value === undefined && serie.value === undefined) {
    carico.value = ultima.value.weight_used ?? undefined
    ripetizioni.value = ultima.value.reps_done ?? undefined
    serie.value = ultima.value.sets_done ?? undefined
  }
}

watch(esercizio, caricaUltima, { immediate: true })

const formatoBreve = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })

// ── Invio ───────────────────────────────────────────────────
const problemi = ref<string[]>([])

// Un avviso vale per i valori con cui è nato: appena l'utente corregge un
// campo sparisce, altrimenti sembrerebbe che l'errore ci sia ancora.
watch([esercizio, giorno, carico, ripetizioni, serie, note], () => { problemi.value = [] })

function invia() {
  const esito = corpoVoce({
    exercise_id: esercizio.value ?? null,
    giorno: giorno.value,
    weight_used: carico.value,
    reps_done: ripetizioni.value,
    sets_done: serie.value,
    notes: note.value,
  }, { iniziali: props.iniziali })

  if (!esito.ok) {
    problemi.value = esito.problemi
    return
  }
  problemi.value = []
  emit('salva', esito.corpo)
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="invia">
    <UPageCard>
      <div class="space-y-5">
        <UFormField label="Esercizio" required>
          <USelectMenu
            v-model="esercizio"
            :items="opzioni"
            value-key="value"
            :filter-fields="['label', 'description']"
            placeholder="Scegli l'esercizio"
            :search-input="{ placeholder: 'Cerca per nome o gruppo' }"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UAlert
          v-if="ultima"
          color="neutral"
          variant="subtle"
          icon="i-lucide-history"
          :title="`Ultima volta, ${formatoBreve.format(new Date(ultima.logged_at))}`"
          :description="riassuntoVoce(ultima)"
        />

        <!-- Su telefono una colonna: pulsanti grandi, facili da centrare con
             il pollice. Da tablet in su, tre colonne. I pulsanti + e − hanno
             già il nome "Aumenta" / "Diminuisci" dalla traduzione italiana.
             Ripetizioni e serie partono da 1: da campo vuoto il primo tocco su
             "Aumenta" porta al minimo, e con 0 sarebbe un tocco sprecato. -->
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <UFormField label="Carico" help="In kg. Lascia vuoto a corpo libero.">
            <UInputNumber
              v-model="carico"
              :min="0"
              :max="500"
              :step="2.5"
              :format-options="{ maximumFractionDigits: 2 }"
              size="xl"
              class="w-full"
              placeholder="—"
            />
          </UFormField>
          <UFormField label="Ripetizioni">
            <UInputNumber
              v-model="ripetizioni"
              :min="1"
              :max="200"
              :step="1"
              size="xl"
              class="w-full"
              placeholder="—"
            />
          </UFormField>
          <UFormField label="Serie">
            <UInputNumber
              v-model="serie"
              :min="1"
              :max="30"
              :step="1"
              size="xl"
              class="w-full"
              placeholder="—"
            />
          </UFormField>
        </div>

        <UFormField label="Data">
          <UInput v-model="giorno" type="date" :max="oggi" class="w-full sm:w-56" />
        </UFormField>

        <UFormField label="Note" help="Facoltative: sensazioni, tecnica, cosa cambiare la prossima volta.">
          <UTextarea v-model="note" :rows="2" class="w-full" placeholder="Ultima serie faticosa, la prossima volta stesso carico." />
        </UFormField>
      </div>
    </UPageCard>

    <UAlert
      v-if="problemi.length"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="problemi.length === 1 ? 'Controlla questo punto' : 'Controlla questi punti'"
    >
      <template #description>
        <ul class="list-inside list-disc space-y-1">
          <li v-for="p in problemi" :key="p">{{ p }}</li>
        </ul>
      </template>
    </UAlert>

    <UAlert
      v-if="errore"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="Salvataggio non riuscito"
      :description="errore"
    />

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <UButton color="neutral" variant="ghost" :disabled="inCorso" block class="sm:w-auto" @click="emit('annulla')">
        Annulla
      </UButton>
      <UButton type="submit" :loading="inCorso" size="lg" block class="sm:w-auto">
        {{ etichettaAzione }}
      </UButton>
    </div>
  </form>
</template>
