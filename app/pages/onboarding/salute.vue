<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const zone = ['Schiena e lombare', 'Ginocchia', 'Spalle', 'Cervicale', 'Anche', 'Caviglie']

// Come per l'attrezzatura, la selezione multipla viene salvata come elenco
// separato da virgole: il backend memorizza il campo come testo unico.
const zoneSelezionate = ref<string[]>([])
watch(zoneSelezionate, v => { r.injury_areas = v.join(', ') })

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ pathologies: r.pathologies }),
    () => onboarding.salvaAllenamento({
      has_injuries: r.has_injuries,
      injury_areas: r.has_injuries ? r.injury_areas : undefined,
      injury_notes: r.has_injuries ? r.injury_notes : undefined,
    }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Infortuni e condizioni fisiche"
    descrizione="Serve a evitarti esercizi che potrebbero farti male. Se non sai cosa scrivere, salta pure."
    icona="i-lucide-stethoscope"
    @avanti="avanti"
  >
    <div class="space-y-6">
      <div class="rounded-lg border border-default bg-default p-4">
        <USwitch
          v-model="r.has_injuries"
          label="Ho infortuni passati o dolori cronici"
          description="Attiva per indicare le zone interessate."
        />
      </div>

      <div v-if="r.has_injuries" class="space-y-4">
        <div class="space-y-3">
          <p class="text-sm font-medium text-highlighted">Quali zone?</p>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <UCheckbox
              v-for="z in zone"
              :key="z"
              v-model="zoneSelezionate"
              :value="z"
              :label="z"
            />
          </div>
        </div>

        <UFormField label="Vuoi aggiungere qualche dettaglio?">
          <UTextarea
            v-model="r.injury_notes"
            :rows="3"
            placeholder="Es. ernia lombare del 2022, dolore alla spalla destra sopra i 10 kg"
            class="w-full"
          />
        </UFormField>
      </div>

      <USeparator />

      <UFormField
        label="Hai condizioni mediche o patologie rilevanti?"
        help="Facoltativo. Il tuo personal trainer ne terrà conto nel programma."
      >
        <UTextarea
          v-model="r.pathologies"
          :rows="3"
          placeholder="Es. ipertensione, diabete, asma da sforzo"
          class="w-full"
        />
      </UFormField>
    </div>
  </OnboardingCard>
</template>
