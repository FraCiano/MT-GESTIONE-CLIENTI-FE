<script setup lang="ts">
// Segnaposto mostrato mentre i dati arrivano. Riproduce l'ingombro del
// contenuto vero invece di un cerchietto che gira: la pagina non "salta"
// quando i dati compaiono.
withDefaults(defineProps<{ righe?: number }>(), { righe: 3 })
</script>

<template>
  <div class="space-y-3">
    <USkeleton v-for="n in righe" :key="n" class="h-20 w-full" />
  </div>
</template>
