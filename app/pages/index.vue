<script setup lang="ts">
import type { SchedaCompleta, SchedaRiepilogo } from '~/types/scheda'
import type { Appuntamento } from '~/types/appuntamento'
import type { PianoCompleto, PianoRiepilogo } from '~/types/nutrizione'
import type { CheckFisico } from '~/types/misurazione'
import type { VoceDiario } from '~/types/diario'
import type { Esercizio } from '~/types/esercizio'
import { etichettaSessione, nomeGiorno, ordinaScheda, quando, schedaAttiva, sessioneSuggerita } from '~/types/scheda'
import { dividi, etichettaTipo, iconaTipo, ora, quandoRelativo } from '~/types/appuntamento'
import { etichettaPasto, iconaPasto, intero, ordinaPiano, pianoAttivo, prossimoPasto, totali } from '~/types/nutrizione'
import { coloreVariazione, numeroIt, variazioneIt } from '~/types/misurazione'
import { ordinaVoci, riassuntoVoce } from '~/types/diario'
import { allenamentoInPresenza, giornoFra, saluto, stessoGiorno } from '~/types/home'

definePageMeta({ layout: 'app', titolo: 'Home' })

/**
 * La home. Per il cliente, i riepiloghi di tutte le sezioni: prossimo
 * allenamento (con l'eventuale appuntamento in presenza quel giorno),
 * prossimo appuntamento, prossimo pasto in base all'ora, ultima misurazione,
 * ultimo allenamento registrato.
 *
 * Ogni riquadro carica da sé: se una fonte non risponde, il suo riquadro lo
 * dice e gli altri si vedono lo stesso. Il saluto è un h2: l'h1 della pagina
 * è il titolo nella barra del layout.
 */
const user = useUserStore()
const { api } = useApi()
const adesso = ref(new Date())

type Riquadro<T> = { caricamento: boolean, errore: boolean, dati: T | null }
const nuovo = <T>(): Riquadro<T> => ({ caricamento: true, errore: false, dati: null })

const scheda = reactive(nuovo<SchedaCompleta>())
const appuntamenti = reactive(nuovo<Appuntamento[]>())
const nutrizione = reactive(nuovo<PianoCompleto>())
const misure = reactive(nuovo<CheckFisico[]>())
const diario = reactive(nuovo<{ voci: VoceDiario[], libreria: Esercizio[] }>())

async function riempi<T>(r: Riquadro<T>, carica: () => Promise<T | null>) {
  r.caricamento = true
  r.errore = false
  try { r.dati = await carica() }
  catch { r.errore = true }
  finally { r.caricamento = false }
}

function caricaTutto() {
  adesso.value = new Date()
  riempi(scheda, async () => {
    const id = schedaAttiva(await api<SchedaRiepilogo[]>('/api/workout-plans'))?.id
    return id ? ordinaScheda(await api<SchedaCompleta>(`/api/workout-plans/${id}`)) : null
  })
  riempi(appuntamenti, () => api<Appuntamento[]>('/api/appuntamenti'))
  riempi(nutrizione, async () => {
    const id = pianoAttivo(await api<PianoRiepilogo[]>('/api/nutrition-plans'))?.id
    return id ? ordinaPiano(await api<PianoCompleto>(`/api/nutrition-plans/${id}`)) : null
  })
  riempi(misure, () => api<CheckFisico[]>('/api/physical-checks'))
  riempi(diario, async () => {
    const [voci, libreria] = await Promise.all([api<VoceDiario[]>('/api/workout-logs'), api<Esercizio[]>('/api/exercises')])
    return { voci, libreria }
  })
}

// ── Gestione: agenda e clienti ──────────────────────────────
const agenda = useAgenda()

onMounted(() => {
  if (user.isClient) {
    user.verificaProfiloCompleto()
    user.caricaObiettivo()
    caricaTutto()
  }
  else {
    agenda.carica()
  }
})

/** Gli appuntamenti di oggi non ancora finiti; se non ce ne sono, il prossimo. */
const agendaOggi = computed(() => {
  const { inProgramma } = dividi(agenda.appuntamenti.value, adesso.value)
  const oggi = inProgramma.filter(a => stessoGiorno(new Date(a.scheduled_at), adesso.value))
  return { oggi, prossimo: oggi.length ? null : inProgramma[0] ?? null }
})
const senzaCollaboratore = computed(() => agenda.righeClienti.value.filter(c => !c.collaborator_id))

