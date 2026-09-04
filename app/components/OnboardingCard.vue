<script setup lang="ts">
// Cornice di una singola schermata: titolo, sottotitolo, contenuto e i due
// pulsanti di navigazione. Tenerla in un componente evita di ripetere la
// stessa struttura in nove pagine.
defineProps<{
  titolo: string
  descrizione?: string
  icona?: string
  /** Disabilita "Avanti" finché la schermata non è compilata. */
  avantiAbilitato?: boolean
  /** Nasconde il pulsante "Salta" dove la risposta è obbligatoria. */
  saltabile?: boolean
}>()

const emit = defineEmits<{ avanti: [] }>()

const onboarding = useOnboardingStore()
</script>

<template>
  <UPageCard>
    <div class="space-y-6">
      <div class="space-y-2">
        <UIcon v-if="icona" :name="icona" class="size-8 text-primary" />
        <h1 class="text-xl font-semibold text-highlighted sm:text-2xl">
          {{ titolo }}
        </h1>
        <p v-if="descrizione" class="text-sm text-muted">
          {{ descrizione }}
        </p>
      </div>

      <slot />

      <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <UButton
          v-if="onboarding.passoPrecedente"
          :to="onboarding.passoPrecedente"
          variant="ghost"
          color="neutral"
          icon="i-lucide-arrow-left"
        >
          Indietro
        </UButton>
        <span v-else class="hidden sm:block" />

        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <UButton
            v-if="saltabile !== false"
            variant="ghost"
            color="neutral"
            :disabled="onboarding.salvataggio"
            @click="onboarding.salta()"
          >
            Salta
          </UButton>
          <UButton
            size="lg"
            trailing-icon="i-lucide-arrow-right"
            :loading="onboarding.salvataggio"
            :disabled="avantiAbilitato === false"
            @click="emit('avanti')"
          >
            Avanti
          </UButton>
        </div>
      </div>
    </div>
  </UPageCard>
</template>
