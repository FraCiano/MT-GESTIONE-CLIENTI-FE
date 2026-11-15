<script setup lang="ts">
import type { Esercizio } from '~/types/esercizio'
import type { StatoEditor } from '~/types/editorScheda'
import { corpoScheda, GIORNI_SETTIMANA, rigaVuota, sessioneVuota, sposta, validaStato } from '~/types/editorScheda'
import { etichetta, ordinaPerNome } from '~/types/esercizio'

/**
 * L'editor della scheda, per crearla e per modificarla. Tutta la logica sta
 * in types/editorScheda.ts (collaudata a parte): qui c'è l'interfaccia.
 *
 * Riordinare si fa con i pulsanti su e giù, non trascinando: funzionano anche
 * col dito e con la tastiera. Il componente lavora su una copia dello stato
 * iniziale e avvisa la pagina quando ci sono modifiche non salvate.
 */
const props = withDefaults(defineProps<{
  iniziale: StatoEditor
  libreria: Esercizio[]
  modo: 'crea' | 'modifica'
  inCorso?: boolean
  errore?: string | null
}>(), { inCorso: false, errore: null })

const emit = defineEmits<{
  salva: [corpo: ReturnType<typeof corpoScheda>]
  annulla: []
  sporco: [valore: boolean]
}>()

const stato = ref<StatoEditor>(structuredClone(toRaw(props.iniziale)))
const istantanea = JSON.stringify(props.iniziale)
watch(stato, (s) => { emit('sporco', JSON.stringify(s) !== istantanea) }, { deep: true })

const opzioniEsercizi = computed(() => ordinaPerNome(props.libreria).map(e => ({
  label: e.name, value: e.id, description: etichetta(e.muscle_group),
})))
const NESSUN_GIORNO = '__nessuno__'
const opzioniGiorni = [{ label: 'Nessun giorno', value: NESSUN_GIORNO }, ...GIORNI_SETTIMANA]

function aggiungiSessione() {
  stato.value.sessioni.push(sessioneVuota(stato.value.sessioni))
}
function spostaSessione(i: number, verso: -1 | 1) {
  stato.value.sessioni = sposta(stato.value.sessioni, i, verso)
}
function togliSessione(i: number) {
  stato.value.sessioni.splice(i, 1)
}
function aggiungiRiga(i: number) {
  stato.value.sessioni[i]!.righe.push(rigaVuota())
}
function spostaRiga(i: number, j: number, verso: -1 | 1) {
  const s = stato.value.sessioni[i]!
  s.righe = sposta(s.righe, j, verso)
}
function togliRiga(i: number, j: number) {
  stato.value.sessioni[i]!.righe.splice(j, 1)
}

const problemi = ref<string[]>([])
watch(stato, () => { problemi.value = [] }, { deep: true })

