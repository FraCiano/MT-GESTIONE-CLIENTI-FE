<script setup lang="ts">
import type { Appuntamento, TipoAppuntamento } from '~/types/appuntamento'
import type { ValoriAppuntamento } from '~/types/agenda'
import { TIPI, ora as oraDi } from '~/types/appuntamento'
import { corpoAppuntamento, dataOraInIso, isoInOra, oggi, sovrapposizioni } from '~/types/agenda'
import { isoInGiorno } from '~/types/misurazione'

/**
 * Il modulo di un appuntamento, per crearlo e modificarlo. Avvisa (senza
 * bloccare) se l'orario si accavalla con un altro appuntamento dell'agenda:
 * a volte è voluto, di solito è una svista.
 */
const props = withDefaults(defineProps<{
  clienti: { id: string, nome: string }[]
  /** Tutti gli appuntamenti visibili, per l'avviso di sovrapposizione. */
  agenda: Appuntamento[]
  nomi: Map<string, string>
  iniziale?: Appuntamento | null
  clienteIniziale?: string | null
  inCorso?: boolean
  errore?: string | null
}>(), { iniziale: null, clienteIniziale: null, inCorso: false, errore: null })

const emit = defineEmits<{ salva: [corpo: Record<string, string>], annulla: [] }>()

const v = ref<ValoriAppuntamento>({
  clientId: props.iniziale?.client_id ?? props.clienteIniziale ?? undefined,
  tipo: props.iniziale?.appointment_type,
  personalizzato: props.iniziale?.custom_type ?? '',
  giorno: props.iniziale ? isoInGiorno(props.iniziale.scheduled_at) : '',
  ora: props.iniziale ? isoInOra(props.iniziale.scheduled_at) : '',
  note: props.iniziale?.notes ?? '',
})
const problemi = ref<string[]>([])
watch(v, () => { problemi.value = [] }, { deep: true })

const opzioniClienti = computed(() => props.clienti.map(c => ({ label: c.nome, value: c.id })))
const opzioniTipi = (Object.entries(TIPI) as [TipoAppuntamento, { label: string, icona: string }][])
  .map(([value, t]) => ({ label: t.label, value, icon: t.icona }))

const accavallati = computed(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.value.giorno) || !/^\d{2}:\d{2}$/.test(v.value.ora)) return []
  return sovrapposizioni(dataOraInIso(v.value.giorno, v.value.ora), props.agenda, props.iniziale?.id)
})

function invia() {
  const esito = corpoAppuntamento(v.value, props.iniziale, new Date())
  if (!esito.ok) { problemi.value = esito.problemi; return }
  emit('salva', esito.corpo)
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="invia">
    <UPageCard>
      <div class="space-y-4">
        <UFormField v-if="!iniziale" label="Cliente" required>
          <USelectMenu v-model="v.clientId" :items="opzioniClienti" value-key="value" placeholder="Scegli il cliente" class="w-full" />
        </UFormField>
        <p v-else class="text-sm"><span class="text-muted">Cliente: </span><span class="font-medium text-highlighted">{{ nomi.get(iniziale.client_id) ?? '—' }}</span></p>

        <UFormField label="Tipo" required>
          <USelect v-model="v.tipo" :items="opzioniTipi" placeholder="Scegli il tipo" class="w-full" />
        </UFormField>
        <UFormField v-if="v.tipo === 'altro'" label="Di che appuntamento si tratta" required>
          <UInput v-model="v.personalizzato" class="w-full" placeholder="Foto di controllo, colloquio…" />
        </UFormField>

        <div class="grid grid-cols-2 gap-4">
          <UFormField label="Giorno" required>
            <UInput v-model="v.giorno" type="date" :min="iniziale ? undefined : oggi()" class="w-full" />
          </UFormField>
          <UFormField label="Ora" required>
            <UInput v-model="v.ora" type="time" step="900" class="w-full" />
          </UFormField>
        </div>

        <UAlert
          v-if="accavallati.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-calendar-clock"
          title="Si accavalla con un altro appuntamento"
          :description="accavallati.map(a => `${nomi.get(a.client_id) ?? 'Cliente'} alle ${oraDi(a.scheduled_at)}`).join(', ')"
        />

        <UFormField label="Note per il cliente" help="Le vede il cliente: cosa portare, cosa si farà.">
          <UTextarea v-model="v.note" :rows="2" class="w-full" />
        </UFormField>
      </div>
    </UPageCard>

    <UAlert v-if="problemi.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Controlla questi punti">
      <template #description><ul class="list-inside list-disc space-y-1"><li v-for="p in problemi" :key="p">{{ p }}</li></ul></template>
    </UAlert>
    <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <UButton color="neutral" variant="ghost" :disabled="inCorso" block class="sm:w-auto" @click="emit('annulla')">Annulla</UButton>
      <UButton type="submit" :loading="inCorso" block class="sm:w-auto">{{ iniziale ? 'Salva le modifiche' : 'Fissa l\'appuntamento' }}</UButton>
    </div>
  </form>
</template>
