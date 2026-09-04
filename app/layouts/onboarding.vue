<script setup lang="ts">
// Cornice comune a tutte le schermate dell'onboarding: intestazione con il
// numero del passo e barra di avanzamento fissata in fondo alla pagina.
const onboarding = useOnboardingStore()
</script>

<template>
  <div class="min-h-screen flex flex-col bg-elevated/40">
    <header class="px-4 pt-6 pb-2 sm:pt-8">
      <div class="mx-auto w-full max-w-xl flex items-center justify-between">
        <span class="text-sm font-medium text-muted">
          Passo {{ onboarding.numeroPasso }} di {{ onboarding.totalePassi }}
        </span>
        <UButton to="/" variant="ghost" color="neutral" size="sm">
          Completa dopo
        </UButton>
      </div>
    </header>

    <!-- pb-28 lascia spazio alla barra fissata in fondo, che altrimenti
         coprirebbe il contenuto sugli schermi bassi. -->
    <main class="flex-1 px-4 pb-28">
      <div class="mx-auto w-full max-w-xl">
        <UAlert
          v-if="onboarding.backendNonPronto"
          class="mb-4"
          color="warning"
          variant="subtle"
          icon="i-lucide-cloud-off"
          title="Salvataggio non ancora disponibile"
          description="Il backend non espone ancora gli endpoint del profilo. Le risposte restano in memoria e il percorso prosegue normalmente."
        />

        <slot />
      </div>
    </main>

    <!-- Barra di avanzamento: sempre visibile, si aggiorna a ogni passo. -->
    <footer class="fixed inset-x-0 bottom-0 border-t border-default bg-default/95 backdrop-blur">
      <div class="mx-auto w-full max-w-xl px-4 py-4">
        <div class="mb-2 flex items-center justify-between text-xs">
          <span class="text-muted">Completamento del profilo</span>
          <span class="font-semibold text-primary">{{ onboarding.percentuale }}%</span>
        </div>
        <UProgress v-model="onboarding.percentuale" :max="100" size="md" />
      </div>
    </footer>
  </div>
</template>
