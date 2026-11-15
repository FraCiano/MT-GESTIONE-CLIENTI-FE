<script setup lang="ts">
import { dividi, etichettaTipo, iconaTipo, ora } from '~/types/appuntamento'
import { raggruppaPerGiorno } from '~/types/agenda'

definePageMeta({ layout: 'app', titolo: 'Agenda' })

/**
 * L'agenda di amministratore e collaboratore: gli appuntamenti raggruppati
 * per giorno ("Oggi", "Domani", …), in programma o passati (ultimi 30
 * giorni), con un filtro per cliente. Il collaboratore vede solo i clienti
 * che segue.
 */
const route = useRoute()
const router = useRouter()
const { appuntamenti, clienti, nomi, caricamento, errore, carica } = useAgenda()
onMounted(carica)

const adesso = ref(new Date())
const vista = ref<'programma' | 'passati'>(route.query.vista === 'passati' ? 'passati' : 'programma')
const TUTTI = '__tutti__'
const filtro = ref<string>(typeof route.query.cliente === 'string' ? route.query.cliente : TUTTI)
watch([vista, filtro], ([v, f]) => router.replace({ query: { ...(v === 'passati' && { vista: v }), ...(f !== TUTTI && { cliente: f }) } }))

const opzioniClienti = computed(() => [{ label: 'Tutti i clienti', value: TUTTI }, ...clienti.value.map(c => ({ label: c.nome, value: c.id }))])

const giorni = computed(() => {
  const scelti = appuntamenti.value.filter(a => filtro.value === TUTTI || a.client_id === filtro.value)
  const { inProgramma, passati } = dividi(scelti, adesso.value)
  if (vista.value === 'programma') return raggruppaPerGiorno(inProgramma, adesso.value)
  const limite = adesso.value.getTime() - 30 * 86_400_000
  return raggruppaPerGiorno(passati.filter(a => new Date(a.scheduled_at).getTime() >= limite), adesso.value, 'decrescente')
})
const totale = computed(() => giorni.value.reduce((n, g) => n + g.appuntamenti.length, 0))
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="flex gap-2" role="tablist" aria-label="Periodo">
        <UButton role="tab" :aria-selected="vista === 'programma'" :variant="vista === 'programma' ? 'solid' : 'outline'" @click="vista = 'programma'">In programma</UButton>
        <UButton role="tab" :aria-selected="vista === 'passati'" :variant="vista === 'passati' ? 'solid' : 'outline'" @click="vista = 'passati'">Ultimi 30 giorni</UButton>
      </div>
      <USelect v-model="filtro" :items="opzioniClienti" class="w-full sm:ml-auto sm:w-56" aria-label="Filtra per cliente" />
      <UButton :to="filtro !== TUTTI ? `/agenda/nuovo?cliente=${filtro}` : '/agenda/nuovo'" icon="i-lucide-plus" class="shrink-0">Nuovo appuntamento</UButton>
    </div>

    <StatoCaricamento v-if="caricamento" :righe="4" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <StatoVuoto
      v-else-if="totale === 0"
      icona="i-lucide-calendar-days"
      :titolo="vista === 'programma' ? 'Nessun appuntamento in programma' : 'Nessun appuntamento negli ultimi 30 giorni'"
      :descrizione="filtro !== TUTTI ? 'Per questo cliente.' : 'Fissane uno con «Nuovo appuntamento».'"
    />

    <template v-else>
      <p class="text-sm text-muted" aria-live="polite">{{ totale }} {{ totale === 1 ? 'appuntamento' : 'appuntamenti' }}</p>
      <section v-for="g in giorni" :key="g.giorno" class="space-y-2" :aria-label="g.etichetta">
        <h2 class="text-sm font-semibold" :class="g.etichetta === 'Oggi' ? 'text-primary' : 'text-muted'">{{ g.etichetta }}</h2>
        <UPageCard v-for="a in g.appuntamenti" :key="a.id" :to="`/agenda/${a.id}`" class="transition-colors hover:border-primary/50">
          <div class="flex items-center gap-3">
            <span class="w-12 shrink-0 text-lg font-semibold text-highlighted">{{ ora(a.scheduled_at) }}</span>
            <UIcon :name="iconaTipo(a.appointment_type)" class="size-5 shrink-0 text-muted" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-highlighted">{{ nomi.get(a.client_id) ?? 'Cliente' }}</p>
              <p class="truncate text-sm text-muted">{{ etichettaTipo(a) }}<template v-if="a.notes"> · {{ a.notes }}</template></p>
            </div>
          </div>
        </UPageCard>
      </section>
    </template>
  </div>
</template>
