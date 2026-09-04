<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const giorni = ['1', '2', '3', '4', '5', '6', '7']

const durate = [
  { valore: 'MIN_30_45', label: '30-45 minuti' },
  { valore: 'MIN_60', label: '60 minuti' },
  { valore: 'MIN_75_90', label: '75-90 minuti' },
]

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ training_frequency: r.training_frequency }),
    () => onboarding.salvaAllenamento({ session_duration: r.session_duration }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Quanto tempo hai per allenarti?"
    descrizione="Meglio un programma sostenibile che uno perfetto ma impossibile da seguire."
    icona="i-lucide-calendar-clock"
    :avanti-abilitato="!!r.training_frequency && !!r.session_duration"
    @avanti="avanti"
  >
    <div class="space-y-6">
      <div class="space-y-3">
        <p class="text-sm font-medium text-highlighted">
          Quanti giorni a settimana puoi allenarti?
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="g in giorni"
            :key="g"
            :variant="r.training_frequency === g ? 'solid' : 'outline'"
            :color="r.training_frequency === g ? 'primary' : 'neutral'"
            class="w-12 justify-center"
            @click="r.training_frequency = g"
          >
            {{ g }}
          </UButton>
        </div>
      </div>

      <div class="space-y-3">
        <p class="text-sm font-medium text-highlighted">
          Quanto tempo puoi dedicare a ogni sessione?
        </p>
        <div class="space-y-3">
          <OnboardingOption
            v-for="d in durate"
            :key="d.valore"
            :label="d.label"
            icona="i-lucide-timer"
            :selezionata="r.session_duration === d.valore"
            @seleziona="r.session_duration = d.valore"
          />
        </div>
      </div>
    </div>
  </OnboardingCard>
</template>
