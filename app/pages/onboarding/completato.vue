<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const user = useUserStore()
</script>

<template>
  <UPageCard>
    <div class="space-y-6 py-4 text-center">
      <UIcon name="i-lucide-circle-check-big" class="size-12 text-primary" />

      <div class="space-y-2">
        <h1 class="text-2xl font-semibold text-highlighted">
          Profilo completato
        </h1>
        <p class="text-muted">
          {{ user.profile ? `Grazie ${user.profile.fullName},` : 'Grazie,' }}
          il tuo personal trainer ha tutto quello che gli serve per costruire il
          tuo programma. Puoi modificare queste risposte quando vuoi dal tuo profilo.
        </p>
      </div>

      <UButton to="/" size="lg" icon="i-lucide-layout-dashboard" block>
        Vai alla dashboard
      </UButton>
    </div>
  </UPageCard>
</template>
