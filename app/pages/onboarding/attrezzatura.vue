<script setup lang="ts">
import { ATTREZZI, elencoDaTesto, LUOGHI } from '~/types/profilo'
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const luoghi = LUOGHI

// La domanda sull'attrezzatura ha senso solo se non ci si allena in palestra:
// lì c'è tutto, chiederlo sarebbe una domanda inutile.
const chiediAttrezzatura = computed(() =>
  r.training_place === 'HOME_GYM' || r.training_place === 'CORPO_LIBERO')

// La selezione multipla viene conservata come elenco separato da virgole:
// il backend memorizza il campo come testo unico. Si riparte dalle risposte
// già date, così tornando indietro non si perdono.
const selezionati = ref<string[]>(elencoDaTesto(r.equipment))
watch(selezionati, v => { r.equipment = v.join(', ') })

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaAllenamento({
      training_place: r.training_place,
      equipment: chiediAttrezzatura.value ? r.equipment : undefined,
    }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Dove ti allenerai principalmente?"
    descrizione="Il programma verrà costruito con quello che hai davvero a disposizione."
    icona="i-lucide-map-pin"
    :avanti-abilitato="!!r.training_place"
    @avanti="avanti"
  >
    <div class="space-y-6">
      <div class="space-y-3">
        <OnboardingOption
          v-for="o in luoghi"
          :key="o.valore"
          :label="o.label"
          :descrizione="o.descrizione"
          :icona="o.icona"
          :selezionata="r.training_place === o.valore"
          @seleziona="r.training_place = o.valore"
        />
      </div>

      <div v-if="chiediAttrezzatura" class="space-y-3">
        <USeparator label="Di quale attrezzatura disponi?" />
        <p class="text-sm text-muted">
          Puoi selezionarne più di una. Se non hai nulla, lascia tutto vuoto.
        </p>
        <!-- Un solo UCheckboxGroup: UCheckbox gestisce un vero/falso e con un
             elenco nel v-model si rompe. Griglia sul fieldset interno. -->
        <UCheckboxGroup
          v-model="selezionati"
          :items="ATTREZZI"
          :ui="{ fieldset: 'grid grid-cols-1 gap-2 sm:grid-cols-2' }"
        />
      </div>
    </div>
  </OnboardingCard>
</template>
