<script setup lang="ts">
import type { SchedaCompleta, SchedaRiepilogo } from '~/types/scheda'
import { etichettaSessione, formattaRecupero, nomeGiorno, ordinaScheda, schedaAttiva, schedeArchiviate } from '~/types/scheda'

definePageMeta({ layout: 'app', titolo: 'Cliente' })

/**
 * La scheda di un cliente, vista dal trainer: tutte le sessioni aperte, perché
 * alla scrivania serve la visione d'insieme. Da qui si crea una scheda nuova,
 * si modifica quella attiva, si elimina, si scarica il PDF. Con ?scheda=<id>
 * si consulta un'archiviata.
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const toast = useToast()
const { pdfInCorso, errorePdf, scaricaPdf } = usePdfScheda()
const { cliente: confermato } = useCliente(id)

const elenco = ref<SchedaRiepilogo[]>([])
const scheda = ref<SchedaCompleta | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)

const idRichiesto = computed(() => { const v = route.query.scheda; return (Array.isArray(v) ? v[0] : v) || null })

async function carica() {
  caricamento.value = true
  errore.value = null
  scheda.value = null
  try {
    elenco.value = await api<SchedaRiepilogo[]>(`/api/workout-plans?clientId=${encodeURIComponent(id.value)}`)
    const scelta = idRichiesto.value ?? schedaAttiva(elenco.value)?.id
    if (scelta) scheda.value = ordinaScheda(await api<SchedaCompleta>(`/api/workout-plans/${encodeURIComponent(scelta)}`))
  }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}

// Si carica solo dopo che la testata ha confermato il cliente (vedi profilo).
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })
watch(idRichiesto, () => { if (confermato.value) carica() })

const archiviate = computed(() => schedeArchiviate(elenco.value).filter(s => s.id !== scheda.value?.id))
const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const data = (iso: string | null) => (iso ? formatoData.format(new Date(iso)) : '')

// ── Eliminazione ────────────────────────────────────────────
const conferma = ref(false)
const eliminazione = ref(false)
const erroreEliminazione = ref<string | null>(null)

async function elimina() {
  if (!scheda.value) return
  eliminazione.value = true
  erroreEliminazione.value = null
  try {
    await api(`/api/workout-plans/${encodeURIComponent(scheda.value.id)}`, { method: 'DELETE' })
    conferma.value = false
    toast.add({ title: 'Scheda eliminata', icon: 'i-lucide-check', color: 'success' })
    await navigateTo(`/clienti/${id.value}/scheda`)
    await carica()
  }
  catch (err) { erroreEliminazione.value = (err as Error).message }
  finally { eliminazione.value = false }
}
</script>

<template>
  <ClienteTestata :id="id">
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else>
      <StatoVuoto
        v-if="!scheda"
        icona="i-lucide-clipboard-list"
        titolo="Nessuna scheda attiva"
        descrizione="Prepara la prima scheda per questo cliente."
      >
        <UButton :to="`/clienti/${id}/scheda/nuova`" icon="i-lucide-plus">Nuova scheda</UButton>
      </StatoVuoto>

      <template v-else>
        <UAlert
          v-if="scheda.status === 'archived'"
          color="neutral"
          variant="subtle"
          icon="i-lucide-archive"
          title="Scheda archiviata"
          :description="scheda.archived_at ? `Archiviata il ${data(scheda.archived_at)}. Le schede archiviate si consultano e basta.` : undefined"
        >
          <template #actions>
            <UButton :to="`/clienti/${id}/scheda`" size="sm" variant="outline" color="neutral">Vai alla scheda attiva</UButton>
          </template>
        </UAlert>

        <UPageCard>
          <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-highlighted">{{ scheda.name }}</h3>
              <p v-if="scheda.description" class="text-sm text-muted">{{ scheda.description }}</p>
              <p class="text-xs text-dimmed">Creata il {{ data(scheda.created_at) }}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton v-if="scheda.status === 'active'" :to="`/clienti/${id}/scheda/${scheda.id}`" icon="i-lucide-pencil">Modifica</UButton>
              <UButton :to="`/clienti/${id}/scheda/nuova`" icon="i-lucide-plus" variant="subtle">Nuova scheda</UButton>
              <UButton icon="i-lucide-file-down" variant="subtle" color="neutral" :loading="pdfInCorso" @click="scaricaPdf(scheda)">PDF</UButton>
              <UButton icon="i-lucide-trash-2" variant="ghost" color="error" aria-label="Elimina la scheda" @click="conferma = true" />
            </div>
          </div>
          <UAlert v-if="errorePdf" class="mt-3" color="error" variant="subtle" title="Download non riuscito" :description="errorePdf" />
        </UPageCard>

        <StatoVuoto
          v-if="scheda.mt_workout_sessions.length === 0"
          icona="i-lucide-calendar-x"
          titolo="La scheda non ha sessioni"
          :descrizione="scheda.status === 'active' ? 'Aprila in modifica per aggiungerne.' : ''"
        />

        <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <UPageCard v-for="(s, i) in scheda.mt_workout_sessions" :key="s.id">
            <div class="space-y-3">
              <p class="font-semibold text-highlighted">
                {{ etichettaSessione(s, i) }}
                <span v-if="nomeGiorno(s.suggested_day)" class="font-normal text-muted"> · {{ nomeGiorno(s.suggested_day) }}</span>
              </p>
              <ol class="divide-y divide-default">
                <li v-for="(e, j) in s.mt_workout_session_exercises" :key="e.id" class="flex gap-3 py-2 text-sm first:pt-0 last:pb-0">
                  <span class="w-5 shrink-0 text-right text-muted">{{ j + 1 }}.</span>
                  <div class="min-w-0 flex-1">
                    <p class="font-medium">{{ e.mt_exercises?.name ?? 'Esercizio non più in libreria' }}</p>
                    <p v-if="e.notes" class="text-muted italic">{{ e.notes }}</p>
                  </div>
                  <div class="shrink-0 text-right">
                    <p class="font-semibold text-highlighted">{{ e.sets }} × {{ e.reps }}</p>
                    <p v-if="formattaRecupero(e.rest_seconds)" class="text-xs text-muted">rec. {{ formattaRecupero(e.rest_seconds) }}</p>
                  </div>
                </li>
              </ol>
            </div>
          </UPageCard>
        </div>
      </template>

      <UPageCard v-if="archiviate.length" title="Schede precedenti" icon="i-lucide-archive">
        <ul class="divide-y divide-default">
          <li v-for="a in archiviate" :key="a.id">
            <ULink :to="`/clienti/${id}/scheda?scheda=${a.id}`" class="flex items-center justify-between gap-3 py-2 text-sm hover:text-primary">
              <span class="font-medium">{{ a.name }}</span>
              <span class="shrink-0 text-muted">{{ a.archived_at ? `fino al ${data(a.archived_at)}` : '' }}</span>
            </ULink>
          </li>
        </ul>
      </UPageCard>
    </template>

    <UModal
      v-model:open="conferma"
      title="Eliminare questa scheda?"
      :description="scheda?.status === 'active'
        ? 'È la scheda attiva: il cliente resterà senza scheda finché non ne prepari una nuova (la precedente non viene riattivata). Gli allenamenti già registrati nel diario restano.'
        : 'La scheda archiviata viene cancellata. Gli allenamenti già registrati nel diario restano.'"
    >
      <template #footer>
        <div class="w-full space-y-3">
          <UAlert v-if="erroreEliminazione" color="error" variant="subtle" title="Eliminazione non riuscita" :description="erroreEliminazione" />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" :disabled="eliminazione" @click="conferma = false">Annulla</UButton>
            <UButton color="error" :loading="eliminazione" @click="elimina">Elimina la scheda</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </ClienteTestata>
</template>
