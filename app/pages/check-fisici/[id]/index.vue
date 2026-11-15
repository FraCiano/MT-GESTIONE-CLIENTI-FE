<script setup lang="ts">
import type { CheckFisico, ColoreVariazione, Obiettivo } from '~/types/misurazione'
import { CAMPI_MISURA, NOMI_OBIETTIVO, coloreVariazione, numeroIt, variazioneIt } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Dettaglio misurazione' })

/**
 * Dettaglio di una singola misurazione.
 *
 * Il valore di questa pagina non è ripetere i numeri dell'elenco, ma metterli a
 * confronto con la misurazione precedente: "78 kg" dice poco, "78 kg, 1,2 in
 * meno di tre settimane fa" dice tutto.
 *
 * Per questo servono due richieste, in sequenza e non in parallelo:
 *   1. GET /api/physical-checks/:id — la misurazione aperta. Si usa questa e non
 *      l'elemento già presente nell'elenco perché è il backend a decidere se
 *      esiste (404) e se possiamo vederla (403);
 *   2. GET /api/physical-checks?clientId=... — l'elenco, solo per trovare la
 *      precedente. Il clientId si legge dalla misurazione appena scaricata e non
 *      dall'utente collegato: così il confronto è corretto anche quando è un
 *      amministratore ad aprire la misurazione di un cliente.
 */


const route = useRoute()
const { api } = useApi()
const user = useUserStore()

const check = ref<CheckFisico | null>(null)
const precedente = ref<CheckFisico | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonTrovata = ref(false)
const confrontoFallito = ref(false)

async function carica() {
  caricamento.value = true
  errore.value = null
  nonTrovata.value = false
  confrontoFallito.value = false

  const id = String(route.params.id)

  try {
    const dettaglio = await api<CheckFisico>(`/api/physical-checks/${id}`)
    check.value = dettaglio

    // Il confronto è un arricchimento, non il contenuto: se l'elenco non arriva
    // la pagina mostra comunque la misurazione, dicendo però che il confronto
    // manca invece di far credere che sia la prima.
    try {
      const elenco = await api<CheckFisico[]>(
        `/api/physical-checks?clientId=${dettaglio.client_id}`,
      )
      precedente.value = misurazionePrecedente(elenco, dettaglio)
    }
    catch {
      confrontoFallito.value = true
    }
  }
  catch (err) {
    // Su un 404 il pulsante "Riprova" non servirebbe a niente: la misurazione
    // non c'è e non comparirà insistendo. Si mostra una via d'uscita.
    if ((err as { statusCode?: number }).statusCode === 404) nonTrovata.value = true
    else errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

/**
 * La misurazione immediatamente più vecchia di quella aperta.
 * Si cerca per data e non per posizione nell'elenco, perché l'ordine
 * restituito dall'API non è garantito.
 */
function misurazionePrecedente(elenco: CheckFisico[], corrente: CheckFisico) {
  const quando = new Date(corrente.recorded_at).getTime()
  return elenco
    .filter(c => c.id !== corrente.id && new Date(c.recorded_at).getTime() < quando)
    .sort((a, b) =>
      new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime())[0] ?? null
}

onMounted(() => {
  carica()
  // Serve a colorare le variazioni: parte in parallelo, e se non arriva i
  // colori restano neutri senza che la pagina ne soffra.
  user.caricaObiettivo()
})

/** La misurazione è dell'utente collegato, o di un cliente aperto dal trainer? */
const proprie = computed(() => check.value?.client_id === user.profile?.id)

/**
 * L'obiettivo con cui leggere le variazioni: il proprio per il cliente,
 * quello del cliente per il trainer (letto dal suo profilo).
 */
const obiettivoCliente = ref<Obiettivo | null>(null)
watch(() => check.value?.client_id, async (c) => {
  if (!c || proprie.value) return
  try {
    obiettivoCliente.value = (await api<{ lifestyle_goal: Obiettivo | null }>(`/api/users/${encodeURIComponent(c)}`)).lifestyle_goal
  }
  catch { obiettivoCliente.value = null }
})
const obiettivo = computed(() => (proprie.value ? user.obiettivo : obiettivoCliente.value))

/** Dove si torna: il cliente al suo elenco, il trainer alle misurazioni del cliente. */
const elenco = computed(() => (check.value && !proprie.value ? `/clienti/${check.value.client_id}/misurazioni` : '/check-fisici'))

const CLASSI_COLORE: Record<ColoreVariazione, string> = {
  success: 'text-success',
  warning: 'text-warning',
  neutral: 'text-muted',
}

/** Le misure rilevate, ognuna con la sua variazione rispetto alla precedente. */
const misureRilevate = computed(() => {
  const c = check.value
  if (!c) return []
  return CAMPI_MISURA
    .filter(m => c[m.chiave] != null)
    .map((m) => {
      const valore = c[m.chiave] as number
      const prima = precedente.value?.[m.chiave] ?? null
      // null = non confrontabile (manca la precedente, o lì quel campo era vuoto)
      const variazione = prima == null ? null : Number((valore - prima).toFixed(1))
      return {
        ...m,
        valore,
        variazione,
        colore: coloreVariazione(m.chiave, variazione, obiettivo.value),
      }
    })
})

/** Quelle non compilate: dirlo è utile, serve a sapere cosa rilevare la volta dopo. */
const misureMancanti = computed(() => {
  const c = check.value
  if (!c) return []
  return CAMPI_MISURA.filter(m => c[m.chiave] == null).map(m => m.label)
})

const formatoLungo = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric', month: 'long', year: 'numeric',
})
const formatoBreve = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })

