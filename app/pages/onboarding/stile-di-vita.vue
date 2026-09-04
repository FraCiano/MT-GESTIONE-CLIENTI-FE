<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const livelli = [
  { valore: 'SEDENTARIO', label: 'Sedentario', descrizione: 'Lavoro da scrivania, pochi passi al giorno.', icona: 'i-lucide-armchair' },
  { valore: 'MODERATAMENTE_ATTIVO', label: 'Moderatamente attivo', descrizione: 'In piedi per buona parte della giornata.', icona: 'i-lucide-footprints' },
  { valore: 'MOLTO_ATTIVO', label: 'Molto attivo', descrizione: 'Lavoro fisico pesante o in continuo movimento.', icona: 'i-lucide-bike' },
]

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ activity_level: r.activity_level }),
    () => onboarding.salvaAllenamento({ occupation: r.occupation }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Com'è la tua giornata tipo?"
    descrizione="Quanto ti muovi fuori dall'allenamento incide sul programma quanto l'allenamento stesso."
    icona="i-lucide-sun"
    :avanti-abilitato="!!r.activity_level"
    @avanti="avanti"
  >
    <div class="space-y-6">
      <div class="space-y-3">
        <OnboardingOption
          v-for="l in livelli"
          :key="l.valore"
          :label="l.label"
          :descrizione="l.descrizione"
          :icona="l.icona"
          :selezionata="r.activity_level === l.valore"
          @seleziona="r.activity_level = l.valore"
        />
      </div>

      <UFormField label="Che lavoro fai?" help="Facoltativo.">
        <UInput v-model="r.occupation" placeholder="Es. impiegato, muratore, insegnante" class="w-full" />
      </UFormField>
    </div>
  </OnboardingCard>
</template>
