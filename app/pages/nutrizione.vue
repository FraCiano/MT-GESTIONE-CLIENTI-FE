<script setup lang="ts">
import type { PianoCompleto, PianoRiepilogo } from '~/types/nutrizione'
import {
  etichettaPasto, iconaPasto, intero, ordinaPiano, pianiArchiviati, pianoAttivo, prossimoPasto,
  totali, totaliPiano,
} from '~/types/nutrizione'

definePageMeta({ layout: 'app', titolo: 'Alimentazione' })

/**
 * Il piano alimentare del cliente, in sola lettura: lo scrive il trainer.
 * In cima i totali della giornata, poi i pasti nell'ordine della giornata con
 * il prossimo in evidenza in base all'ora. Con ?piano=<id> si consulta un
 * piano archiviato, come per la scheda.
 */
const route = useRoute()
const { api } = useApi()

const elenco = ref<PianoRiepilogo[]>([])
const piano = ref<PianoCompleto | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonDisponibile = ref(false)
const adesso = ref(new Date())

const idRichiesto = computed(() => {
  const v = route.query.piano
  return (Array.isArray(v) ? v[0] : v) || null
})

async function carica() {
  caricamento.value = true
  errore.value = null
  nonDisponibile.value = false
  piano.value = null
  try {
    elenco.value = await api<PianoRiepilogo[]>('/api/nutrition-plans')
    const id = idRichiesto.value ?? pianoAttivo(elenco.value)?.id
    if (id) piano.value = ordinaPiano(await api<PianoCompleto>(`/api/nutrition-plans/${encodeURIComponent(id)}`))
    adesso.value = new Date()
  }
  catch (err) {
    const stato = (err as { statusCode?: number }).statusCode
    if (stato === 404 || stato === 403) nonDisponibile.value = true
    else errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)
watch(idRichiesto, carica)

const inUso = computed(() => piano.value?.status === 'active')
const giornata = computed(() => (piano.value ? totaliPiano(piano.value) : null))
// Il prossimo pasto ha senso solo per il piano che si sta seguendo.
const prossimo = computed(() => (piano.value && inUso.value ? prossimoPasto(piano.value.mt_nutrition_meals, adesso.value) : null))
const precedenti = computed(() => pianiArchiviati(elenco.value).filter(p => p.id !== piano.value?.id))

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const data = (iso: string | null) => (iso ? formatoData.format(new Date(iso)) : '')
</script>

<template>
  <div class="space-y-4">
    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoVuoto
      v-else-if="nonDisponibile"
      icona="i-lucide-lock"
      titolo="Piano non disponibile"
      descrizione="Questo piano non esiste più oppure non è tra i tuoi."
    >
      <UButton to="/nutrizione" icon="i-lucide-arrow-left">Vai al tuo piano</UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else>
      <StatoVuoto
        v-if="!piano"
        icona="i-lucide-apple"
        titolo="Non hai ancora un piano alimentare"
        descrizione="Quando il tuo trainer te ne preparerà uno, lo troverai qui."
      />

      <template v-else>
        <UAlert
          v-if="!inUso"
          color="neutral"
          variant="subtle"
          icon="i-lucide-archive"
          title="Stai guardando un piano archiviato"
          :description="piano.archived_at ? `Archiviato il ${data(piano.archived_at)}.` : undefined"
        >
          <template v-if="pianoAttivo(elenco)" #actions>
            <UButton to="/nutrizione" size="sm" variant="outline" color="neutral">Vai al piano attivo</UButton>
          </template>
        </UAlert>

        <UPageCard>
          <div class="space-y-4">
            <div>
              <h2 class="text-xl font-semibold text-highlighted">{{ piano.name }}</h2>
              <p class="text-xs text-dimmed">Creato il {{ data(piano.created_at) }}</p>
            </div>
            <div v-if="giornata" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p class="text-xs text-muted">Calorie</p>
                <p class="text-2xl font-semibold text-highlighted">{{ intero(giornata.calorie) }} <span class="text-sm font-normal text-muted">kcal</span></p>
              </div>
              <div>
                <p class="text-xs text-muted">Proteine</p>
                <p class="text-2xl font-semibold text-highlighted">{{ intero(giornata.proteine) }} <span class="text-sm font-normal text-muted">g</span></p>
              </div>
              <div>
                <p class="text-xs text-muted">Carboidrati</p>
                <p class="text-2xl font-semibold text-highlighted">{{ intero(giornata.carboidrati) }} <span class="text-sm font-normal text-muted">g</span></p>
              </div>
              <div>
                <p class="text-xs text-muted">Grassi</p>
                <p class="text-2xl font-semibold text-highlighted">{{ intero(giornata.grassi) }} <span class="text-sm font-normal text-muted">g</span></p>
              </div>
            </div>
            <p v-if="giornata && !giornata.completo" class="flex items-start gap-1.5 text-xs text-muted">
              <UIcon name="i-lucide-info" class="mt-0.5 size-3.5 shrink-0" />
              Totali parziali: alcuni alimenti non hanno i valori nutrizionali indicati.
            </p>
          </div>
        </UPageCard>

        <StatoVuoto
          v-if="piano.mt_nutrition_meals.length === 0"
          icona="i-lucide-utensils"
          titolo="Il piano non ha ancora pasti"
          descrizione="Il tuo trainer non ha ancora inserito i pasti in questo piano."
        />

        <UPageCard
          v-for="p in piano.mt_nutrition_meals"
          :key="p.id"
          :class="p.id === prossimo ? 'border-primary/50' : ''"
        >
          <div class="space-y-3">
            <div class="flex items-center gap-2">
              <UIcon :name="iconaPasto(p.meal_type)" class="size-5 shrink-0" :class="p.id === prossimo ? 'text-primary' : 'text-muted'" />
              <h3 class="min-w-0 flex-1 font-semibold text-highlighted">{{ etichettaPasto(p.meal_type) }}</h3>
              <UBadge v-if="p.id === prossimo" variant="subtle" size="sm">Prossimo pasto</UBadge>
              <span class="shrink-0 text-sm text-muted">{{ intero(totali(p.mt_nutrition_meal_items).calorie) }} kcal</span>
            </div>
            <ul class="divide-y divide-default">
              <li v-for="a in p.mt_nutrition_meal_items" :key="a.id" class="py-2 first:pt-0 last:pb-0">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="min-w-0">
                    <span class="font-medium">{{ a.food_name }}</span>
                    <span class="text-muted"> · {{ intero(a.quantity_grams) }} g</span>
                  </span>
                  <span class="shrink-0 text-sm text-muted">{{ a.calories !== null ? `${intero(a.calories)} kcal` : '—' }}</span>
                </div>
                <p v-if="a.notes" class="text-sm text-muted italic">{{ a.notes }}</p>
              </li>
            </ul>
          </div>
        </UPageCard>
      </template>

      <UPageCard v-if="precedenti.length" title="Piani precedenti" icon="i-lucide-archive">
        <ul class="divide-y divide-default">
          <li v-for="a in precedenti" :key="a.id">
            <ULink :to="`/nutrizione?piano=${a.id}`" class="flex items-center justify-between gap-3 py-2 text-sm hover:text-primary">
              <span class="font-medium">{{ a.name }}</span>
              <span class="shrink-0 text-muted">{{ a.archived_at ? `fino al ${data(a.archived_at)}` : '' }}</span>
            </ULink>
          </li>
        </ul>
      </UPageCard>
    </template>
  </div>
</template>
