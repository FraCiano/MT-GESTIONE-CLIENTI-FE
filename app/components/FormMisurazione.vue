<script setup lang="ts">
import type { ChiaveMisura, CheckFisico } from '~/types/misurazione'
import { CAMPI_MISURA, corpoMisurazione, isoInGiorno, oggiInGiorno } from '~/types/misurazione'

/**
 * Il modulo di una misurazione, usato sia per crearne una nuova sia per
 * modificarne una esistente: i campi sono gli stessi, e duplicarli vorrebbe
 * dire correggere ogni validazione due volte.
 *
 * Il componente non parla col backend: raccoglie, valida e consegna un corpo
 * già pronto. Chi lo usa decide se mandarlo in POST o in PATCH, e aggiunge
 * quello che riguarda la rotta (per esempio client_id, che serve solo alla
 * creazione).
 *
 * I valori iniziali sono letti alla creazione del componente: la pagina di
 * modifica lo monta con un v-if, quando i dati sono già arrivati.
 */
const props = withDefaults(defineProps<{
  /** Assente in creazione, presente in modifica. */
  iniziali?: CheckFisico | null
  /** Salvataggio in corso: blocca i pulsanti. */
  inCorso?: boolean
  /** Errore arrivato dal backend, già tradotto da useApi. */
  errore?: string | null
  etichettaAzione?: string
}>(), {
  iniziali: null,
  inCorso: false,
  errore: null,
  etichettaAzione: 'Salva misurazione',
})

const emit = defineEmits<{
  salva: [corpo: Record<string, number | string | null>]
  annulla: []
}>()

const inModifica = computed(() => props.iniziali !== null)

const giorno = ref(
  props.iniziali ? isoInGiorno(props.iniziali.recorded_at) : oggiInGiorno(),
)
const note = ref(props.iniziali?.notes ?? '')

// I valori dei campi numerici. Il tipo ammette la stringa perché è ciò che
// l'input restituisce quando viene svuotato: la pulizia avviene all'invio.
const valori = ref<Partial<Record<ChiaveMisura, number | string>>>(
  Object.fromEntries(
    CAMPI_MISURA
      .filter(c => props.iniziali?.[c.chiave] != null)
      .map(c => [c.chiave, props.iniziali![c.chiave] as number]),
  ),
)

const problemi = ref<string[]>([])

// Un avviso vale per i valori con cui è nato: appena l'utente corregge un
// campo sparisce, altrimenti sembrerebbe che l'errore ci sia ancora.
watch([giorno, note, valori], () => { problemi.value = [] }, { deep: true })

/** Il massimo dell'input data: una misurazione nel futuro non esiste. */
const oggi = oggiInGiorno()

function invia() {
  const esito = corpoMisurazione({
    giorno: giorno.value,
    grezzi: valori.value,
    note: note.value,
    iniziali: props.iniziali,
  })

  if (!esito.ok) {
    problemi.value = esito.problemi
    return
  }

  problemi.value = []
  emit('salva', esito.corpo)
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="invia">
    <UPageCard>
      <div class="space-y-6">
        <UFormField
          label="Data della misurazione"
          :help="inModifica ? undefined : 'Di norma oggi. Puoi indicare un giorno passato se la stai registrando in ritardo.'"
        >
          <UInput v-model="giorno" type="date" :max="oggi" class="w-full sm:w-56" />
        </UFormField>

        <USeparator label="Misure" />

        <p class="text-sm text-muted">
          Nessun campo è obbligatorio: compila quelli che hai rilevato e lascia
          vuoti gli altri.
        </p>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField v-for="c in CAMPI_MISURA" :key="c.chiave" :label="c.label">
            <UInput
              v-model="valori[c.chiave]"
              type="number"
              step="0.1"
              :placeholder="c.segnaposto"
              class="w-full"
            >
              <template #trailing>
                <span class="text-xs text-dimmed">{{ c.unita }}</span>
              </template>
            </UInput>
          </UFormField>
        </div>

        <UFormField label="Note" help="Facoltative: come ti sentivi, condizioni della rilevazione, qualsiasi cosa utile a rileggerla fra mesi.">
          <UTextarea
            v-model="note"
            :rows="3"
            placeholder="Misurata a digiuno, dopo una settimana di scarico."
            class="w-full"
          />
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
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="inCorso"
        block
        class="sm:w-auto"
        @click="emit('annulla')"
      >
        Annulla
      </UButton>
      <UButton type="submit" :loading="inCorso" block class="sm:w-auto">
        {{ etichettaAzione }}
      </UButton>
    </div>
  </form>
</template>
