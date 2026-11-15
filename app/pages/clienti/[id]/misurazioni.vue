<script setup lang="ts">
definePageMeta({ layout: 'app', titolo: 'Cliente' })

/** Le misurazioni di un cliente, viste dal trainer, colorate secondo il suo obiettivo. */
const route = useRoute()
const id = computed(() => String(route.params.id))
</script>

<template>
  <ClienteTestata :id="id" v-slot="{ cliente }">
    <ElencoMisurazioni :client-id="cliente.id" :obiettivo="cliente.lifestyle_goal" />
  </ClienteTestata>
</template>
