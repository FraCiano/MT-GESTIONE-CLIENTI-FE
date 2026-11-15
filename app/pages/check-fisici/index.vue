<script setup lang="ts">
import type { CheckFisico } from '~/types/misurazione'
import { CAMPI_MISURA, coloreVariazione, numeroIt, variazioneIt } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Le mie misurazioni' })

/**
 * Elenco delle misurazioni del cliente collegato.
 *
 * Nota sul backend: GET /api/physical-checks accetta un clientId, ma per un
 * CLIENTE quel parametro viene ignorato e vengono restituiti i propri dati.
 * Lo passiamo comunque, così la stessa pagina funzionerà anche quando un
 * amministratore la aprirà sui dati di un cliente.
 */
const { api } = useApi()
const user = useUserStore()

const checks = ref<CheckFisico[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const id = user.profile?.id
    const dati = await api<CheckFisico[]>(
      `/api/physical-checks${id ? `?clientId=${id}` : ''}`,
    )
    // L'ordinamento non è garantito dall'API: si ordina qui, dalla più
    // recente alla più vecchia.
    checks.value = [...dati].sort((a, b) =>
      new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime())
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(() => {
  carica()
  // L'obiettivo decide come va letta la variazione di peso.
  user.caricaObiettivo()
})

const formatoData = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric', month: 'long', year: 'numeric',
})

function dataLeggibile(iso: string) {
  return formatoData.format(new Date(iso))
}

/** Differenza di peso rispetto alla misurazione precedente. */
function variazionePeso(indice: number): number | null {
  const corrente = checks.value[indice]?.weight
  const precedente = checks.value[indice + 1]?.weight
  if (corrente == null || precedente == null) return null
  return Number((corrente - precedente).toFixed(1))
}

/** Le circonferenze valorizzate, per mostrare solo quelle compilate. */
function circonferenze(c: CheckFisico) {
  // Il peso resta fuori: ha una riga tutta sua, sopra, con la sua variazione.
  return CAMPI_MISURA
    .filter(campo => campo.chiave !== 'weight' && c[campo.chiave] != null)
    .map(campo => ({ label: campo.breve, valore: c[campo.chiave] as number }))
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-muted">
        <template v-if="!caricamento && !errore">
          {{ checks.length }}
          {{ checks.length === 1 ? 'misurazione registrata' : 'misurazioni registrate' }}
        </template>
      </p>
      <UButton to="/check-fisici/nuovo" icon="i-lucide-plus" class="shrink-0">
        Nuova misurazione
      </UButton>
    </div>

    <StatoCaricamento v-if="caricamento" :righe="3" />

    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <StatoVuoto
      v-else-if="checks.length === 0"
      icona="i-lucide-ruler"
      titolo="Nessuna misurazione registrata"
      descrizione="Registra la prima per iniziare a seguire i tuoi progressi nel tempo."
    >
      <UButton to="/check-fisici/nuovo" icon="i-lucide-plus">
        Registra la prima
      </UButton>
    </StatoVuoto>

    <div v-else class="space-y-3">
      <UPageCard
        v-for="(c, i) in checks"
        :key="c.id"
        :to="`/check-fisici/${c.id}`"
        class="transition-colors hover:border-primary/50"
      >
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium text-highlighted">{{ dataLeggibile(c.recorded_at) }}</p>

            <div v-if="c.weight != null" class="flex items-center gap-2">
              <span class="text-lg font-semibold text-primary">{{ numeroIt(c.weight) }} kg</span>
              <UBadge
                v-if="variazionePeso(i) !== null"
                :color="coloreVariazione('weight', variazionePeso(i), user.obiettivo)"
                variant="subtle"
                size="sm"
              >
                {{ variazioneIt(variazionePeso(i)!) }} kg
              </UBadge>
            </div>
          </div>

          <div v-if="circonferenze(c).length" class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span v-for="m in circonferenze(c)" :key="m.label">
              {{ m.label }} <span class="font-medium text-highlighted">{{ numeroIt(m.valore) }} cm</span>
            </span>
          </div>

          <p v-if="c.notes" class="text-sm text-muted italic">{{ c.notes }}</p>
        </div>
      </UPageCard>
    </div>
  </div>
</template>
