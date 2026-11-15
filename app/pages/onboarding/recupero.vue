<script setup lang="ts">
import { ETICHETTE_STRESS, ORE_SONNO } from '~/types/profilo'
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const sonno = ORE_SONNO

const etichetteStress = ETICHETTE_STRESS

// Il valore parte da 3 perché uno slider senza valore iniziale non ha
// posizione: partire dalla media è la scelta meno tendenziosa.
if (r.stress_level === undefined) r.stress_level = 3

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaAllenamento({
      sleep_hours: r.sleep_hours,
      stress_level: r.stress_level,
    }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Recupero e stress"
    descrizione="Ultimo passo. Il recupero è la parte dell'allenamento che si vede di meno e conta di più."
    icona="i-lucide-moon"
    :avanti-abilitato="!!r.sleep_hours"
    @avanti="avanti"
  >
    <div class="space-y-6">
      <div class="space-y-3">
        <p class="text-sm font-medium text-highlighted">
          Quante ore dormi mediamente a notte?
        </p>
        <div class="space-y-3">
          <OnboardingOption
            v-for="s in sonno"
            :key="s.valore"
            :label="s.label"
            icona="i-lucide-bed"
            :selezionata="r.sleep_hours === s.valore"
            @seleziona="r.sleep_hours = s.valore"
          />
        </div>
      </div>

      <div class="space-y-3">
        <div class="flex items-baseline justify-between">
          <p class="text-sm font-medium text-highlighted">
            Come valuti il tuo livello di stress quotidiano?
          </p>
          <span class="text-sm font-semibold text-primary">{{ r.stress_level }}/5</span>
        </div>
        <USlider v-model="r.stress_level" :min="1" :max="5" :step="1" />
        <p class="text-sm text-muted">{{ etichetteStress[r.stress_level!] }}</p>
      </div>
    </div>
  </OnboardingCard>
</template>
