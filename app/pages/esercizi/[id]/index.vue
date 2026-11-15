<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import { coloreDifficolta, etichetta, MESSAGGIO_ESERCIZIO_IN_USO, urlSicuro } from '~/types/esercizio'

definePageMeta({ layout: 'app', titolo: 'Esercizio' })

/**
 * Dettaglio di un esercizio della libreria, per tutti i ruoli.
 * È il punto in cui scheda e diario rimanderanno quando il cliente vuole
 * ricordarsi come si esegue un movimento.
 */
const route = useRoute()
const router = useRouter()
const { api } = useApi()
const user = useUserStore()

const esercizio = ref<Esercizio | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonTrovato = ref(false)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonTrovato.value = false
  try {
    esercizio.value = await api<Esercizio>(`/api/exercises/${String(route.params.id)}`)
  }
  catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) nonTrovato.value = true
    else errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

/** I muscoli coinvolti, dal principale al terziario, solo quelli presenti. */
const muscoli = computed(() => {
  const e = esercizio.value
  if (!e) return []
  return [
    { ruolo: 'Principale', nome: e.primary_muscle },
    { ruolo: 'Secondario', nome: e.secondary_muscle },
    { ruolo: 'Terziario', nome: e.tertiary_muscle },
  ].filter((m): m is { ruolo: string, nome: string } => Boolean(m.nome))
})

const caratteristiche = computed(() => {
  const e = esercizio.value
  if (!e) return []
  return [
    { label: 'Tipo', valore: e.exercise_type },
    { label: 'Attrezzatura', valore: e.equipment_type },
    { label: 'Attrezzo', valore: e.equipment },
  ].filter((c): c is { label: string, valore: string } => Boolean(c.valore))
})

// ── Eliminazione (amministratore e collaboratore) ───────────
const confermaAperta = ref(false)
const cancellazione = ref(false)
const erroreCancellazione = ref<string | null>(null)

async function elimina() {
  cancellazione.value = true
  erroreCancellazione.value = null
  try {
    await api(`/api/exercises/${encodeURIComponent(String(route.params.id))}`, { method: 'DELETE' })
    await navigateTo('/esercizi')
  }
  catch (err) {
    // 409: è usato in una scheda o nel diario di un cliente. Il messaggio del
    // backend parla solo di schede: se ne mostra uno che copre entrambi.
    erroreCancellazione.value = (err as { statusCode?: number }).statusCode === 409
      ? MESSAGGIO_ESERCIZIO_IN_USO
      : (err as Error).message
  }
  finally {
    cancellazione.value = false
  }
}

/** Solo http e https: vedi urlSicuro per il perché. */
const video = computed(() => urlSicuro(esercizio.value?.video_url))

/**
 * Se si arriva dall'elenco si torna indietro nella cronologia, così i filtri
 * restano quelli lasciati; da un collegamento diretto si va alla libreria.
 * Vue Router tiene in history.state.back l'indirizzo precedente.
 */
function tornaAllaLibreria() {
  const precedente = (window.history.state as { back?: string } | null)?.back
  if (precedente?.startsWith('/esercizi')) router.back()
  else navigateTo('/esercizi')
}
</script>

<template>
  <div class="space-y-6">
    <UButton
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
      @click="tornaAllaLibreria"
    >
      Libreria esercizi
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="3" />

    <StatoVuoto
      v-else-if="nonTrovato"
      icona="i-lucide-search-x"
      titolo="Esercizio non trovato"
      descrizione="Il collegamento potrebbe essere vecchio, oppure l'esercizio è stato tolto dalla libreria."
    >
      <UButton to="/esercizi" icon="i-lucide-arrow-left">
        Torna alla libreria
      </UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else-if="esercizio">
      <UPageCard>
        <div class="space-y-3">
          <!-- h2 e non h1: il titolo principale della pagina è già nella barra
               del layout, e due h1 confondono chi usa un lettore di schermo. -->
          <h2 class="text-xl font-semibold text-highlighted sm:text-2xl">
            {{ esercizio.name }}
          </h2>
          <div class="flex flex-wrap gap-1.5">
            <UBadge variant="subtle">{{ etichetta(esercizio.muscle_group) }}</UBadge>
            <UBadge
              v-if="esercizio.difficulty_level"
              :color="coloreDifficolta(esercizio.difficulty_level)"
              variant="subtle"
            >
              {{ etichetta(esercizio.difficulty_level) }}
            </UBadge>
          </div>
        </div>
      </UPageCard>

      <UPageCard v-if="esercizio.description" title="Come si esegue" icon="i-lucide-info">
        <!-- Testo semplice e non v-html: la descrizione la scrive un utente, e
             interpretarla come HTML aprirebbe la porta a codice iniettato. -->
        <p class="text-sm whitespace-pre-line">{{ esercizio.description }}</p>
      </UPageCard>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <UPageCard v-if="muscoli.length" title="Muscoli coinvolti" icon="i-lucide-activity">
          <dl class="space-y-2 text-sm">
            <div v-for="m in muscoli" :key="m.ruolo" class="flex justify-between gap-4">
              <dt class="text-muted">{{ m.ruolo }}</dt>
              <dd class="text-right font-medium text-highlighted">{{ etichetta(m.nome) }}</dd>
            </div>
          </dl>
        </UPageCard>

        <UPageCard v-if="caratteristiche.length" title="Caratteristiche" icon="i-lucide-list">
          <dl class="space-y-2 text-sm">
            <div v-for="c in caratteristiche" :key="c.label" class="flex justify-between gap-4">
              <dt class="text-muted">{{ c.label }}</dt>
              <dd class="text-right font-medium text-highlighted">{{ etichetta(c.valore) }}</dd>
            </div>
          </dl>
        </UPageCard>
      </div>

      <div v-if="!user.isClient" class="flex flex-col gap-3 sm:flex-row">
        <UButton :to="`/esercizi/${esercizio.id}/modifica`" icon="i-lucide-pencil" variant="subtle" block class="sm:w-auto">Modifica</UButton>
        <UButton color="error" variant="subtle" icon="i-lucide-trash-2" block class="sm:w-auto" @click="confermaAperta = true">Elimina</UButton>
      </div>

      <UModal
        v-model:open="confermaAperta"
        title="Eliminare questo esercizio?"
        :description="`«${esercizio.name}» sparisce dalla libreria per tutti. Se è usato in una scheda o nel diario di un cliente, l'eliminazione viene rifiutata.`"
      >
        <template #footer>
          <div class="w-full space-y-3">
            <UAlert v-if="erroreCancellazione" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Non eliminato" :description="erroreCancellazione" />
            <div class="flex justify-end gap-2">
              <UButton color="neutral" variant="ghost" :disabled="cancellazione" @click="confermaAperta = false; erroreCancellazione = null">Chiudi</UButton>
              <UButton color="error" :loading="cancellazione" @click="elimina">Elimina</UButton>
            </div>
          </div>
        </template>
      </UModal>

      <UButton
        v-if="video"
        :to="video"
        target="_blank"
        rel="noopener noreferrer"
        icon="i-lucide-play-circle"
        variant="subtle"
      >
        Guarda il video
      </UButton>
    </template>
  </div>
</template>
