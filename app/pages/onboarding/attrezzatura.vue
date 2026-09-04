<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const luoghi = [
  { valore: 'PALESTRA', label: 'Palestra commerciale', descrizione: 'Hai accesso a macchinari e pesi liberi.', icona: 'i-lucide-building-2' },
  { valore: 'HOME_GYM', label: 'Home gym', descrizione: 'Ti alleni a casa con attrezzatura tua.', icona: 'i-lucide-house' },
  { valore: 'CORPO_LIBERO', label: 'A corpo libero o al parco', descrizione: 'Poca o nessuna attrezzatura.', icona: 'i-lucide-trees' },
]

const attrezzi = ['Manubri', 'Bilanciere e ghisa', 'Panchetta', 'Elastici o kettlebell', 'Sbarra per trazioni']

// La domanda sull'attrezzatura ha senso solo se non ci si allena in palestra:
// lì c'è tutto, chiederlo sarebbe una domanda inutile.
const chiediAttrezzatura = computed(() =>
  r.training_place === 'HOME_GYM' || r.training_place === 'CORPO_LIBERO')

// La selezione multipla viene conservata come elenco separato da virgole:
// il backend memorizza il campo come testo unico.
const selezionati = ref<string[]>([])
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
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <UCheckbox
            v-for="a in attrezzi"
            :key="a"
            v-model="selezionati"
            :value="a"
            :label="a"
          />
        </div>
      </div>
    </div>
  </OnboardingCard>
</template>
