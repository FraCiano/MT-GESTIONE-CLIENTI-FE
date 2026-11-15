<script setup lang="ts">
import type { ClienteRiga, FiltroStato, PaginaUtenti } from '~/types/cliente'
import { nomeCompleto, parametriStato, statiCliente } from '~/types/cliente'

definePageMeta({ layout: 'app', titolo: 'Clienti' })

/**
 * L'elenco dei clienti, per amministratore e collaboratore. Il collaboratore
 * vede solo quelli che segue: lo decide il backend, non questa pagina.
 *
 * Ricerca, stato e pagina vivono nell'indirizzo, come per gli esercizi:
 * tornando da un cliente si ritrova l'elenco com'era. La ricerca la fa il
 * backend, perché l'elenco è paginato: filtrare nel browser cercherebbe solo
 * nella pagina caricata.
 */
const route = useRoute()
const router = useRouter()
const { api } = useApi()
const user = useUserStore()

const PER_PAGINA = 20
const leggi = (n: string) => { const v = route.query[n]; return (Array.isArray(v) ? v[0] : v) ?? '' }

const testo = ref(leggi('q'))
const stato = ref<FiltroStato>((['tutti', 'attivi', 'sospesi'] as const).find(s => s === leggi('stato')) ?? 'tutti')
const pagina = ref(Math.max(1, Number.parseInt(leggi('pagina'), 10) || 1))

const risultato = ref<PaginaUtenti | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
// Per l'amministratore: chi è il collaboratore di ogni cliente.
const collaboratori = ref<Map<string, string>>(new Map())

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const parametri = new URLSearchParams({
      role: 'CLIENTE',
      page: String(pagina.value),
      pageSize: String(PER_PAGINA),
      ...(testo.value.trim() && { search: testo.value.trim() }),
      ...parametriStato(stato.value),
    })
    risultato.value = await api<PaginaUtenti>(`/api/users?${parametri}`)
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

async function caricaCollaboratori() {
  if (!user.isAdmin) return
  try {
    const r = await api<PaginaUtenti>('/api/users?role=COLLABORATOR&pageSize=100')
    collaboratori.value = new Map(r.users.map(c => [c.id, nomeCompleto(c)]))
  }
  catch { /* è un'informazione in più: senza, l'elenco funziona lo stesso */ }
}

onMounted(() => { carica(); caricaCollaboratori() })

// La ricerca parte dopo una breve pausa nella digitazione, non a ogni tasto.
let attesa: ReturnType<typeof setTimeout> | undefined
watch(testo, () => {
  clearTimeout(attesa)
  attesa = setTimeout(() => { pagina.value = 1; aggiornaIndirizzo(); carica() }, 300)
})
watch(stato, () => { pagina.value = 1; aggiornaIndirizzo(); carica() })
watch(pagina, () => { aggiornaIndirizzo(); carica() })
onBeforeUnmount(() => clearTimeout(attesa))

function aggiornaIndirizzo() {
  router.replace({ query: {
    ...(testo.value.trim() && { q: testo.value.trim() }),
    ...(stato.value !== 'tutti' && { stato: stato.value }),
    ...(pagina.value > 1 && { pagina: String(pagina.value) }),
  } })
}

const opzioniStato = [
  { label: 'Tutti gli stati', value: 'tutti' },
  { label: 'Attivi', value: 'attivi' },
  { label: 'Sospesi', value: 'sospesi' },
]

const clienti = computed<ClienteRiga[]>(() => risultato.value?.users ?? [])
const filtriAttivi = computed(() => Boolean(testo.value.trim()) || stato.value !== 'tutti')
const formatoData = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })

/** Il nome del collaboratore che segue il cliente (riga visibile solo all'amministratore). */
function collaboratoreDi(c: ClienteRiga): string | null {
  return c.collaborator_id ? collaboratori.value.get(c.collaborator_id) ?? null : null
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row">
      <UInput
        v-model="testo"
        icon="i-lucide-search"
        placeholder="Cerca per nome o cognome"
        class="w-full sm:flex-1"
        aria-label="Cerca un cliente"
      />
      <USelect v-model="stato" :items="opzioniStato" class="w-full sm:w-48" aria-label="Filtra per stato" />
    </div>

    <p v-if="risultato && !errore" class="text-sm text-muted" aria-live="polite">
      {{ risultato.total }} {{ risultato.total === 1 ? 'cliente' : 'clienti' }}
      <template v-if="user.isCollaborator"> che segui</template>
    </p>

    <StatoCaricamento v-if="caricamento && !risultato" :righe="5" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <StatoVuoto
      v-else-if="clienti.length === 0 && !filtriAttivi"
      icona="i-lucide-users"
      titolo="Nessun cliente"
      :descrizione="user.isCollaborator ? 'Non ti è ancora stato assegnato nessun cliente. Lo fa l\'amministratore.' : 'Quando qualcuno si registrerà, lo troverai qui.'"
    />

    <StatoVuoto
      v-else-if="clienti.length === 0"
      icona="i-lucide-search-x"
      titolo="Nessun cliente corrisponde"
      descrizione="Prova con un altro nome, oppure togli il filtro di stato."
    >
      <UButton icon="i-lucide-filter-x" @click="testo = ''; stato = 'tutti'">Azzera i filtri</UButton>
    </StatoVuoto>

    <template v-else>
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" :class="caricamento ? 'opacity-60' : ''">
        <UPageCard
          v-for="c in clienti"
          :key="c.id"
          :to="`/clienti/${c.id}`"
          class="transition-colors hover:border-primary/50"
        >
          <div class="flex items-start gap-3">
            <UAvatar :alt="nomeCompleto(c)" />
            <div class="min-w-0 flex-1 space-y-1">
              <p class="truncate font-medium text-highlighted">{{ nomeCompleto(c) }}</p>
              <div class="flex flex-wrap gap-1.5">
                <UBadge v-for="s in statiCliente(c)" :key="s.label" :color="s.color" variant="subtle" size="sm">{{ s.label }}</UBadge>
              </div>
              <p class="text-xs text-muted">
                Iscritto da {{ formatoData.format(new Date(c.created_at)) }}
                <template v-if="user.isAdmin">
                  · {{ collaboratoreDi(c) ? `seguito da ${collaboratoreDi(c)}` : 'nessun collaboratore' }}
                </template>
              </p>
            </div>
          </div>
        </UPageCard>
      </div>

      <div v-if="risultato && risultato.totalPages > 1" class="flex justify-center">
        <UPagination v-model:page="pagina" :total="risultato.total" :items-per-page="PER_PAGINA" />
      </div>
    </template>
  </div>
</template>
