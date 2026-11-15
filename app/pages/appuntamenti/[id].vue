<script setup lang="ts">
import type { Appuntamento } from '~/types/appuntamento'
import { creaIcs, dataEstesa, etichettaTipo, fineAppuntamento, iconaTipo, nomeFileIcs, ora, quandoRelativo } from '~/types/appuntamento'

definePageMeta({ layout: 'app', titolo: 'Appuntamento' })

/**
 * Dettaglio di un appuntamento. Per uno in programma si può aggiungere al
 * calendario del telefono: il file .ics porta con sé un promemoria un'ora
 * prima, senza bisogno di un servizio di notifiche.
 */
const route = useRoute()
const { api } = useApi()

const appuntamento = ref<Appuntamento | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonDisponibile = ref(false)
const adesso = ref(new Date())

async function carica() {
  caricamento.value = true
  errore.value = null
  nonDisponibile.value = false
  try {
    appuntamento.value = await api<Appuntamento>(`/api/appuntamenti/${encodeURIComponent(String(route.params.id))}`)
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

const inProgramma = computed(() => appuntamento.value !== null && fineAppuntamento(appuntamento.value) > adesso.value)

function aggiungiAlCalendario() {
  if (!appuntamento.value) return
  const file = new Blob([creaIcs(appuntamento.value)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeFileIcs(appuntamento.value)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
</script>

<template>
  <div class="space-y-4">
    <UButton to="/appuntamenti" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">
      I miei appuntamenti
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="2" />

    <StatoVuoto
      v-else-if="nonDisponibile"
      icona="i-lucide-calendar-x"
      titolo="Appuntamento non disponibile"
      descrizione="È stato disdetto oppure non è tra i tuoi."
    >
      <UButton to="/appuntamenti" icon="i-lucide-arrow-left">Torna agli appuntamenti</UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else-if="appuntamento">
      <UPageCard>
        <div class="flex items-start gap-4">
          <span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <UIcon :name="iconaTipo(appuntamento.appointment_type)" class="size-6 text-primary" />
          </span>
          <div class="min-w-0 space-y-1">
            <h2 class="text-xl font-semibold text-highlighted">{{ etichettaTipo(appuntamento) }}</h2>
            <p class="text-lg">{{ dataEstesa(appuntamento.scheduled_at) }}</p>
            <p class="text-muted">
              Ore {{ ora(appuntamento.scheduled_at) }}
              <template v-if="appuntamento.duration_minutes">· {{ appuntamento.duration_minutes }} minuti</template>
            </p>
            <UBadge :color="inProgramma ? 'primary' : 'neutral'" variant="subtle">
              {{ inProgramma ? quandoRelativo(appuntamento, adesso) : 'Passato' }}
            </UBadge>
          </div>
        </div>
      </UPageCard>

      <UPageCard v-if="appuntamento.notes" title="Note del trainer" icon="i-lucide-message-square-text">
        <p class="text-sm whitespace-pre-line">{{ appuntamento.notes }}</p>
      </UPageCard>

      <div v-if="inProgramma" class="space-y-2">
        <UButton icon="i-lucide-calendar-plus" size="lg" block class="sm:w-auto" @click="aggiungiAlCalendario">
          Aggiungi al calendario
        </UButton>
        <p class="text-xs text-muted">Con un promemoria un'ora prima. Per spostarlo o disdirlo, contatta il tuo trainer.</p>
      </div>
    </template>
  </div>
</template>
