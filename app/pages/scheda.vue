<script setup lang="ts">
import type { SchedaCompleta, SchedaRiepilogo } from '~/types/scheda'
import {
  etichettaSessione, formattaRecupero, nomeFilePdf, nomeGiorno, ordinaScheda, quando,
  schedaAttiva, schedeArchiviate, sessioneSuggerita,
} from '~/types/scheda'
import { oggiInGiorno } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'La mia scheda' })

/**
 * La scheda del cliente. È la schermata che si usa in palestra, sul telefono,
 * fra una serie e l'altra: si apre già sulla sessione di oggi (o sulla
 * prossima), serie e ripetizioni sono grandi, e ogni esercizio si spunta con
 * un tocco.
 *
 * Senza parametri mostra la scheda attiva. Con ?scheda=<id> ne mostra una
 * precisa, tipicamente un'archiviata: se l'id non è del cliente, il backend
 * risponde 403 e la pagina lo dice senza proporre un inutile "Riprova".
 */
const route = useRoute()
const { api, raw } = useApi()

const elenco = ref<SchedaRiepilogo[]>([])
const scheda = ref<SchedaCompleta | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const nonDisponibile = ref(false)

const idRichiesto = computed(() => {
  const v = route.query.scheda
  return (Array.isArray(v) ? v[0] : v) || null
})

