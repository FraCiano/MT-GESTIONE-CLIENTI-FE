<script setup lang="ts">
definePageMeta({ layout: 'app', titolo: 'Le mie misurazioni' })

// L'elenco vive in ElencoMisurazioni, condiviso con la pagina del trainer.
const user = useUserStore()
onMounted(() => user.caricaObiettivo())
</script>

<template>
  <ElencoMisurazioni :obiettivo="user.obiettivo" />
</template>
