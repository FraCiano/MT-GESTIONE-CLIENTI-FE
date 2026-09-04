<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const opzioni = [
  { valore: 'MASSA', label: 'Aumento massa muscolare', icona: 'i-lucide-dumbbell' },
  { valore: 'DIMAGRIMENTO', label: 'Perdita di peso e definizione', icona: 'i-lucide-flame' },
  { valore: 'RICOMPOSIZIONE', label: 'Ricomposizione corporea', icona: 'i-lucide-zap' },
  { valore: 'SALUTE', label: 'Salute, postura ed energia', icona: 'i-lucide-heart-pulse' },
  { valore: 'PERFORMANCE', label: 'Preparazione atletica e performance', icona: 'i-lucide-trophy' },
]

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