function salva() {
  const p = validaStato(stato.value)
  if (p.length) { problemi.value = p; return }
  emit('salva', corpoScheda(stato.value, props.modo))
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="salva">
    <UPageCard>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <UFormField label="Nome della scheda" required>
          <UInput v-model="stato.name" class="w-full" placeholder="Full body principianti" />
        </UFormField>
        <UFormField label="Descrizione" help="Facoltativa: obiettivo, durata del blocco, indicazioni generali.">
          <UInput v-model="stato.description" class="w-full" />
        </UFormField>
      </div>
    </UPageCard>

    <UPageCard v-for="(s, i) in stato.sessioni" :key="s.chiave">
      <section class="space-y-4" :aria-label="`Sessione ${s.label || i + 1}`">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
          <UFormField label="Sessione" class="sm:w-40">
            <UInput v-model="s.label" class="w-full" placeholder="A, Upper, Gambe…" />
          </UFormField>
          <UFormField label="Giorno consigliato" class="sm:w-48">
            <USelect
              :model-value="s.suggested_day ?? NESSUN_GIORNO"
              :items="opzioniGiorni"
              class="w-full"
              @update:model-value="(v: string) => { s.suggested_day = v === NESSUN_GIORNO ? null : v }"
            />
          </UFormField>
          <div class="flex gap-1 sm:ml-auto">
            <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" :disabled="i === 0" :aria-label="`Sposta su la sessione ${s.label}`" @click="spostaSessione(i, -1)" />
            <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" :disabled="i === stato.sessioni.length - 1" :aria-label="`Sposta giù la sessione ${s.label}`" @click="spostaSessione(i, 1)" />
            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" :aria-label="`Togli la sessione ${s.label}`" @click="togliSessione(i)" />
          </div>
        </div>

        <ol class="space-y-3">
          <li v-for="(r, j) in s.righe" :key="r.chiave" class="rounded-md border border-default p-3">
            <div class="grid grid-cols-6 gap-3 lg:grid-cols-12 lg:items-end">
              <UFormField :label="`Esercizio ${j + 1}`" class="col-span-6 lg:col-span-4">
                <USelectMenu
                  v-model="r.exercise_id"
                  :items="opzioniEsercizi"
                  value-key="value"
                  :filter-fields="['label', 'description']"
                  placeholder="Scegli dalla libreria"
                  class="w-full"
                />
              </UFormField>
              <UFormField label="Serie" class="col-span-2 lg:col-span-2">
                <UInputNumber v-model="r.sets" :min="1" :max="20" class="w-full" />
              </UFormField>
              <UFormField label="Ripetizioni" class="col-span-2 lg:col-span-2">
                <UInput v-model="r.reps" class="w-full" placeholder="8-10" />
              </UFormField>
              <UFormField label="Recupero (s)" class="col-span-2 lg:col-span-2">
                <UInputNumber v-model="r.rest_seconds" :min="0" :max="600" :step="15" class="w-full" placeholder="—" />
              </UFormField>
              <div class="col-span-6 flex justify-end gap-1 lg:col-span-2">
                <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" :disabled="j === 0" :aria-label="`Sposta su l'esercizio ${j + 1} della sessione ${s.label}`" @click="spostaRiga(i, j, -1)" />
                <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" :disabled="j === s.righe.length - 1" :aria-label="`Sposta giù l'esercizio ${j + 1} della sessione ${s.label}`" @click="spostaRiga(i, j, 1)" />
                <UButton icon="i-lucide-x" color="error" variant="ghost" :aria-label="`Togli l'esercizio ${j + 1} della sessione ${s.label}`" @click="togliRiga(i, j)" />
              </div>
              <UFormField label="Note" class="col-span-6 lg:col-span-12">
                <UInput v-model="r.notes" class="w-full" placeholder="Facoltative: tecnica, carico, varianti" />
              </UFormField>
            </div>
          </li>
        </ol>

        <UButton icon="i-lucide-plus" variant="subtle" @click="aggiungiRiga(i)">Aggiungi esercizio</UButton>
      </section>
    </UPageCard>

    <UButton icon="i-lucide-copy-plus" variant="outline" block @click="aggiungiSessione">Aggiungi sessione</UButton>

    <UAlert v-if="problemi.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Prima di salvare, correggi questi punti">
      <template #description>
        <ul class="list-inside list-disc space-y-1"><li v-for="p in problemi" :key="p">{{ p }}</li></ul>
      </template>
    </UAlert>
    <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />

    <div class="sticky bottom-0 -mx-4 flex flex-col-reverse gap-3 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-md sm:border">
      <UButton color="neutral" variant="ghost" :disabled="inCorso" block class="sm:w-auto" @click="emit('annulla')">Annulla</UButton>
      <UButton type="submit" :loading="inCorso" block class="sm:w-auto">{{ modo === 'crea' ? 'Crea la scheda' : 'Salva le modifiche' }}</UButton>
    </div>
  </form>
</template>
