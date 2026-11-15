<script setup lang="ts">
import type { ClienteDettaglio } from '~/types/cliente'
import { eta, nomeCompleto, statiCliente } from '~/types/cliente'

/**
 * La testata comune alle sottopagine di /clienti/[id]: carica il cliente,
 * gestisce caricamento, "non trovato" ed errore, mostra nome, stato e le schede
 * di navigazione, e poi passa il cliente alla sottopagina:
 *
 *   <ClienteTestata :id="id" v-slot="{ cliente }"> ... </ClienteTestata>
 *
 * Così ogni sottopagina si occupa solo del suo contenuto.
 */
const props = defineProps<{ id: string }>()
const route = useRoute()
const { cliente, caricamento, errore, nonTrovato, carica } = useCliente(toRef(props, 'id'))
onMounted(() => carica())

const schede = computed(() => {
  const base = `/clienti/${props.id}`
  return [
    { label: 'Profilo', icon: 'i-lucide-user', to: base },
    { label: 'Misurazioni', icon: 'i-lucide-ruler', to: `${base}/misurazioni` },
    { label: 'Diario', icon: 'i-lucide-notebook-pen', to: `${base}/diario` },
    { label: 'Scheda', icon: 'i-lucide-clipboard-list', to: `${base}/scheda` },
    { label: 'Alimentazione', icon: 'i-lucide-apple', to: `${base}/alimentazione` },
    { label: 'Appuntamenti', icon: 'i-lucide-calendar-days', to: `${base}/appuntamenti` },
  ].filter(s => DISPONIBILI.includes(s.label))
    .map(s => ({ ...s, active: s.to === base ? route.path === base : route.path.startsWith(s.to) }))
})
/** Le sottopagine già realizzate: le altre si aggiungono qui quando nascono. */
// Tutte le sottopagine sono realizzate: il filtro resta per aggiungerne altre in futuro.
const DISPONIBILI = ['Profilo', 'Misurazioni', 'Diario', 'Scheda', 'Alimentazione', 'Appuntamenti']

defineSlots<{ default: (p: { cliente: ClienteDettaglio }) => unknown }>()
</script>

<template>
  <div class="space-y-4">
    <UButton to="/clienti" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">
      Clienti
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="3" />

    <StatoVuoto
      v-else-if="nonTrovato"
      icona="i-lucide-user-x"
      titolo="Cliente non trovato"
      descrizione="Il cliente non esiste, oppure non è tra quelli che segui."
    >
      <UButton to="/clienti" icon="i-lucide-arrow-left">Torna ai clienti</UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica()" />

    <template v-else-if="cliente">
      <div class="flex items-center gap-3">
        <UAvatar :alt="nomeCompleto(cliente)" size="lg" />
        <div class="min-w-0">
          <h2 class="truncate text-xl font-semibold text-highlighted">{{ nomeCompleto(cliente) }}</h2>
          <div class="mt-1 flex flex-wrap items-center gap-1.5">
            <UBadge v-for="s in statiCliente(cliente)" :key="s.label" :color="s.color" variant="subtle" size="sm">{{ s.label }}</UBadge>
            <span v-if="eta(cliente.birth_date, new Date()) !== null" class="text-sm text-muted">{{ eta(cliente.birth_date, new Date()) }} anni</span>
            <span v-if="cliente.city" class="text-sm text-muted">· {{ cliente.city }}</span>
          </div>
        </div>
      </div>

      <UNavigationMenu
        v-if="schede.length > 1"
        :items="schede"
        class="-mx-1 overflow-x-auto border-b border-default"
        :ui="{ list: 'min-w-max', linkLabel: 'overflow-visible whitespace-nowrap' }"
        aria-label="Sezioni del cliente"
      />

      <slot :cliente="cliente" />
    </template>
  </div>
</template>
