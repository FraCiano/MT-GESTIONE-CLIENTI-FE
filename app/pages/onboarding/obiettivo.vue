<script setup lang="ts">
import { OBIETTIVI } from '~/types/profilo'
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const opzioni = OBIETTIVI

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ lifestyle_goal: r.lifestyle_goal }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Qual è il tuo obiettivo principale?"
    descrizione="Scegline uno: sarà il criterio con cui il tuo programma verrà costruito."
    icona="i-lucide-target"
    :avanti-abilitato="!!r.lifestyle_goal"
    @avanti="avanti"
  >
    <div class="space-y-3">
      <OnboardingOption
        v-for="o in opzioni"
        :key="o.valore"
        :label="o.label"
        :icona="o.icona"
        :selezionata="r.lifestyle_goal === o.valore"
        @seleziona="r.lifestyle_goal = o.valore"
      />
    </div>
  </OnboardingCard>
</template>
