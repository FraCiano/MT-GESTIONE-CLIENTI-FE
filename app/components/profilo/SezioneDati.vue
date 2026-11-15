<script setup lang="ts">
import type { Profilo } from '~/types/profilo'
import { differenze } from '~/types/profilo'
import { oggiInGiorno } from '~/types/misurazione'

/**
 * Dati personali, per tutti i ruoli. L'altezza solo per il cliente: è un dato
 * dell'allenamento, non dell'anagrafica.
 *
 * Si manda solo ciò che è cambiato, e dopo il salvataggio si aggiorna il nome
 * nello store: il backend lo legge dalla sessione creata al login, quindi
 * senza questo passaggio il menu mostrerebbe il nome vecchio fino al login
 * successivo.
 */
const props = defineProps<{ profilo: Profilo, cliente: boolean }>()
const emit = defineEmits<{ salvato: [aggiornato: Profilo] }>()

const { api } = useApi()
const user = useUserStore()
const toast = useToast()

const SENZA = '__nessuno__'
const valoriDa = (p: Profilo) => ({
  name: p.name ?? '',
  surname: p.surname ?? '',
  phone: p.phone ?? '',
  city: p.city ?? '',
  birth_date: p.birth_date ?? '',
  gender: p.gender ?? null,
  height: p.height ?? null,
})
const iniziali = ref(valoriDa(props.profilo))
const valori = ref(valoriDa(props.profilo))

// USelect non accetta '' come valore: "non indicato" ha un valore sentinella.
const genere = computed({
  get: () => valori.value.gender ?? SENZA,
  set: (v: string) => { valori.value.gender = v === SENZA ? null : v as 'M' | 'F' },
})
const opzioniGenere = [
  { label: 'Non indicato', value: SENZA },
  { label: 'Donna', value: 'F' },
  { label: 'Uomo', value: 'M' },
]

const problemi = ref<string[]>([])
const inCorso = ref(false)
const errore = ref<string | null>(null)
watch(valori, () => { problemi.value = [] }, { deep: true })

async function salva() {
  const v = valori.value
  const p: string[] = []
  if (!v.name.trim()) p.push('Il nome è obbligatorio.')
  if (v.birth_date && v.birth_date > oggiInGiorno()) p.push('La data di nascita non può essere nel futuro.')
  if (v.height !== null && (v.height < 100 || v.height > 250)) p.push('Altezza: indica un valore in centimetri fra 100 e 250.')
  if (p.length) { problemi.value = p; return }

  const corpo = differenze(iniziali.value, v)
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
    if (user.profile) user.profile = { ...user.profile, fullName: [aggiornato.name, aggiornato.surname].filter(Boolean).join(' ') }
    if ('height' in corpo) await user.verificaProfiloCompleto()
    emit('salvato', aggiornato)
    toast.add({ title: 'Dati personali salvati', icon: 'i-lucide-check', color: 'success' })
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
  <UPageCard title="Dati personali" icon="i-lucide-user">
    <form class="space-y-4" @submit.prevent="salva">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UFormField label="Nome" required>
          <UInput v-model="valori.name" autocomplete="given-name" class="w-full" />
        </UFormField>
        <UFormField label="Cognome">
          <UInput v-model="valori.surname" autocomplete="family-name" class="w-full" />
        </UFormField>
        <UFormField label="Telefono">
          <UInput v-model="valori.phone" type="tel" autocomplete="tel" class="w-full" />
        </UFormField>
        <UFormField label="Città">
          <UInput v-model="valori.city" autocomplete="address-level2" class="w-full" />
        </UFormField>
        <UFormField label="Data di nascita">
          <UInput v-model="valori.birth_date" type="date" :max="oggiInGiorno()" class="w-full" />
        </UFormField>
        <UFormField label="Sesso" help="Serve al trainer per interpretare le misurazioni.">
          <USelect v-model="genere" :items="opzioniGenere" class="w-full" />
        </UFormField>
        <UFormField v-if="cliente" label="Altezza" help="In centimetri.">
          <UInputNumber :model-value="valori.height ?? undefined" :min="100" :max="250" class="w-full" placeholder="—" @update:model-value="(v?: number) => { valori.height = v ?? null }" />
        </UFormField>
      </div>

      <UAlert v-if="problemi.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Controlla questi punti">
        <template #description>
          <ul class="list-inside list-disc"><li v-for="x in problemi" :key="x">{{ x }}</li></ul>
        </template>
      </UAlert>
      <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />

      <div class="flex justify-end">
        <UButton type="submit" :loading="inCorso" block class="sm:w-auto">Salva i dati personali</UButton>
      </div>
    </form>
  </UPageCard>
</template>
