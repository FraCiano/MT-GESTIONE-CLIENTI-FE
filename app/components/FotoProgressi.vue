<script setup lang="ts">
import type { FotoProgresso } from '~/types/foto'
import { FotoNonValida, fotoDellaMisurazione, preparaFoto } from '~/types/foto'
import { urlSicuro } from '~/types/esercizio'

/**
 * Le foto di una misurazione: anteprime, ingrandimento, caricamento ed
 * eliminazione secondo il ruolo.
 *
 * Il backend decide chi può fare cosa; qui si mostra solo ciò che il ruolo
 * può davvero fare:
 *  - il cliente carica foto sulle proprie misurazioni;
 *  - SOLO l'amministratore può eliminarle (limite del backend, segnalato in
 *    Attention.md): al cliente si dice di chiedere al trainer, invece di
 *    mostrare un pulsante che fallirebbe.
 */
const props = withDefaults(defineProps<{
  checkId: string
  /** Per amministratore e collaboratore: il cliente di cui leggere le foto. */
  clientId?: string | null
  puoCaricare?: boolean
  puoEliminare?: boolean
}>(), { clientId: null, puoCaricare: false, puoEliminare: false })

const { api } = useApi()

const foto = ref<FotoProgresso[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const q = props.clientId ? `?clientId=${encodeURIComponent(props.clientId)}` : ''
    foto.value = fotoDellaMisurazione(await api<FotoProgresso[]>(`/api/progress-photos${q}`), props.checkId)
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// ── Ingrandimento ───────────────────────────────────────────
const aperta = ref<FotoProgresso | null>(null)
const ingrandimento = computed({
  get: () => aperta.value !== null,
  set: (v: boolean) => { if (!v) aperta.value = null },
})

// ── Caricamento ─────────────────────────────────────────────
const selettore = ref<HTMLInputElement | null>(null)
const pronta = ref<File | null>(null)
const anteprima = ref<string | null>(null)
const note = ref('')
const preparazione = ref(false)
const invio = ref(false)
const erroreInvio = ref<string | null>(null)

function liberaAnteprima() {
  if (anteprima.value) URL.revokeObjectURL(anteprima.value)
  anteprima.value = null
}
onBeforeUnmount(liberaAnteprima)

async function scelta(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // Si azzera subito: scegliere di nuovo lo stesso file deve funzionare.
  input.value = ''
  if (!file) return
  erroreInvio.value = null
  preparazione.value = true
  try {
    const preparata = await preparaFoto(file)
    liberaAnteprima()
    pronta.value = preparata
    anteprima.value = URL.createObjectURL(preparata)
  }
  catch (err) {
    erroreInvio.value = err instanceof FotoNonValida ? err.message : 'Non è stato possibile leggere la foto.'
  }
  finally {
    preparazione.value = false
  }
}

function annullaCaricamento() {
  pronta.value = null
  note.value = ''
  erroreInvio.value = null
  liberaAnteprima()
}

async function invia() {
  if (!pronta.value) return
  invio.value = true
  erroreInvio.value = null
  try {
    const dati = new FormData()
    dati.append('checkId', props.checkId)
    dati.append('file', pronta.value)
    if (note.value.trim()) dati.append('notes', note.value.trim())
    await api('/api/progress-photos', { method: 'POST', body: dati })
    annullaCaricamento()
    // Si ricarica dal backend: serve l'indirizzo firmato della foto nuova.
    await carica()
  }
  catch (err) {
    erroreInvio.value = (err as Error).message
  }
  finally {
    invio.value = false
  }
}

// ── Eliminazione (solo amministratore) ──────────────────────
const daEliminare = ref<FotoProgresso | null>(null)
const eliminazione = ref(false)
const erroreEliminazione = ref<string | null>(null)
const conferma = computed({
  get: () => daEliminare.value !== null,
  set: (v: boolean) => { if (!v) { daEliminare.value = null; erroreEliminazione.value = null } },
})

async function elimina() {
  if (!daEliminare.value) return
  eliminazione.value = true
  erroreEliminazione.value = null
  try {
    await api(`/api/progress-photos/${daEliminare.value.id}`, { method: 'DELETE' })
    foto.value = foto.value.filter(f => f.id !== daEliminare.value!.id)
    daEliminare.value = null
    aperta.value = null
  }
  catch (err) {
    erroreEliminazione.value = (err as Error).message
  }
  finally {
    eliminazione.value = false
  }
}
</script>

<template>
  <UPageCard title="Foto" icon="i-lucide-camera">
    <div class="space-y-4">
      <StatoCaricamento v-if="caricamento" :righe="1" />
      <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

      <template v-else>
        <p v-if="foto.length === 0 && !pronta" class="text-sm text-muted">
          {{ puoCaricare ? 'Nessuna foto per questa misurazione. Scattarne una con la stessa luce e la stessa posa ogni volta rende i confronti affidabili.' : 'Nessuna foto per questa misurazione.' }}
        </p>

        <ul v-if="foto.length" class="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <li v-for="f in foto" :key="f.id">
            <button
              type="button"
              class="block aspect-3/4 w-full overflow-hidden rounded-md bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
              :aria-label="`Apri la foto del ${formatoData.format(new Date(f.uploaded_at))}`"
              @click="aperta = f"
            >
              <img
                v-if="urlSicuro(f.url)"
                :src="urlSicuro(f.url)!"
                alt=""
                loading="lazy"
                class="size-full object-cover"
              >
              <span v-else class="flex size-full items-center justify-center text-xs text-muted">Anteprima non disponibile</span>
            </button>
          </li>
        </ul>

        <p v-if="foto.length && !puoEliminare && puoCaricare" class="text-xs text-muted">
          Per eliminare una foto chiedi al tuo trainer.
        </p>
      </template>

      <!-- Caricamento -->
      <template v-if="puoCaricare">
        <input
          ref="selettore"
          type="file"
          accept="image/*"
          class="sr-only"
          aria-label="Scegli una foto"
          @change="scelta"
        >
        <div v-if="pronta && anteprima" class="space-y-3 rounded-md border border-default p-3">
          <img :src="anteprima" alt="Anteprima della foto da caricare" class="mx-auto max-h-80 rounded-md">
          <p class="text-xs text-muted">
            Prima dell'invio la foto è stata ridotta e ripulita dai dati nascosti, compresa la posizione GPS.
          </p>
          <UFormField label="Note" help="Facoltative.">
            <UInput v-model="note" placeholder="Di fronte, luce naturale" class="w-full" />
          </UFormField>
          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <UButton color="neutral" variant="ghost" :disabled="invio" block class="sm:w-auto" @click="annullaCaricamento">Annulla</UButton>
            <UButton icon="i-lucide-upload" :loading="invio" block class="sm:w-auto" @click="invia">Carica la foto</UButton>
          </div>
        </div>
        <UButton
          v-else
          icon="i-lucide-camera"
          variant="subtle"
          :loading="preparazione"
          @click="selettore?.click()"
        >
          Aggiungi foto
        </UButton>
        <UAlert
          v-if="erroreInvio"
          color="error"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="Foto non caricata"
          :description="erroreInvio"
        />
      </template>
    </div>

    <UModal v-model:open="ingrandimento" :title="aperta ? formatoData.format(new Date(aperta.uploaded_at)) : ''" :description="aperta?.notes ?? undefined">
      <template #body>
        <img v-if="aperta && urlSicuro(aperta.url)" :src="urlSicuro(aperta.url)!" alt="Foto dei progressi" class="mx-auto max-h-[70vh] rounded-md">
      </template>
      <template v-if="puoEliminare" #footer>
        <UButton color="error" variant="subtle" icon="i-lucide-trash-2" @click="daEliminare = aperta">Elimina la foto</UButton>
      </template>
    </UModal>

    <UModal v-model:open="conferma" title="Eliminare questa foto?" description="Viene cancellata anche dall'archivio. L'operazione non si può annullare.">
      <template #footer>
        <div class="w-full space-y-3">
          <UAlert v-if="erroreEliminazione" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Eliminazione non riuscita" :description="erroreEliminazione" />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" :disabled="eliminazione" @click="conferma = false">Annulla</UButton>
            <UButton color="error" :loading="eliminazione" @click="elimina">Elimina</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </UPageCard>
</template>
