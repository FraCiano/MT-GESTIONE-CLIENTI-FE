<script setup lang="ts">
import type { PianoCompleto, PianoRiepilogo } from '~/types/nutrizione'
import { etichettaPasto, iconaPasto, intero, ordinaPiano, pianiArchiviati, pianoAttivo, totali, totaliPiano } from '~/types/nutrizione'

definePageMeta({ layout: 'app', titolo: 'Cliente' })

/**
 * Il piano alimentare di un cliente, visto dal trainer. Il backend non
 * permette di modificare pasti e alimenti (la PATCH cambia solo il nome):
 * per cambiarli si crea una "nuova versione" partendo da una copia, e quella
 * attuale passa fra i precedenti. Rinominare e archiviare: amministratore e
 * collaboratore; eliminare: solo l'amministratore (regola del backend).
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const user = useUserStore()
const toast = useToast()
const { cliente: confermato } = useCliente(id)

const elenco = ref<PianoRiepilogo[]>([])
const piano = ref<PianoCompleto | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)
const idRichiesto = computed(() => { const v = route.query.piano; return (Array.isArray(v) ? v[0] : v) || null })

async function carica() {
  caricamento.value = true
  errore.value = null
  piano.value = null
  try {
    elenco.value = await api<PianoRiepilogo[]>(`/api/nutrition-plans?clientId=${encodeURIComponent(id.value)}`)
    const scelto = idRichiesto.value ?? pianoAttivo(elenco.value)?.id
    if (scelto) piano.value = ordinaPiano(await api<PianoCompleto>(`/api/nutrition-plans/${encodeURIComponent(scelto)}`))
  }
  catch (err) { errore.value = (err as Error).message }
  finally { caricamento.value = false }
}
watch(() => confermato.value?.id, (c) => { if (c === id.value) carica() }, { immediate: true })
watch(idRichiesto, () => { if (confermato.value) carica() })

const precedenti = computed(() => pianiArchiviati(elenco.value).filter(p => p.id !== piano.value?.id))
const giornata = computed(() => (piano.value ? totaliPiano(piano.value) : null))
const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const data = (iso: string | null) => (iso ? formatoData.format(new Date(iso)) : '')

// ── Azioni ──────────────────────────────────────────────────
type Azione = 'rinomina' | 'archivia' | 'elimina' | null
const aperta = ref<Azione>(null)
const nuovoNome = ref('')
const inCorso = ref(false)
const erroreAzione = ref<string | null>(null)
const finestra = computed({ get: () => aperta.value !== null, set: (v: boolean) => { if (!v) { aperta.value = null; erroreAzione.value = null } } })

function apri(a: Exclude<Azione, null>) {
  erroreAzione.value = null
  nuovoNome.value = piano.value?.name ?? ''
  aperta.value = a
}

async function conferma() {
  if (!piano.value) return
  inCorso.value = true
  erroreAzione.value = null
  const pid = encodeURIComponent(piano.value.id)
  try {
    if (aperta.value === 'rinomina') {
      if (!nuovoNome.value.trim()) { erroreAzione.value = 'Il nome non può essere vuoto.'; return }
      await api(`/api/nutrition-plans/${pid}`, { method: 'PATCH', body: { name: nuovoNome.value.trim() } })
      toast.add({ title: 'Piano rinominato', icon: 'i-lucide-check', color: 'success' })
    }
    else if (aperta.value === 'archivia') {
      await api(`/api/nutrition-plans/${pid}/archive`, { method: 'PATCH' })
      toast.add({ title: 'Piano archiviato', icon: 'i-lucide-check', color: 'success' })
    }
    else if (aperta.value === 'elimina') {
      await api(`/api/nutrition-plans/${pid}`, { method: 'DELETE' })
      toast.add({ title: 'Piano eliminato', icon: 'i-lucide-check', color: 'success' })
    }
    aperta.value = null
    if (idRichiesto.value) await navigateTo(`/clienti/${id.value}/alimentazione`)
    await carica()
  }
  catch (err) { erroreAzione.value = (err as Error).message }
  finally { inCorso.value = false }
}

const testiConferma: Record<'archivia' | 'elimina', { titolo: string, descrizione: string }> = {
  archivia: { titolo: 'Archiviare il piano?', descrizione: 'Passa fra i piani precedenti e il cliente resta senza piano attivo finché non ne prepari uno nuovo.' },
  elimina: { titolo: 'Eliminare il piano?', descrizione: 'Viene cancellato con tutti i suoi pasti. Se è quello attivo, il cliente resta senza piano. L\'operazione non si può annullare.' },
}
</script>

<template>
  <ClienteTestata :id="id">
    <StatoCaricamento v-if="caricamento" :righe="3" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />
    <template v-else>
      <StatoVuoto v-if="!piano" icona="i-lucide-apple" titolo="Nessun piano alimentare attivo" descrizione="Prepara il primo piano per questo cliente.">
        <UButton :to="`/clienti/${id}/alimentazione/nuovo`" icon="i-lucide-plus">Nuovo piano</UButton>
      </StatoVuoto>

      <template v-else>
        <UAlert v-if="piano.status === 'archived'" color="neutral" variant="subtle" icon="i-lucide-archive" title="Piano archiviato" :description="piano.archived_at ? `Archiviato il ${data(piano.archived_at)}.` : undefined">
          <template #actions><UButton :to="`/clienti/${id}/alimentazione`" size="sm" variant="outline" color="neutral">Vai al piano attivo</UButton></template>
        </UAlert>

        <UPageCard>
          <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-highlighted">{{ piano.name }}</h3>
              <p class="text-xs text-dimmed">Creato il {{ data(piano.created_at) }}</p>
              <p v-if="giornata" class="mt-1 text-sm">
                <span class="font-semibold text-highlighted">{{ intero(giornata.calorie) }} kcal</span>
                <span class="text-muted"> · P {{ intero(giornata.proteine) }} g · C {{ intero(giornata.carboidrati) }} g · G {{ intero(giornata.grassi) }} g</span>
                <span v-if="!giornata.completo" class="text-muted"> (parziali)</span>
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton :to="`/clienti/${id}/alimentazione/nuovo?da=${piano.id}`" icon="i-lucide-copy-plus">Nuova versione</UButton>
              <UButton :to="`/clienti/${id}/alimentazione/nuovo`" icon="i-lucide-plus" variant="subtle">Piano da zero</UButton>
              <UButton icon="i-lucide-pencil" variant="subtle" color="neutral" @click="apri('rinomina')">Rinomina</UButton>
              <UButton v-if="piano.status === 'active'" icon="i-lucide-archive" variant="ghost" color="neutral" @click="apri('archivia')">Archivia</UButton>
              <UButton v-if="user.isAdmin" icon="i-lucide-trash-2" variant="ghost" color="error" aria-label="Elimina il piano" @click="apri('elimina')" />
            </div>
          </div>
          <p class="mt-3 text-xs text-muted">Per cambiare pasti o alimenti si crea una nuova versione: quella attuale resta fra i piani precedenti.</p>
        </UPageCard>

        <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <UPageCard v-for="p in piano.mt_nutrition_meals" :key="p.id">
            <div class="space-y-2">
              <p class="flex items-center gap-2 font-semibold text-highlighted">
                <UIcon :name="iconaPasto(p.meal_type)" class="size-5 text-muted" /> {{ etichettaPasto(p.meal_type) }}
                <span class="ml-auto text-sm font-normal text-muted">{{ intero(totali(p.mt_nutrition_meal_items).calorie) }} kcal</span>
              </p>
              <ul class="divide-y divide-default text-sm">
                <li v-for="a in p.mt_nutrition_meal_items" :key="a.id" class="flex justify-between gap-3 py-1.5">
                  <span class="min-w-0">{{ a.food_name }} <span class="text-muted">· {{ intero(a.quantity_grams) }} g</span></span>
                  <span class="shrink-0 text-muted">{{ a.calories !== null ? `${intero(a.calories)} kcal` : '—' }}</span>
                </li>
              </ul>
            </div>
          </UPageCard>
        </div>
      </template>

      <UPageCard v-if="precedenti.length" title="Piani precedenti" icon="i-lucide-archive">
        <ul class="divide-y divide-default">
          <li v-for="a in precedenti" :key="a.id">
            <ULink :to="`/clienti/${id}/alimentazione?piano=${a.id}`" class="flex items-center justify-between gap-3 py-2 text-sm hover:text-primary">
              <span class="font-medium">{{ a.name }}</span>
              <span class="shrink-0 text-muted">{{ a.archived_at ? `fino al ${data(a.archived_at)}` : '' }}</span>
            </ULink>
          </li>
        </ul>
      </UPageCard>
    </template>

    <UModal
      v-model:open="finestra"
      :title="aperta === 'rinomina' ? 'Rinomina il piano' : aperta ? testiConferma[aperta].titolo : ''"
      :description="aperta && aperta !== 'rinomina' ? testiConferma[aperta].descrizione : undefined"
    >
      <template v-if="aperta === 'rinomina'" #body>
        <UFormField label="Nome"><UInput v-model="nuovoNome" class="w-full" /></UFormField>
      </template>
      <template #footer>
        <div class="w-full space-y-3">
          <UAlert v-if="erroreAzione" color="error" variant="subtle" title="Operazione non riuscita" :description="erroreAzione" />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" :disabled="inCorso" @click="finestra = false">Annulla</UButton>
            <UButton :color="aperta === 'elimina' ? 'error' : 'primary'" :loading="inCorso" @click="conferma">
              {{ aperta === 'rinomina' ? 'Salva' : aperta === 'archivia' ? 'Archivia' : 'Elimina' }}
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </ClienteTestata>
</template>
