<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

const opzioni = [
  { valore: 'PRINCIPIANTE', label: 'Principiante', descrizione: 'Meno di 6 mesi di allenamento costante, o mai allenato.', icona: 'i-lucide-sprout' },
  { valore: 'INTERMEDIO', label: 'Intermedio', descrizione: 'Da 6 mesi a 2 anni di allenamento costante.', icona: 'i-lucide-trending-up' },
  { valore: 'AVANZATO', label: 'Avanzato', descrizione: 'Oltre 2 anni di allenamento costante, con tecnica consolidata.', icona: 'i-lucide-award' },
]

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaAllenamento({ experience_level: r.experience_level }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Qual è il tuo livello con l'allenamento contro resistenza?"
    descrizione="Serve a calibrare carichi e complessità degli esercizi."
    icona="i-lucide-bar-chart-3"
    :avanti-abilitato="!!r.experience_level"
    @avanti="avanti"
  >
    <div class="space-y-3">
      <OnboardingOption
        v-for="o in opzioni"
        :key="o.valore"
        :label="o.label"
        :descrizione="o.descrizione"
        :icona="o.icona"
        :selezionata="r.experience_level === o.valore"
        @seleziona="r.experience_level = o.valore"
      />
    </div>
  </OnboardingCard>
</template>
