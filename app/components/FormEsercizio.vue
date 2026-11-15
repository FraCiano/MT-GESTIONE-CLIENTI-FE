<script setup lang="ts">
import type { Esercizio, ValoriEsercizio } from '~/types/esercizio'
import { corpoEsercizio, DIFFICOLTA, etichetta, nomiSimili, valoriDa, valoriDistinti } from '~/types/esercizio'

/**
 * Il modulo di un esercizio, per crearlo e per modificarlo (amministratore e
 * collaboratore). Valida e consegna un corpo pronto; chi lo usa decide POST
 * o PATCH. Gruppo, tipo e attrezzatura si scelgono fra quelli esistenti o se
 * ne crea uno nuovo, salvato in minuscolo come gli altri.
 */
const props = withDefaults(defineProps<{
  libreria: Esercizio[]
  iniziali?: Esercizio | null
  inCorso?: boolean
  errore?: string | null
  etichettaAzione?: string
}>(), { iniziali: null, inCorso: false, errore: null, etichettaAzione: 'Salva esercizio' })

const emit = defineEmits<{ salva: [corpo: Record<string, string | null>], annulla: [] }>()

const valori = ref<ValoriEsercizio>(valoriDa(props.iniziali))
const problemi = ref<string[]>([])
watch(valori, () => { problemi.value = [] }, { deep: true })

/** Le opzioni di una categoria: quelle esistenti più l'eventuale valore nuovo. */
function opzioni(campo: 'muscle_group' | 'equipment_type'): string[] {
  const esistenti = valoriDistinti(props.libreria, campo)
  const attuale = valori.value[campo].trim().toLowerCase()
  return attuale && !esistenti.includes(attuale) ? [...esistenti, attuale] : esistenti
}
const tipi = computed(() => {
  const s = new Set(props.libreria.map(e => e.exercise_type).filter((x): x is string => Boolean(x)))
  const attuale = valori.value.exercise_type.trim().toLowerCase()
  if (attuale) s.add(attuale)
  return [...s].sort((a, b) => a.localeCompare(b, 'it'))
})
const opzioniDifficolta = DIFFICOLTA.map(d => ({ label: etichetta(d), value: d as string }))

/**
 * L'apertura dei menu con "Crea" la decide la pagina: scegliendo una voce
 * esistente il menu si chiude da solo, creandone una nuova no. Restando
 * aperto tratteneva il fuoco, e il tocco successivo su un altro campo serviva
 * solo a chiuderlo.
 */
const aperti = reactive({ muscle_group: false, exercise_type: false, equipment_type: false })
function crea(campo: 'muscle_group' | 'exercise_type' | 'equipment_type', testo: string) {
  valori.value[campo] = testo.trim().toLowerCase()
  // Al ciclo successivo: chiudendo subito, il componente lo riapre mentre
  // finisce di gestire la selezione (verificato nel browser).
  nextTick(() => { aperti[campo] = false })
}
const voce = (v: string) => ({ label: etichetta(v), value: v })

/** Avviso, non blocco: due nomi quasi uguali di solito sono un doppione. */
const simili = computed(() => nomiSimili(valori.value.name, props.libreria, props.iniziali?.id))

function invia() {
  const esito = corpoEsercizio(valori.value, props.iniziali)
  if (!esito.ok) { problemi.value = esito.problemi; return }
  emit('salva', esito.corpo)
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="invia">
    <UPageCard>
      <div class="space-y-4">
        <UFormField label="Nome" required>
          <UInput v-model="valori.name" class="w-full" placeholder="Hip thrust con bilanciere" />
        </UFormField>
        <UAlert
          v-if="simili.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-copy"
          title="Esiste già un esercizio quasi uguale"
          :description="`«${simili[0]!.name}»: controlla di non creare un doppione.`"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField label="Gruppo muscolare" required>
            <USelectMenu
              v-model="valori.muscle_group"
              v-model:open="aperti.muscle_group"
              :items="opzioni('muscle_group').map(voce)"
              value-key="value"
              create-item
              placeholder="Scegli o scrivine uno nuovo"
              class="w-full"
              @create="(t: string) => crea('muscle_group', t)"
            />
          </UFormField>
          <UFormField label="Difficoltà">
            <USelect v-model="valori.difficulty_level" :items="opzioniDifficolta" placeholder="Non indicata" class="w-full" />
          </UFormField>
          <UFormField label="Tipo">
            <USelectMenu
              v-model="valori.exercise_type"
              v-model:open="aperti.exercise_type"
              :items="tipi.map(voce)"
              value-key="value"
              create-item
              placeholder="Forza, isolamento…"
              class="w-full"
              @create="(t: string) => crea('exercise_type', t)"
            />
          </UFormField>
          <UFormField label="Attrezzatura">
            <USelectMenu
              v-model="valori.equipment_type"
              v-model:open="aperti.equipment_type"
              :items="opzioni('equipment_type').map(voce)"
              value-key="value"
              create-item
              placeholder="Bilanciere, manubri…"
              class="w-full"
              @create="(t: string) => crea('equipment_type', t)"
            />
          </UFormField>
        </div>

        <UFormField label="Attrezzo specifico" help="Facoltativo, per esempio «manubri e panca inclinata».">
          <UInput v-model="valori.equipment" class="w-full" />
        </UFormField>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <UFormField label="Muscolo principale"><UInput v-model="valori.primary_muscle" class="w-full" /></UFormField>
          <UFormField label="Secondario"><UInput v-model="valori.secondary_muscle" class="w-full" /></UFormField>
          <UFormField label="Terziario"><UInput v-model="valori.tertiary_muscle" class="w-full" /></UFormField>
        </div>

        <UFormField label="Come si esegue">
          <UTextarea v-model="valori.description" :rows="3" class="w-full" placeholder="Posizione, movimento, errori da evitare." />
        </UFormField>

        <UFormField label="Video" help="Un indirizzo web, per esempio https://youtu.be/…">
          <UInput v-model="valori.video_url" type="url" inputmode="url" class="w-full" placeholder="https://" />
        </UFormField>
      </div>
    </UPageCard>

    <UAlert v-if="problemi.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Controlla questi punti">
      <template #description>
        <ul class="list-inside list-disc space-y-1"><li v-for="p in problemi" :key="p">{{ p }}</li></ul>
      </template>
    </UAlert>
    <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <UButton color="neutral" variant="ghost" :disabled="inCorso" block class="sm:w-auto" @click="emit('annulla')">Annulla</UButton>
      <UButton type="submit" :loading="inCorso" block class="sm:w-auto">{{ etichettaAzione }}</UButton>
    </div>
  </form>
</template>
