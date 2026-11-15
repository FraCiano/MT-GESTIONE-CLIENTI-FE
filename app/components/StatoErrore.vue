<script setup lang="ts">
// Mostrato quando la richiesta fallisce. Il messaggio arriva gia' tradotto
// dal composable useApi, quindi qui non si interpreta nulla.
defineProps<{ messaggio: string }>()
const emit = defineEmits<{ riprova: [] }>()
</script>

<template>
  <UAlert
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    title="Non è stato possibile caricare i dati"
    :description="messaggio"
  >
    <template #actions>
      <UButton color="error" variant="outline" size="sm" @click="emit('riprova')">
        Riprova
      </UButton>
    </template>
  </UAlert>
</template>
