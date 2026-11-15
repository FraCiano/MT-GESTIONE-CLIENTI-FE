<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { VoceDiario } from '~/types/diario'
import { formattaCarico, ordinaVoci, puntiAndamento, record, riassuntoVoce, vociRecord } from '~/types/diario'

definePageMeta({ layout: 'app', titolo: 'Progressi' })

/**
 * Lo storico di un esercizio: il record, l'andamento del carico e l'elenco di
 * tutte le registrazioni, che è anche l'alternativa testuale del grafico.
 * Da qui si registra di nuovo lo stesso esercizio, si modifica o si elimina
 * una voce.
 */
const route = useRoute()
const { api } = useApi()

const id = computed(() => String(route.params.id))
const user = useUserStore()

/**
 * Il trainer apre lo storico di un cliente con ?cliente=<id>: in sola
 * lettura, perché correggere gli allenamenti registrati da un cliente non è
 * compito suo. Per un cliente il parametro si ignora.
 */
const cliente = computed(() => {
  if (user.isClient) return null
  const v = route.query.cliente
  return (Array.isArray(v) ? v[0] : v) || null
})
const modificabile = computed(() => cliente.value === null)
const indietro = computed(() => (cliente.value ? `/clienti/${cliente.value}/diario` : '/diario'))
const esercizio = ref<Esercizio | null>(null)
const voci = ref<VoceDiario[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const [elenco, scheda] = await Promise.all([
      api<VoceDiario[]>(`/api/workout-logs?exerciseId=${encodeURIComponent(id.value)}${cliente.value ? `&clientId=${encodeURIComponent(cliente.value)}` : ''}`),
      // L'esercizio può essere stato tolto dalla libreria: lo storico resta
      // valido lo stesso, e la pagina lo mostra con un nome di ripiego.
      api<Esercizio>(`/api/exercises/${encodeURIComponent(id.value)}`).catch(() => null),
    ])
    voci.value = ordinaVoci(elenco)
    esercizio.value = scheda
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const punti = computed(() => puntiAndamento(voci.value))
const massimo = computed(() => record(voci.value))
const idRecord = computed(() => vociRecord(voci.value))
const nome = computed(() => esercizio.value?.name ?? 'Esercizio non più in libreria')

const formatoData = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

// ── Eliminazione ────────────────────────────────────────────
const daEliminare = ref<VoceDiario | null>(null)
const cancellazione = ref(false)
const erroreCancellazione = ref<string | null>(null)

async function elimina() {
  if (!daEliminare.value) return
  cancellazione.value = true
  erroreCancellazione.value = null
  try {
    await api(`/api/workout-logs/${daEliminare.value.id}`, { method: 'DELETE' })
    voci.value = voci.value.filter(v => v.id !== daEliminare.value!.id)
    daEliminare.value = null
  }
  catch (err) {
    erroreCancellazione.value = (err as Error).message
  }
  finally {
    cancellazione.value = false
  }
}

const finestraAperta = computed({
  get: () => daEliminare.value !== null,
  set: (v: boolean) => { if (!v) { daEliminare.value = null; erroreCancellazione.value = null } },
})
</script>

<template>
  <div class="space-y-4">
    <UButton :to="indietro" variant="link" color="neutral" icon="i-lucide-arrow-left" class="-ml-2.5">
      Diario
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div class="min-w-0">
          <h2 class="text-xl font-semibold text-highlighted">{{ nome }}</h2>
          <ULink v-if="esercizio" :to="`/esercizi/${esercizio.id}`" class="text-sm text-muted hover:text-primary">
            Come si esegue
          </ULink>
        </div>
        <UButton v-if="modificabile" :to="`/diario/nuovo?esercizio=${encodeURIComponent(id)}`" icon="i-lucide-plus" class="shrink-0 self-start">
          Registra di nuovo
        </UButton>
      </div>

      <StatoVuoto
        v-if="voci.length === 0"
        icona="i-lucide-notebook-pen"
        titolo="Nessuna registrazione per questo esercizio"
        descrizione="Quando lo registrerai, qui vedrai record e andamento."
      />

      <template v-else>
        <div class="grid grid-cols-3 gap-3">
          <UPageCard>
            <p class="text-xs text-muted">Record</p>
            <p class="text-xl font-semibold text-highlighted">{{ massimo !== null ? `${formattaCarico(massimo)} kg` : '—' }}</p>
          </UPageCard>
          <UPageCard>
            <p class="text-xs text-muted">Ultima volta</p>
            <p class="text-xl font-semibold text-highlighted">{{ voci[0]!.weight_used !== null ? `${formattaCarico(voci[0]!.weight_used)} kg` : '—' }}</p>
          </UPageCard>
          <UPageCard>
            <p class="text-xs text-muted">Registrazioni</p>
            <p class="text-xl font-semibold text-highlighted">{{ voci.length }}</p>
          </UPageCard>
        </div>

        <UPageCard title="Carico nel tempo" icon="i-lucide-trending-up">
          <GraficoCarichi v-if="punti.length >= 2" :punti="punti" />
          <p v-else class="text-sm text-muted">
            Serve almeno un'altra giornata con il carico indicato per vedere l'andamento.
          </p>
        </UPageCard>

        <section class="space-y-2" aria-label="Tutte le registrazioni">
          <h3 class="text-sm font-medium text-muted">Tutte le registrazioni</h3>
          <UPageCard v-for="v in voci" :key="v.id">
            <div class="flex items-start gap-3">
              <div class="min-w-0 flex-1 space-y-0.5">
                <p class="text-xs text-muted first-letter:uppercase">{{ formatoData.format(new Date(v.logged_at)) }}</p>
                <p class="flex flex-wrap items-center gap-2 font-semibold text-highlighted">
                  {{ riassuntoVoce(v) }}
                  <UBadge v-if="idRecord.has(v.id)" size="sm" variant="subtle" icon="i-lucide-trophy">Record</UBadge>
                </p>
                <p v-if="v.notes" class="text-sm text-muted italic">{{ v.notes }}</p>
              </div>
              <div v-if="modificabile" class="flex shrink-0 gap-1">
                <UButton
                  :to="`/diario/${v.id}/modifica`"
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  :aria-label="`Modifica la registrazione del ${formatoData.format(new Date(v.logged_at))}`"
                />
                <UButton
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  :aria-label="`Elimina la registrazione del ${formatoData.format(new Date(v.logged_at))}`"
                  @click="daEliminare = v"
                />
              </div>
            </div>
          </UPageCard>
        </section>
      </template>
    </template>

    <UModal
      v-model:open="finestraAperta"
      title="Eliminare questa registrazione?"
      :description="daEliminare ? `${riassuntoVoce(daEliminare)} del ${formatoData.format(new Date(daEliminare.logged_at))}. L'operazione non si può annullare.` : undefined"
    >
      <template #footer>
        <div class="w-full space-y-3">
          <UAlert
            v-if="erroreCancellazione"
            color="error"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Eliminazione non riuscita"
            :description="erroreCancellazione"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" :disabled="cancellazione" @click="finestraAperta = false">
              Annulla
            </UButton>
            <UButton color="error" :loading="cancellazione" @click="elimina">
              Elimina
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
