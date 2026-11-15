<script setup lang="ts">
definePageMeta({ layout: 'app', titolo: 'Cliente' })

/** Il diario di un cliente, visto dal trainer: in sola lettura. */
const route = useRoute()
const id = computed(() => String(route.params.id))
</script>

<template>
  <ClienteTestata :id="id" v-slot="{ cliente }">
    <ElencoDiario :client-id="cliente.id" />
  </ClienteTestata>
</template>