function dataLunga(iso: string) {
  return formatoLungo.format(new Date(iso))
}

/** "21 giorni prima", al singolare quando serve. */
function distanzaLeggibile(dopo: string, prima: string) {
  const giorni = Math.round(
    Math.abs(new Date(dopo).getTime() - new Date(prima).getTime()) / 86_400_000,
  )
  if (giorni === 0) return 'lo stesso giorno'
  return giorni === 1 ? '1 giorno prima' : `${giorni} giorni prima`
}

// ── Cancellazione ───────────────────────────────────────────
const confermaAperta = ref(false)
const cancellazione = ref(false)
const erroreCancellazione = ref<string | null>(null)

async function elimina() {
  cancellazione.value = true
  erroreCancellazione.value = null
  try {
    await api(`/api/physical-checks/${route.params.id}`, { method: 'DELETE' })
    // Il ritorno all'elenco è la conferma: la misurazione non c'è più.
    await navigateTo(elenco.value)
  }
  catch (err) {
    erroreCancellazione.value = (err as Error).message
  }
  finally {
    cancellazione.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UButton
      :to="elenco"
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
    >
      Tutte le misurazioni
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoVuoto
      v-else-if="nonTrovata"
      icona="i-lucide-search-x"
      titolo="Misurazione non trovata"
      descrizione="Il collegamento potrebbe essere vecchio, oppure la misurazione è stata cancellata."
    >
      <UButton :to="elenco" icon="i-lucide-arrow-left">
        Torna all'elenco
      </UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else-if="check">
      <UPageCard>
        <p class="text-xl font-semibold text-highlighted">
          {{ dataLunga(check.recorded_at) }}
        </p>
        <p class="mt-1 text-sm text-muted">
          <template v-if="confrontoFallito">
            Confronto con la misurazione precedente non disponibile in questo momento.
          </template>
          <template v-else-if="precedente">
            Confrontata con quella del
            {{ formatoBreve.format(new Date(precedente.recorded_at)) }},
            {{ distanzaLeggibile(check.recorded_at, precedente.recorded_at) }}.
          </template>
          <template v-else>
            È la misurazione più vecchia che hai: non c'è ancora nulla con cui confrontarla.
          </template>
        </p>
        <p v-if="obiettivo" class="mt-2 text-xs text-dimmed">
          I colori leggono le variazioni in base {{ proprie ? 'al tuo obiettivo' : "all'obiettivo del cliente" }}:
          {{ NOMI_OBIETTIVO[obiettivo] }}.
        </p>
      </UPageCard>

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <UPageCard v-for="m in misureRilevate" :key="m.chiave">
          <p class="text-sm text-muted">{{ m.breve }}</p>
          <p class="mt-1 text-2xl font-semibold text-highlighted">
            {{ numeroIt(m.valore) }}<span class="ml-1 text-base font-normal text-muted">{{ m.unita }}</span>
          </p>

          <!-- Il colore dipende dall'obiettivo del cliente: in massa un chilo
               in piu' e' un progresso, dimagrendo e' il contrario. Dove la
               direzione non e' interpretabile resta neutro. -->
          <div class="mt-2 flex min-h-5 items-center gap-1 text-sm" :class="CLASSI_COLORE[m.colore]">
            <template v-if="m.variazione === null">
              <span class="text-dimmed">nessun confronto</span>
            </template>
            <template v-else-if="m.variazione === 0">
              <UIcon name="i-lucide-minus" class="size-4 shrink-0" />
              <span>invariato</span>
            </template>
            <template v-else>
              <UIcon
                :name="m.variazione > 0 ? 'i-lucide-arrow-up-right' : 'i-lucide-arrow-down-right'"
                class="size-4 shrink-0"
              />
              <span>
                {{ variazioneIt(m.variazione) }} {{ m.unita }}
              </span>
            </template>
          </div>
        </UPageCard>
      </div>

      <p v-if="misureMancanti.length" class="text-sm text-muted">
        Non rilevate in questa misurazione: {{ misureMancanti.join(', ') }}.
      </p>

      <UPageCard v-if="check.notes" title="Note" icon="i-lucide-notebook-pen">
        <p class="text-sm whitespace-pre-line">{{ check.notes }}</p>
      </UPageCard>

      <!-- Le foto le carica il cliente sulle proprie misurazioni; eliminarle
           può solo l'amministratore (limite del backend). -->
      <FotoProgressi
        :check-id="check.id"
        :client-id="user.isClient ? null : check.client_id"
        :puo-caricare="user.isClient && check.client_id === user.profile?.id"
        :puo-eliminare="user.isAdmin"
      />

      <USeparator />

      <div class="flex flex-col gap-3 sm:flex-row">
        <UButton
          :to="`/check-fisici/${check.id}/modifica`"
          icon="i-lucide-pencil"
          variant="subtle"
          block
          class="sm:w-auto"
        >
          Modifica
        </UButton>
        <UButton
          color="error"
          variant="subtle"
          icon="i-lucide-trash-2"
          block
          class="sm:w-auto"
          @click="confermaAperta = true"
        >
          Elimina misurazione
        </UButton>
      </div>

      <UModal
        v-model:open="confermaAperta"
        title="Eliminare questa misurazione?"
        :description="`La misurazione del ${dataLunga(check.recorded_at)} verrà cancellata definitivamente: l'operazione non si può annullare.`"
      >
        <template #footer>
          <div class="w-full space-y-3">
            <UAlert
              v-if="erroreCancellazione"
              color="error"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              title="Cancellazione non riuscita"
              :description="erroreCancellazione"
            />
            <div class="flex justify-end gap-2">
              <UButton
                color="neutral"
                variant="ghost"
                :disabled="cancellazione"
                @click="confermaAperta = false"
              >
                Annulla
              </UButton>
              <UButton color="error" :loading="cancellazione" @click="elimina">
                Elimina
              </UButton>
            </div>
          </div>
        </template>
      </UModal>
    </template>
  </div>
</template>