// Il richiamo all'onboarding riguarda solo il cliente: il criterio è
// l'altezza, che un amministratore non ha.
const mostraRichiamo = computed(() => user.isClient && user.profiloCompleto === false)

// ── Prossimo allenamento ────────────────────────────────────
const allenamento = computed(() => {
  const s = scheda.dati
  if (!s || s.mt_workout_sessions.length === 0) return null
  const sug = sessioneSuggerita(s.mt_workout_sessions, adesso.value)
  const sessione = s.mt_workout_sessions[sug.indice]!
  const inPresenza = sug.fraGiorni === null || !appuntamenti.dati
    ? null
    : allenamentoInPresenza(appuntamenti.dati, giornoFra(adesso.value, sug.fraGiorni), adesso.value)
  return {
    etichetta: etichettaSessione(sessione, sug.indice),
    giorno: nomeGiorno(sessione.suggested_day),
    quando: quando(sug.fraGiorni),
    esercizi: sessione.mt_workout_session_exercises.length,
    inPresenza,
  }
})

const prossimoAppuntamento = computed(() =>
  appuntamenti.dati ? dividi(appuntamenti.dati, adesso.value).inProgramma[0] ?? null : null)

// ── Prossimo pasto ──────────────────────────────────────────
const pasto = computed(() => {
  const p = nutrizione.dati
  if (!p) return null
  const id = prossimoPasto(p.mt_nutrition_meals, adesso.value)
  const trovato = p.mt_nutrition_meals.find(m => m.id === id)
  if (!trovato) return { finito: true as const }
  const alimenti = trovato.mt_nutrition_meal_items
  return {
    finito: false as const,
    tipo: trovato.meal_type,
    calorie: totali(alimenti).calorie,
    elenco: alimenti.slice(0, 3).map(a => a.food_name).join(', ') + (alimenti.length > 3 ? '…' : ''),
  }
})

// ── Ultima misurazione ──────────────────────────────────────
const misura = computed(() => {
  const l = [...(misure.dati ?? [])].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))
  const ultima = l[0]
  if (!ultima) return null
  const precedente = l.slice(1).find(c => c.weight !== null && c.recorded_at < ultima.recorded_at) ?? null
  const variazione = ultima.weight !== null && precedente?.weight != null ? Number((ultima.weight - precedente.weight).toFixed(1)) : null
  return { ultima, variazione }
})

// ── Ultimo allenamento registrato ───────────────────────────
const ultimoAllenamento = computed(() => {
  const d = diario.dati
  const v = d ? ordinaVoci(d.voci)[0] : undefined
  if (!d || !v) return null
  return { voce: v, nome: d.libreria.find(e => e.id === v.exercise_id)?.name ?? 'Esercizio' }
})

const formatoData = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
const giorno = (iso: string) => formatoData.format(new Date(iso))

