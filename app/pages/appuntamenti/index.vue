<script setup lang="ts">
import type { Appuntamento } from '~/types/appuntamento'
import { dataEstesa, distanzaBreve, dividi, etichettaTipo, iconaTipo, ora, quandoRelativo } from '~/types/appuntamento'

definePageMeta({ layout: 'app', titolo: 'I miei appuntamenti' })

/**
 * Gli appuntamenti del cliente, in sola lettura: crearli, spostarli e
 * disdirli spetta al trainer. In cima quelli in programma, con il prossimo in
 * evidenza; sotto i passati, i più recenti per primi.
 */
const { api } = useApi()

const appuntamenti = ref<Appuntamento[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)
// L'ora di riferimento si fissa al caricamento: così "In corso" e "Domani"
// restano coerenti fra loro mentre la pagina è aperta.
const adesso = ref(new Date())

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    appuntamenti.value = await api<Appuntamento[]>('/api/appuntamenti')
    adesso.value = new Date()
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const divisi = computed(() => dividi(appuntamenti.value, adesso.value))
const prossimo = computed(() => divisi.value.inProgramma[0] ?? null)
const altriInProgramma = computed(() => divisi.value.inProgramma.slice(1))

// I passati possono diventare tanti: se ne mostrano pochi, gli altri a richiesta.
const PASSATI_VISIBILI = 5
const tuttiIPassati = ref(false)
const passatiMostrati = computed(() =>
  tuttiIPassati.value ? divisi.value.passati : divisi.value.passati.slice(0, PASSATI_VISIBILI))
</script>

<template>
  <div class="space-y-6">
    <StatoCaricamento v-if="caricamento" :righe="3" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <StatoVuoto
      v-else-if="appuntamenti.length === 0"
      icona="i-lucide-calendar-days"
      titolo="Nessun appuntamento"
      descrizione="Quando il tuo trainer fisserà un appuntamento con te, lo troverai qui."
    />

    <template v-else>
      <section class="space-y-3" aria-labelledby="titolo-in-programma">
        <h2 id="titolo-in-programma" class="text-sm font-medium text-muted">In programma</h2>

        <p v-if="!prossimo" class="text-sm text-muted">Nessun appuntamento in programma.</p>

        <UPageCard
          v-else
          :to="`/appuntamenti/${prossimo.id}`"
          class="border-primary/40 transition-colors hover:border-primary"
        >
          <div class="flex items-start gap-3">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <UIcon :name="iconaTipo(prossimo.appointment_type)" class="size-5 text-primary" />
            </span>
            <div class="min-w-0 flex-1 space-y-1">
              <UBadge variant="subtle" size="sm">Prossimo</UBadge>
              <p class="text-lg font-semibold text-highlighted">{{ quandoRelativo(prossimo, adesso) }}</p>
              <p class="font-medium">{{ etichettaTipo(prossimo) }}</p>
              <p class="text-sm text-muted">{{ dataEstesa(prossimo.scheduled_at) }}, ore {{ ora(prossimo.scheduled_at) }}</p>
              <p v-if="prossimo.notes" class="line-clamp-2 text-sm text-muted italic">{{ prossimo.notes }}</p>
            </div>
          </div>
        </UPageCard>

        <UPageCard
          v-for="a in altriInProgramma"
          :key="a.id"
          :to="`/appuntamenti/${a.id}`"
          class="transition-colors hover:border-primary/50"
        >
          <div class="flex items-center gap-3">
            <UIcon :name="iconaTipo(a.appointment_type)" class="size-5 shrink-0 text-muted" />
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">{{ etichettaTipo(a) }}</p>
              <p class="text-sm text-muted">{{ dataEstesa(a.scheduled_at) }}, ore {{ ora(a.scheduled_at) }}</p>
            </div>
            <span v-if="distanzaBreve(a, adesso)" class="shrink-0 text-sm text-muted">{{ distanzaBreve(a, adesso) }}</span>
          </div>
        </UPageCard>
      </section>

      <section v-if="divisi.passati.length" class="space-y-3" aria-labelledby="titolo-passati">
        <h2 id="titolo-passati" class="text-sm font-medium text-muted">Passati</h2>
        <UPageCard
          v-for="a in passatiMostrati"
          :key="a.id"
          :to="`/appuntamenti/${a.id}`"
          class="opacity-80 transition-colors hover:border-primary/50 hover:opacity-100"
        >
          <div class="flex items-center gap-3">
            <UIcon :name="iconaTipo(a.appointment_type)" class="size-5 shrink-0 text-dimmed" />
            <div class="min-w-0 flex-1">
              <p class="font-medium">{{ etichettaTipo(a) }}</p>
              <p class="text-sm text-muted">{{ dataEstesa(a.scheduled_at) }}, ore {{ ora(a.scheduled_at) }}</p>
            </div>
          </div>
        </UPageCard>
        <UButton
          v-if="divisi.passati.length > PASSATI_VISIBILI && !tuttiIPassati"
          variant="ghost"
          color="neutral"
          icon="i-lucide-chevron-down"
          @click="tuttiIPassati = true"
        >
          Mostra tutti i {{ divisi.passati.length }} passati
        </UButton>
      </section>
    </template>
  </div>
</template>
