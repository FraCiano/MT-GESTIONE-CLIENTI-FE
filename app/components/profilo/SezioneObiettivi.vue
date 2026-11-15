<script setup lang="ts">
import type { Profilo } from '~/types/profilo'
import { differenze, FREQUENZE, LIVELLI_ATTIVITA, OBIETTIVI } from '~/types/profilo'

/**
 * Obiettivo, stile di vita, frequenza, patologie e intolleranze: le risposte
 * dell'onboarding che stanno in mt_users, ora modificabili. Cambiare
 * l'obiettivo cambia anche il colore delle variazioni nelle misurazioni:
 * dopo il salvataggio lo store lo rilegge.
 */
const props = defineProps<{ profilo: Profilo }>()
const emit = defineEmits<{ salvato: [aggiornato: Profilo] }>()

const { api } = useApi()
const user = useUserStore()
const toast = useToast()

const valoriDa = (p: Profilo) => ({
  lifestyle_goal: p.lifestyle_goal ?? undefined,
  activity_level: p.activity_level ?? undefined,
  training_frequency: p.training_frequency ?? undefined,
  pathologies: p.pathologies ?? '',
  food_intolerances: p.food_intolerances ?? '',
})
const iniziali = ref(valoriDa(props.profilo))
const valori = ref(valoriDa(props.profilo))

const opzioniObiettivo = OBIETTIVI.map(o => ({ label: o.label, value: o.valore, icon: o.icona }))
const opzioniAttivita = LIVELLI_ATTIVITA.map(o => ({ label: o.label, value: o.valore, description: o.descrizione }))

const inCorso = ref(false)
const errore = ref<string | null>(null)

async function salva() {
  const corpo = differenze(iniziali.value, valori.value)
  if (Object.keys(corpo).length === 0) {
    toast.add({ title: 'Nessuna modifica da salvare', icon: 'i-lucide-info', color: 'neutral' })
    return
  }
  inCorso.value = true
  errore.value = null
  try {
    const aggiornato = await api<Profilo>('/api/users/me', { method: 'PATCH', body: corpo })
    iniziali.value = valoriDa(aggiornato)
    valori.value = valoriDa(aggiornato)
    await user.verificaProfiloCompleto()
    emit('salvato', aggiornato)
    toast.add({ title: 'Obiettivo e stile di vita salvati', icon: 'i-lucide-check', color: 'success' })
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
  <UPageCard title="Obiettivo e stile di vita" icon="i-lucide-target">
    <form class="space-y-4" @submit.prevent="salva">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UFormField label="Obiettivo principale" help="Decide anche come vengono colorati i tuoi progressi.">
          <USelect v-model="valori.lifestyle_goal" :items="opzioniObiettivo" placeholder="Non indicato" class="w-full" />
        </UFormField>
        <UFormField label="Attività durante la giornata">
          <USelect v-model="valori.activity_level" :items="opzioniAttivita" placeholder="Non indicata" class="w-full" />
        </UFormField>
      </div>

      <UFormField label="Allenamenti a settimana">
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Allenamenti a settimana">
          <UButton
            v-for="f in FREQUENZE"
            :key="f"
            role="radio"
            :aria-checked="valori.training_frequency === f"
            :variant="valori.training_frequency === f ? 'solid' : 'outline'"
            :color="valori.training_frequency === f ? 'primary' : 'neutral'"
            class="min-w-11 justify-center"
            @click="valori.training_frequency = f"
          >
            {{ f }}
          </UButton>
        </div>
      </UFormField>

      <UFormField label="Patologie o condizioni da conoscere" help="Facoltativo. Lo legge solo il tuo trainer.">
        <UTextarea v-model="valori.pathologies" :rows="2" class="w-full" />
      </UFormField>
      <UFormField label="Intolleranze o allergie alimentari" help="Facoltativo.">
        <UTextarea v-model="valori.food_intolerances" :rows="2" class="w-full" />
      </UFormField>

      <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />
      <div class="flex justify-end">
        <UButton type="submit" :loading="inCorso" block class="sm:w-auto">Salva obiettivo e stile di vita</UButton>
      </div>
    </form>
  </UPageCard>
</template>
