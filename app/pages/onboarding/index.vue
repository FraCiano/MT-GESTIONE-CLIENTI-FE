<script setup lang="ts">
// L'indirizzo /onboarding senza altro non e' una schermata: manda al primo passo.
definePageMeta({ layout: 'onboarding' })
await navigateTo('/onboarding/consensi', { replace: true })
</script>

<template>
  <div />
</template>