const scorciatoieGestione = [
  { label: 'Clienti', descrizione: 'Anagrafiche, schede e progressi', icona: 'i-lucide-users', to: '/clienti' },
  { label: 'Agenda', descrizione: 'Appuntamenti in programma', icona: 'i-lucide-calendar-days', to: '/agenda' },
  { label: 'Esercizi', descrizione: 'La libreria completa', icona: 'i-lucide-dumbbell', to: '/esercizi' },
]
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="text-2xl font-semibold text-highlighted">
        {{ saluto(adesso) }}{{ user.profile?.fullName ? `, ${user.profile.fullName.split(' ')[0]}` : '' }}
      </h2>
      <p class="text-sm text-muted first-letter:uppercase">{{ formatoData.format(adesso) }}</p>
    </div>

    <!-- Richiamo a completare il profilo: resta finché l'onboarding non è fatto. -->
    <UPageCard v-if="mostraRichiamo">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <UIcon name="i-lucide-user-round-pen" class="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <p class="font-medium text-highlighted">Completa il tuo profilo</p>
            <p class="mt-1 text-sm text-muted">
              Bastano pochi minuti. Servono al tuo personal trainer per costruire un programma su misura per te.
            </p>
          </div>
        </div>
        <UButton to="/onboarding" trailing-icon="i-lucide-arrow-right" class="shrink-0">Inizia</UButton>
      </div>
    </UPageCard>

    <!-- ═══ Cliente ═══ -->
    <template v-if="user.isClient">
      <!-- Prossimo allenamento: il riquadro principale, a tutta larghezza. -->
      <UPageCard to="/scheda" class="border-primary/40 transition-colors hover:border-primary">
        <div class="space-y-2" aria-live="polite">
          <p class="flex items-center gap-2 text-sm font-medium text-muted">
            <UIcon name="i-lucide-clipboard-list" class="size-4 text-primary" /> Prossimo allenamento
          </p>
          <USkeleton v-if="scheda.caricamento" class="h-12 w-2/3" />
          <p v-else-if="scheda.errore" class="text-sm text-muted">Non è stato possibile caricare la scheda.</p>
          <p v-else-if="!allenamento" class="text-sm text-muted">Non hai ancora una scheda attiva.</p>
          <template v-else>
            <p class="text-2xl font-semibold text-highlighted">
              <template v-if="allenamento.quando">{{ allenamento.quando }}: </template>{{ allenamento.etichetta }}
            </p>
            <p class="text-sm text-muted">
              <template v-if="allenamento.giorno">{{ allenamento.giorno }} · </template>{{ allenamento.esercizi }} {{ allenamento.esercizi === 1 ? 'esercizio' : 'esercizi' }}
            </p>
            <UBadge v-if="allenamento.inPresenza" variant="subtle" icon="i-lucide-user-check">
              In presenza con il trainer alle {{ ora(allenamento.inPresenza.scheduled_at) }}
            </UBadge>
          </template>
        </div>
      </UPageCard>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UPageCard to="/appuntamenti" class="transition-colors hover:border-primary/50">
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm font-medium text-muted">
              <UIcon name="i-lucide-calendar-days" class="size-4 text-primary" /> Prossimo appuntamento
            </p>
            <USkeleton v-if="appuntamenti.caricamento" class="h-10 w-3/4" />
            <p v-else-if="appuntamenti.errore" class="text-sm text-muted">Non disponibile al momento.</p>
            <p v-else-if="!prossimoAppuntamento" class="text-sm text-muted">Nessun appuntamento in programma.</p>
            <template v-else>
              <p class="text-lg font-semibold text-highlighted">{{ quandoRelativo(prossimoAppuntamento, adesso) }}</p>
              <p class="flex items-center gap-1.5 text-sm">
                <UIcon :name="iconaTipo(prossimoAppuntamento.appointment_type)" class="size-4 text-muted" />
                {{ etichettaTipo(prossimoAppuntamento) }}
              </p>
            </template>
          </div>
        </UPageCard>

        <UPageCard to="/nutrizione" class="transition-colors hover:border-primary/50">
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm font-medium text-muted">
              <UIcon name="i-lucide-apple" class="size-4 text-primary" /> Prossimo pasto
            </p>
            <USkeleton v-if="nutrizione.caricamento" class="h-10 w-3/4" />
            <p v-else-if="nutrizione.errore" class="text-sm text-muted">Non disponibile al momento.</p>
            <p v-else-if="!pasto" class="text-sm text-muted">Non hai ancora un piano alimentare.</p>
            <p v-else-if="pasto.finito" class="text-sm text-muted">Per oggi hai finito: domani si riparte dalla colazione.</p>
            <template v-else>
              <p class="flex items-center gap-2 text-lg font-semibold text-highlighted">
                <UIcon :name="iconaPasto(pasto.tipo)" class="size-5 text-muted" />
                {{ etichettaPasto(pasto.tipo) }}
                <span class="text-sm font-normal text-muted">{{ intero(pasto.calorie) }} kcal</span>
              </p>
              <p class="line-clamp-1 text-sm text-muted">{{ pasto.elenco }}</p>
            </template>
          </div>
        </UPageCard>

        <UPageCard to="/check-fisici" class="transition-colors hover:border-primary/50">
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm font-medium text-muted">
              <UIcon name="i-lucide-ruler" class="size-4 text-primary" /> Ultima misurazione
            </p>
            <USkeleton v-if="misure.caricamento" class="h-10 w-3/4" />
            <p v-else-if="misure.errore" class="text-sm text-muted">Non disponibile al momento.</p>
            <p v-else-if="!misura" class="text-sm text-muted">Nessuna misurazione: registra la prima.</p>
            <template v-else>
              <p class="flex items-center gap-2 text-lg font-semibold text-highlighted">
                {{ misura.ultima.weight !== null ? `${numeroIt(misura.ultima.weight)} kg` : 'Senza peso' }}
                <UBadge
                  v-if="misura.variazione !== null"
                  :color="coloreVariazione('weight', misura.variazione, user.obiettivo)"
                  variant="subtle"
                  size="sm"
                >
                  {{ variazioneIt(misura.variazione) }} kg
                </UBadge>
              </p>
              <p class="text-sm text-muted first-letter:uppercase">{{ giorno(misura.ultima.recorded_at) }}</p>
            </template>
          </div>
        </UPageCard>

        <UPageCard to="/diario" class="transition-colors hover:border-primary/50">
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm font-medium text-muted">
              <UIcon name="i-lucide-notebook-pen" class="size-4 text-primary" /> Ultimo allenamento registrato
            </p>
            <USkeleton v-if="diario.caricamento" class="h-10 w-3/4" />
            <p v-else-if="diario.errore" class="text-sm text-muted">Non disponibile al momento.</p>
            <p v-else-if="!ultimoAllenamento" class="text-sm text-muted">Il diario è vuoto: registra il primo allenamento.</p>
            <template v-else>
              <p class="text-lg font-semibold text-highlighted">{{ riassuntoVoce(ultimoAllenamento.voce) }}</p>
              <p class="text-sm text-muted">
                {{ ultimoAllenamento.nome }} · <span class="first-letter:uppercase">{{ giorno(ultimoAllenamento.voce.logged_at) }}</span>
              </p>
            </template>
          </div>
        </UPageCard>
      </div>
    </template>

    <!-- ═══ Amministratore e collaboratore ═══ -->
    <template v-else>
      <StatoCaricamento v-if="agenda.caricamento.value" :righe="2" />
      <StatoErrore v-else-if="agenda.errore.value" :messaggio="agenda.errore.value" @riprova="agenda.carica" />
      <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <UPageCard to="/agenda" class="transition-colors hover:border-primary/50 lg:col-span-2">
          <div class="space-y-2">
            <p class="flex items-center gap-2 text-sm font-medium text-muted"><UIcon name="i-lucide-calendar-days" class="size-4 text-primary" /> Oggi in agenda</p>
            <ul v-if="agendaOggi.oggi.length" class="divide-y divide-default">
              <li v-for="a in agendaOggi.oggi" :key="a.id" class="flex items-center gap-3 py-1.5">
                <span class="w-12 shrink-0 font-semibold text-highlighted">{{ ora(a.scheduled_at) }}</span>
                <span class="min-w-0 flex-1 truncate">{{ agenda.nomi.value.get(a.client_id) ?? 'Cliente' }}</span>
                <span class="shrink-0 text-sm text-muted">{{ etichettaTipo(a) }}</span>
              </li>
            </ul>
            <template v-else>
              <p class="text-sm text-muted">Nessun appuntamento oggi.</p>
              <p v-if="agendaOggi.prossimo" class="text-sm">
                Il prossimo: <span class="font-medium text-highlighted">{{ agenda.nomi.value.get(agendaOggi.prossimo.client_id) ?? 'Cliente' }}</span>,
                {{ quandoRelativo(agendaOggi.prossimo, adesso).toLowerCase() }}
              </p>
            </template>
          </div>
        </UPageCard>
        <UPageCard to="/clienti" class="transition-colors hover:border-primary/50">
          <div class="space-y-1.5">
            <p class="flex items-center gap-2 text-sm font-medium text-muted"><UIcon name="i-lucide-users" class="size-4 text-primary" /> {{ user.isAdmin ? 'Clienti' : 'I tuoi clienti' }}</p>
            <p class="text-2xl font-semibold text-highlighted">{{ agenda.righeClienti.value.length }}</p>
            <p v-if="user.isAdmin && senzaCollaboratore.length" class="text-sm text-warning">
              {{ senzaCollaboratore.length }} senza collaboratore
            </p>
          </div>
        </UPageCard>
      </div>
    </template>

    <div v-if="!user.isClient" class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <UPageCard v-for="s in scorciatoieGestione" :key="s.to" :to="s.to" class="transition-colors hover:border-primary/50">
        <div class="flex items-start gap-3">
          <UIcon :name="s.icona" class="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <p class="font-medium text-highlighted">{{ s.label }}</p>
            <p class="mt-1 text-sm text-muted">{{ s.descrizione }}</p>
          </div>
        </div>
      </UPageCard>
    </div>
  </div>
</template>
