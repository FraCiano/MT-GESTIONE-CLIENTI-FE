<script setup lang="ts">
// Segnaposto per le sezioni previste ma non ancora realizzate. Serve a non
// far finire su una pagina inesistente chi clicca una voce del menu, e a
// tenere visibile il percorso che resta da fare.
defineProps<{
  titolo: string
  descrizione: string
  icona: string
}>()
</script>

<template>
  <StatoVuoto :titolo="titolo" :descrizione="descrizione" :icona="icona">
    <UBadge color="neutral" variant="subtle" size="sm">In arrivo</UBadge>
  </StatoVuoto>
</template>