async function carica() {
  caricamento.value = true
  errore.value = null
  nonDisponibile.value = false
  scheda.value = null
  try {
    elenco.value = await api<SchedaRiepilogo[]>('/api/workout-plans')
    const id = idRichiesto.value ?? schedaAttiva(elenco.value)?.id
    if (id) {
      scheda.value = ordinaScheda(await api<SchedaCompleta>(`/api/workout-plans/${id}`))
      scegliSessioneSuggerita()
    }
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
// Da una scheda archiviata all'attiva (o viceversa) cambia solo la query:
// la pagina resta montata, quindi si ricarica a mano.
watch(idRichiesto, carica)

const archiviate = computed(() => schedeArchiviate(elenco.value).filter(s => s.id !== scheda.value?.id))
const sessioni = computed(() => scheda.value?.mt_workout_sessions ?? [])

// ── Sessione mostrata ───────────────────────────────────────
const indiceScelto = ref(0)
const suggerita = ref<{ indice: number, fraGiorni: number | null }>({ indice: 0, fraGiorni: null })

function scegliSessioneSuggerita() {
  suggerita.value = sessioneSuggerita(sessioni.value, new Date())
  indiceScelto.value = suggerita.value.indice
}

const sessione = computed(() => sessioni.value[indiceScelto.value] ?? null)

/**
 * Su una scheda archiviata si consulta e basta: niente "Domani" (non la si
 * segue più, e suggerire un giorno sarebbe fuorviante) e niente spunte.
 */
const inUso = computed(() => scheda.value?.status === 'active')
const esercizi = computed(() => sessione.value?.mt_workout_session_exercises ?? [])

// ── "Fatto": un promemoria del giorno, solo su questo telefono ─────
// Non è un dato da salvare sul server: serve a non perdere il segno fra una
// serie e l'altra. La chiave contiene la data, così domani si riparte puliti.
// Il browser può negare l'accesso alla memoria locale (navigazione privata):
// ogni lettura e scrittura è protetta, e senza memoria la spunta vale finché
// la pagina resta aperta.
const fatti = ref<Set<string>>(new Set())
const chiaveFatti = computed(() =>
  scheda.value && sessione.value ? `mt-fatti:${scheda.value.id}:${sessione.value.id}:${oggiInGiorno()}` : null)

watch(chiaveFatti, (chiave) => {
  fatti.value = new Set()
  if (!chiave) return
  try {
    const salvati = JSON.parse(localStorage.getItem(chiave) ?? '[]')
    if (Array.isArray(salvati)) fatti.value = new Set(salvati.filter(x => typeof x === 'string'))
  }
  catch { /* memoria non disponibile o dato rovinato: si riparte da zero */ }
})

function alternaFatto(id: string) {
  const nuovi = new Set(fatti.value)
  if (nuovi.has(id)) nuovi.delete(id)
  else nuovi.add(id)
  fatti.value = nuovi
  try {
    if (chiaveFatti.value) localStorage.setItem(chiaveFatti.value, JSON.stringify([...nuovi]))
  }
  catch { /* memoria non disponibile: la spunta resta finché la pagina è aperta */ }
}

const quantiFatti = computed(() => esercizi.value.filter(e => fatti.value.has(e.id)).length)

// ── PDF ─────────────────────────────────────────────────────
// Un semplice link non basta: la rotta vuole il token nell'header
// Authorization, che il browser non allega ai link. Si scarica il file con il
// token e lo si consegna al browser come se fosse un download.
const pdfInCorso = ref(false)
const errorePdf = ref<string | null>(null)

async function scaricaPdf() {
  if (!scheda.value) return
  pdfInCorso.value = true
  errorePdf.value = null
  try {
    const risposta = await raw<Blob>(`/api/workout-plans/${scheda.value.id}/pdf`, {
      responseType: 'blob',
      timeout: 30_000,
    })
    const url = URL.createObjectURL(risposta._data as Blob)
    const link = document.createElement('a')
    link.href = url
    link.download = nomeFilePdf(scheda.value.name)
    link.click()
    // Si libera la memoria dopo che il browser ha preso in carico il file.
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  catch (err) {
    errorePdf.value = (err as Error).message
  }
  finally {
    pdfInCorso.value = false
  }
}

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const data = (iso: string | null) => (iso ? formatoData.format(new Date(iso)) : '')
</script>

<template>
  <div class="space-y-4">
    <StatoCaricamento v-if="caricamento" :righe="4" />

    <StatoVuoto
      v-else-if="nonDisponibile"
      icona="i-lucide-lock"
      titolo="Scheda non disponibile"
      descrizione="Questa scheda non esiste più oppure non è tra le tue."
    >
      <UButton to="/scheda" icon="i-lucide-arrow-left">
        Vai alla tua scheda
      </UButton>
    </StatoVuoto>

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else>
      <StatoVuoto
        v-if="!scheda"
        icona="i-lucide-clipboard-list"
        titolo="Non hai ancora una scheda attiva"
        descrizione="Quando il tuo trainer te ne preparerà una, la troverai qui."
      />

      <template v-else>
        <UAlert
          v-if="scheda.status === 'archived'"
          color="neutral"
          variant="subtle"
          icon="i-lucide-archive"
          title="Stai guardando una scheda archiviata"
          :description="scheda.archived_at ? `Archiviata il ${data(scheda.archived_at)}.` : undefined"
        >
          <template v-if="schedaAttiva(elenco)" #actions>
            <UButton to="/scheda" size="sm" variant="outline" color="neutral">
              Vai alla scheda attiva
            </UButton>
          </template>
        </UAlert>

        <UPageCard>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 space-y-1">
              <h2 class="text-xl font-semibold text-highlighted">{{ scheda.name }}</h2>
              <p v-if="scheda.description" class="text-sm text-muted">{{ scheda.description }}</p>
              <p class="text-xs text-dimmed">Creata il {{ data(scheda.created_at) }}</p>
            </div>
            <UButton
              icon="i-lucide-file-down"
              variant="subtle"
              :loading="pdfInCorso"
              class="shrink-0 self-start"
              @click="scaricaPdf"
            >
              Scarica PDF
            </UButton>
          </div>
          <UAlert
            v-if="errorePdf"
            class="mt-3"
            color="error"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Download non riuscito"
            :description="errorePdf"
          />
        </UPageCard>

        <StatoVuoto
          v-if="sessioni.length === 0"
          icona="i-lucide-calendar-x"
          titolo="La scheda non ha ancora sessioni"
          descrizione="Il tuo trainer non ha ancora inserito gli allenamenti in questa scheda."
        />

        <template v-else>
          <!-- Una sessione per pulsante; sul telefono scorrono in orizzontale. -->
          <div class="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Sessioni della scheda">
            <UButton
              v-for="(s, i) in sessioni"
              :key="s.id"
              role="tab"
              :aria-selected="i === indiceScelto"
              :variant="i === indiceScelto ? 'solid' : 'outline'"
              class="shrink-0"
              @click="indiceScelto = i"
            >
              <span class="flex flex-col items-start leading-tight">
                <span class="font-semibold">{{ etichettaSessione(s, i) }}</span>
                <span v-if="nomeGiorno(s.suggested_day)" class="text-xs opacity-80">{{ nomeGiorno(s.suggested_day) }}</span>
              </span>
            </UButton>
          </div>

          <section v-if="sessione" class="space-y-3" :aria-label="etichettaSessione(sessione, indiceScelto)">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <h3 class="text-lg font-semibold text-highlighted">
                  {{ etichettaSessione(sessione, indiceScelto) }}
                </h3>
                <UBadge
                  v-if="inUso && indiceScelto === suggerita.indice && quando(suggerita.fraGiorni)"
                  :color="suggerita.fraGiorni === 0 ? 'primary' : 'neutral'"
                  variant="subtle"
                >
                  {{ quando(suggerita.fraGiorni) }}
                </UBadge>
              </div>
              <span v-if="inUso" class="text-sm text-muted" aria-live="polite">
                {{ quantiFatti }} di {{ esercizi.length }} fatti
              </span>
            </div>

            <UPageCard
              v-for="(e, i) in esercizi"
              :key="e.id"
              :class="fatti.has(e.id) ? 'opacity-60' : ''"
            >
              <div class="flex gap-3">
                <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {{ i + 1 }}
                </span>
                <div class="min-w-0 flex-1 space-y-1">
                  <ULink
                    v-if="e.mt_exercises"
                    :to="`/esercizi/${e.exercise_id}`"
                    class="font-medium text-highlighted hover:text-primary"
                    :class="fatti.has(e.id) ? 'line-through' : ''"
                  >
                    {{ e.mt_exercises.name }}
                  </ULink>
                  <p v-else class="font-medium text-muted">Esercizio non più in libreria</p>

                  <p class="text-2xl font-semibold text-highlighted">
                    {{ e.sets }} <span class="text-base font-normal text-muted">×</span> {{ e.reps }}
                  </p>
                  <p v-if="formattaRecupero(e.rest_seconds)" class="flex items-center gap-1 text-sm text-muted">
                    <UIcon name="i-lucide-timer" class="size-4" />
                    Recupero {{ formattaRecupero(e.rest_seconds) }}
                  </p>
                  <p v-if="e.notes" class="text-sm text-muted italic">{{ e.notes }}</p>
                  <!-- Registra nel diario con l'esercizio già scelto e collegato a
                       questa riga della scheda; dopo il salvataggio si torna qui. -->
                  <UButton
                    v-if="inUso && e.mt_exercises"
                    :to="{ path: '/diario/nuovo', query: { esercizio: e.exercise_id, rigaScheda: e.id, scheda: scheda.id, da: 'scheda' } }"
                    size="sm"
                    variant="soft"
                    icon="i-lucide-notebook-pen"
                    class="mt-1"
                  >
                    Registra
                  </UButton>
                </div>
                <UCheckbox
                  v-if="inUso"
                  :model-value="fatti.has(e.id)"
                  size="xl"
                  class="shrink-0 self-center"
                  :aria-label="`Segna ${e.mt_exercises?.name ?? 'esercizio'} come fatto`"
                  @update:model-value="alternaFatto(e.id)"
                />
              </div>
            </UPageCard>
          </section>
        </template>
      </template>

      <UPageCard v-if="archiviate.length" title="Schede precedenti" icon="i-lucide-archive">
        <ul class="divide-y divide-default">
          <li v-for="a in archiviate" :key="a.id">
            <ULink :to="`/scheda?scheda=${a.id}`" class="flex items-center justify-between gap-3 py-2 text-sm hover:text-primary">
              <span class="font-medium">{{ a.name }}</span>
              <span class="shrink-0 text-muted">{{ a.archived_at ? `fino al ${data(a.archived_at)}` : '' }}</span>
            </ULink>
          </li>
        </ul>
      </UPageCard>
    </template>
  </div>
</template>
