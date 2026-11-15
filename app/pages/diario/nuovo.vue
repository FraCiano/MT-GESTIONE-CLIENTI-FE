<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { VoceDiario } from '~/types/diario'

definePageMeta({ layout: 'app', titolo: 'Registra allenamento' })

/**
 * Registra un esercizio eseguito.
 *
 * Si può arrivare in due modi:
 *  - dal diario: si sceglie l'esercizio;
 *  - dalla scheda, con ?esercizio=…&rigaScheda=…&scheda=…&da=scheda: l'esercizio
 *    è già scelto, la voce resta collegata alla riga della scheda, e dopo il
 *    salvataggio si torna alla scheda per l'esercizio successivo.
 *
 * Sicurezza: "da" si confronta con un valore fisso e non si usa MAI come
 * destinazione. Usarlo così com'è permetterebbe a un link costruito ad arte di
 * mandare l'utente su un sito esterno dopo il salvataggio (open redirect).
 */
const route = useRoute()
const { api } = useApi()
const user = useUserStore()

const libreria = ref<Esercizio[]>([])
const caricamento = ref(true)
const errore = ref<string | null>(null)

const leggi = (nome: string) => {
  const v = route.query[nome]
  return (Array.isArray(v) ? v[0] : v) || null
}

const dallaScheda = leggi('da') === 'scheda'
// L'esercizio indicato nell'indirizzo vale solo se esiste in libreria.
const esercizioRichiesto = computed(() => {
  const id = leggi('esercizio')
  return id && libreria.value.some(e => e.id === id) ? id : null
})

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    libreria.value = await api<Esercizio[]>('/api/exercises')
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const inCorso = ref(false)
const erroreSalvataggio = ref<string | null>(null)

async function salva(corpo: Record<string, string | number | null>) {
  if (!user.profile) return
  inCorso.value = true
  erroreSalvataggio.value = null
  try {
    // I collegamenti alla scheda valgono solo se l'esercizio è ancora quello
    // arrivato dalla scheda: se l'utente lo cambia, la riga non corrisponde più.
    const collegataAllaScheda = dallaScheda && corpo.exercise_id === esercizioRichiesto.value
    const creata = await api<VoceDiario>('/api/workout-logs', {
      method: 'POST',
      body: {
        client_id: user.profile.id,
        ...corpo,
        ...(collegataAllaScheda && {
          session_exercise_id: leggi('rigaScheda'),
          workout_plan_id: leggi('scheda'),
        }),
      },
    })
    await navigateTo(dallaScheda ? '/scheda' : `/diario/esercizio/${creata.exercise_id}`)
  }
  catch (err) {
    erroreSalvataggio.value = (err as Error).message
  }
  finally {
    inCorso.value = false
  }
}

function annulla() {
  navigateTo(dallaScheda ? '/scheda' : '/diario')
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4">
    <UButton
      :to="dallaScheda ? '/scheda' : '/diario'"
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
    >
      {{ dallaScheda ? 'Torna alla scheda' : 'Diario' }}
    </UButton>

    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <!-- Montato solo a libreria caricata: l'esercizio iniziale va scelto fra
         quelli esistenti. -->
    <FormVoceDiario
      v-else
      :libreria="libreria"
      :esercizio-iniziale="esercizioRichiesto"
      :in-corso="inCorso"
      :errore="erroreSalvataggio"
      @salva="salva"
      @annulla="annulla"
    />
  </div>
</template>
