<script setup lang="ts">
import type { Appuntamento } from '~/types/appuntamento'
import { dataEstesa, dividi, etichettaTipo, iconaTipo, ora, quandoRelativo } from '~/types/appuntamento'

definePageMeta({ layout: 'app', titolo: 'Cliente' })

/** Gli appuntamenti di un cliente, visti dal trainer, con il pulsante per fissarne uno. */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const { cliente: confermato } = useCliente(id)

const appuntamenti = ref<Appuntamento[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)
const adesso = ref(new Date())

async function carica() {
  caricamento.value = true
  errore.value = null
  try { appuntamenti.value = await api<Appuntamento[]>(`/api/appuntamenti?clientId=${encodeURIComponent(id.value)}`); adesso.value = new Date() }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })
const divisi = computed(() => dividi(appuntamenti.value, adesso.value))
</script>

<template>
  <ClienteTestata :id="id">
    <div class="flex justify-end">
      <UButton :to="`/agenda/nuovo?cliente=${id}`" icon="i-lucide-plus">Nuovo appuntamento</UButton>
    </div>
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <StatoVuoto v-else-if="appuntamenti.length === 0" icona="i-lucide-calendar-days" titolo="Nessun appuntamento" descrizione="Questo cliente non ha appuntamenti." />
    <template v-else>
      <section v-for="[titolo, elenco] in ([['In programma', divisi.inProgramma], ['Passati', divisi.passati]] as const)" :key="titolo" class="space-y-2">
        <template v-if="elenco.length">
          <h3 class="text-sm font-medium text-muted">{{ titolo }}</h3>
          <UPageCard v-for="a in elenco" :key="a.id" :to="`/agenda/${a.id}`" class="transition-colors hover:border-primary/50">
            <div class="flex items-center gap-3">
              <UIcon :name="iconaTipo(a.appointment_type)" class="size-5 shrink-0 text-muted" />
              <div class="min-w-0 flex-1">
                <p class="font-medium text-highlighted">{{ etichettaTipo(a) }}</p>
                <p class="text-sm text-muted">{{ dataEstesa(a.scheduled_at) }}, ore {{ ora(a.scheduled_at) }}</p>
              </div>
              <span v-if="titolo === 'In programma'" class="hidden shrink-0 text-sm text-muted sm:block">{{ quandoRelativo(a, adesso) }}</span>
            </div>
          </UPageCard>
        </template>
      </section>
    </template>
  </ClienteTestata>
</template>
