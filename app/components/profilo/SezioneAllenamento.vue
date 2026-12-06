<script setup lang="ts">
import type { ProfiloAllenamento } from '~/types/profilo'
import {
  ATTREZZI, differenze, DURATE, elencoDaTesto, ESPERIENZE, ETICHETTE_STRESS, LUOGHI, ORE_SONNO,
  ZONE_INFORTUNIO,
} from '~/types/profilo'

/**
 * Il profilo di allenamento (mt_training_profiles): le risposte
 * dell'onboarding su esperienza, luogo, tempo, infortuni, sonno e stress.
 * Attrezzi e zone degli infortuni sono testo separato da virgole sul
 * database: qui diventano caselle da spuntare, come nell'onboarding.
 */
const props = defineProps<{ allenamento: ProfiloAllenamento }>()
const emit = defineEmits<{ salvato: [aggiornato: ProfiloAllenamento] }>()

const { api } = useApi()
const toast = useToast()

const valoriDa = (a: ProfiloAllenamento) => ({
  experience_level: a.experience_level ?? undefined,
  training_place: a.training_place ?? undefined,
  equipment: a.equipment ?? '',
  session_duration: a.session_duration ?? undefined,
  has_injuries: a.has_injuries ?? false,
  injury_areas: a.injury_areas ?? '',
  injury_notes: a.injury_notes ?? '',
  occupation: a.occupation ?? '',
  sleep_hours: a.sleep_hours ?? undefined,
  stress_level: a.stress_level ?? 3,
})
const iniziali = ref(valoriDa(props.allenamento))
const valori = ref(valoriDa(props.allenamento))

const attrezzi = computed({
  get: () => elencoDaTesto(valori.value.equipment),
  set: (v: string[]) => { valori.value.equipment = v.join(', ') },
})
const zone = computed({
  get: () => elencoDaTesto(valori.value.injury_areas),
  set: (v: string[]) => { valori.value.injury_areas = v.join(', ') },
})
// L'attrezzatura si chiede solo fuori dalla palestra, come nell'onboarding.
const chiediAttrezzi = computed(() => valori.value.training_place === 'HOME_GYM' || valori.value.training_place === 'CORPO_LIBERO')

const opz = <T extends string>(l: { valore: T, label: string, descrizione?: string }[]) => l.map(o => ({ label: o.label, value: o.valore, description: o.descrizione }))

const inCorso = ref(false)
const errore = ref<string | null>(null)

async function salva() {
  const v = { ...valori.value }
  // Coerenza: senza infortuni zone e note non hanno senso; in palestra la
  // lista degli attrezzi non serve. Si azzerano invece di lasciarle appese.
  if (!v.has_injuries) { v.injury_areas = ''; v.injury_notes = '' }
  if (!chiediAttrezzi.value) v.equipment = ''
  const corpo = differenze(iniziali.value, v)
  if (Object.keys(corpo).length === 0) {
    toast.add({ title: 'Nessuna modifica da salvare', icon: 'i-lucide-info', color: 'neutral' })
    return
  }
  inCorso.value = true
  errore.value = null
  try {
    const aggiornato = await api<ProfiloAllenamento>('/api/users/me/training-profile', { method: 'PATCH', body: corpo })
    iniziali.value = valoriDa(aggiornato)
    valori.value = valoriDa(aggiornato)
    emit('salvato', aggiornato)
    toast.add({ title: 'Profilo di allenamento salvato', icon: 'i-lucide-check', color: 'success' })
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
  <UPageCard title="Profilo di allenamento" icon="i-lucide-dumbbell">
    <form class="space-y-4" @submit.prevent="salva">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UFormField label="Esperienza">
          <USelect v-model="valori.experience_level" :items="opz(ESPERIENZE)" placeholder="Non indicata" class="w-full" />
        </UFormField>
        <UFormField label="Dove ti alleni">
          <USelect v-model="valori.training_place" :items="opz(LUOGHI)" placeholder="Non indicato" class="w-full" />
        </UFormField>
        <UFormField label="Durata di una seduta">
          <USelect v-model="valori.session_duration" :items="opz(DURATE)" placeholder="Non indicata" class="w-full" />
        </UFormField>
        <UFormField label="Ore di sonno a notte">
          <USelect v-model="valori.sleep_hours" :items="opz(ORE_SONNO)" placeholder="Non indicate" class="w-full" />
        </UFormField>
      </div>

      <UFormField v-if="chiediAttrezzi" label="Attrezzatura disponibile">
        <UCheckboxGroup v-model="attrezzi" :items="ATTREZZI" :ui="{ fieldset: 'grid grid-cols-1 gap-2 sm:grid-cols-2' }" />
      </UFormField>

      <UFormField label="Lavoro o occupazione">
        <UInput v-model="valori.occupation" placeholder="Es. impiegato, muratore, insegnante" class="w-full" />
      </UFormField>

      <UFormField :label="`Stress percepito: ${ETICHETTE_STRESS[valori.stress_level]}`">
        <USlider v-model="valori.stress_level" :min="1" :max="5" :step="1" aria-label="Stress percepito, da 1 a 5" />
      </UFormField>

      <USwitch v-model="valori.has_injuries" label="Ho infortuni o dolori ricorrenti" />
      <template v-if="valori.has_injuries">
        <UFormField label="Zone interessate">
          <UCheckboxGroup v-model="zone" :items="ZONE_INFORTUNIO" :ui="{ fieldset: 'grid grid-cols-1 gap-2 sm:grid-cols-2' }" />
        </UFormField>
        <UFormField label="Dettagli" help="Facoltativo: cosa è successo, cosa evitare.">
          <UTextarea v-model="valori.injury_notes" :rows="2" class="w-full" />
        </UFormField>
      </template>

      <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />
      <div class="flex justify-end">
        <UButton type="submit" :loading="inCorso" block class="sm:w-auto">Salva il profilo di allenamento</UButton>
      </div>
    </form>
  </UPageCard>
</template>
