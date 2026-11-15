<script setup lang="ts">
import type { CheckFisico } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Nuova misurazione' })

/**
 * Registra una misurazione nuova.
 *
 * La pagina fa poco di proposito: il modulo e le sue validazioni stanno in
 * FormMisurazione, condiviso con la modifica. Qui resta soltanto quello che
 * riguarda questa rotta: il client_id e la POST.
 */
const { api } = useApi()
const user = useUserStore()

const inCorso = ref(false)
const errore = ref<string | null>(null)

async function salva(corpo: Record<string, number | string | null>) {
  if (!user.profile) return

  inCorso.value = true
  errore.value = null
  try {
    const creata = await api<CheckFisico>('/api/physical-checks', {
      method: 'POST',
      // client_id lo aggiunge la pagina e non il modulo: alla modifica non
      // serve, perche' la misurazione sa già di chi è.
      body: { client_id: user.profile.id, ...corpo },
    })
    // Si va sul dettaglio e non sull'elenco: così vedi subito quello che hai
    // registrato, già messo a confronto con la misurazione precedente.
    await navigateTo(`/check-fisici/${creata.id}`)
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    inCorso.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UButton
      to="/check-fisici"
      variant="link"
      color="neutral"
      icon="i-lucide-arrow-left"
      class="-ml-2.5"
    >
      Tutte le misurazioni
    </UButton>

    <FormMisurazione
      :in-corso="inCorso"
      :errore="errore"
      etichetta-azione="Salva misurazione"
      @salva="salva"
      @annulla="navigateTo('/check-fisici')"
    />
  </div>
</template>
