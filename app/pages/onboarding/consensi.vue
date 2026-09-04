<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const r = onboarding.risposte

// Il primo consenso è necessario: senza, non possiamo raccogliere misure,
// infortuni e patologie, e quindi non possiamo costruire il programma.
// Il secondo è facoltativo e va poter essere rifiutato senza conseguenze:
// un consenso obbligato non sarebbe libero, e quindi non sarebbe valido.
const puoProseguire = computed(() => r.gdpr_biometric_consent === true)

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({
      gdpr_biometric_consent: r.gdpr_biometric_consent,
      gdpr_marketing_consent: r.gdpr_marketing_consent,
    }),
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Prima di iniziare"
    descrizione="Nelle prossime schermate ti chiederemo alcuni dati sul tuo corpo e sulla tua salute. Serve il tuo consenso per trattarli."
    icona="i-lucide-shield-check"
    :avanti-abilitato="puoProseguire"
    :saltabile="false"
    @avanti="avanti"
  >
    <div class="space-y-4">
      <div class="rounded-lg border border-default bg-default p-4">
        <UCheckbox v-model="r.gdpr_biometric_consent">
          <template #label>
            <span class="font-medium text-highlighted">
              Trattamento dei dati per il tuo percorso
              <span class="text-primary">(necessario)</span>
            </span>
          </template>
          <template #description>
            Peso, misure, infortuni e patologie servono al tuo personal trainer
            per costruire un programma adatto a te e seguirne i progressi. Solo
            lui e gli amministratori dell'applicazione possono vederli. Senza
            questo consenso non possiamo creare il tuo programma.
          </template>
        </UCheckbox>
      </div>

      <div class="rounded-lg border border-default bg-default p-4">
        <UCheckbox v-model="r.gdpr_marketing_consent">
          <template #label>
            <span class="font-medium text-highlighted">
              Uso dei tuoi risultati per promuovere il servizio
              <span class="text-muted">(facoltativo)</span>
            </span>
          </template>
          <template #description>
            Autorizzo l'uso dei miei progressi a fini promozionali del servizio.
            Puoi rifiutare: il tuo percorso non cambia in alcun modo. Puoi
            cambiare idea quando vuoi dal tuo profilo.
          </template>
        </UCheckbox>
      </div>

      <p v-if="!puoProseguire" class="text-sm text-muted">
        Il primo consenso è necessario per proseguire.
      </p>
    </div>
  </OnboardingCard>
</template>
