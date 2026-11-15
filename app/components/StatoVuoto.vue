<script setup lang="ts">
// Mostrato quando la richiesta e' andata a buon fine ma non c'e' nulla da
// mostrare. Una pagina bianca lascia l'utente a chiedersi se sia un errore.
defineProps<{
  titolo: string
  descrizione?: string
  icona?: string
}>()
</script>

<template>
  <div class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-default px-6 py-12 text-center">
    <UIcon :name="icona ?? 'i-lucide-inbox'" class="size-10 text-dimmed" />
    <div class="space-y-1">
      <p class="font-medium text-highlighted">{{ titolo }}</p>
      <p v-if="descrizione" class="text-sm text-muted">{{ descrizione }}</p>
    </div>
    <slot />
  </div>
</template>
