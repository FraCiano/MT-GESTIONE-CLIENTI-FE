<script setup lang="ts">
import type { NuxtError } from '#app'
import { it } from '@nuxt/ui/locale'

/**
 * La pagina d'errore dell'applicazione, al posto di quella predefinita di
 * Nuxt, che era in inglese e presentava un 403 come "Internal Server Error".
 * Un titolo per caso, il messaggio quando è utile, e la strada per tornare.
 * Non mostra mai dettagli tecnici (stack, percorsi interni).
 */
const props = defineProps<{ error: NuxtError }>()

const testi: Record<number, { titolo: string, descrizione: string, icona: string }> = {
  403: { titolo: 'Sezione non accessibile', descrizione: 'Questa pagina non è prevista per il tuo ruolo.', icona: 'i-lucide-lock' },
  404: { titolo: 'Pagina non trovata', descrizione: 'L\'indirizzo potrebbe essere sbagliato, oppure la pagina non esiste più.', icona: 'i-lucide-map-pin-off' },
}
const codice = computed(() => props.error.statusCode ?? 500)
const testo = computed(() => testi[codice.value] ?? {
  titolo: 'Qualcosa è andato storto',
  descrizione: 'Riprova fra poco. Se il problema continua, avvisa il tuo trainer.',
  icona: 'i-lucide-triangle-alert',
})
// Il messaggio del middleware per il 403 è già scritto per le persone; quelli
// di sistema ("Page not found: /…") no, e non si mostrano.
const messaggio = computed(() => (codice.value === 403 && props.error.message && !/server error/i.test(props.error.message) ? props.error.message : null))
</script>

<template>
  <UApp :locale="it">
    <main class="flex min-h-svh items-center justify-center bg-default p-4">
      <UPageCard class="w-full max-w-md text-center">
        <div class="space-y-4">
          <UIcon :name="testo.icona" class="mx-auto size-10 text-primary" />
          <p class="text-sm font-medium text-muted">Errore {{ codice }}</p>
          <h1 class="text-xl font-semibold text-highlighted">{{ testo.titolo }}</h1>
          <p class="text-sm text-muted">{{ messaggio ?? testo.descrizione }}</p>
          <UButton icon="i-lucide-house" block @click="clearError({ redirect: '/' })">Torna alla home</UButton>
        </div>
      </UPageCard>
    </main>
  </UApp>
</template>
