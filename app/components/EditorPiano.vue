<script setup lang="ts">
import type { StatoPiano } from '~/types/editorPiano'
import type { TipoPasto } from '~/types/nutrizione'
import { alimentoVuoto, caloriePiano, pastoVuoto, prossimoTipo, validaPiano } from '~/types/editorPiano'
import { intero, PASTI } from '~/types/nutrizione'
import { sposta } from '~/types/editorScheda'

/**
 * L'editor del piano alimentare. Consegna lo stato validato: la pagina
 * costruisce il corpo (serve il clientId). In fondo, sempre visibile, il
 * conto delle calorie della giornata mentre si compila.
 */
const props = withDefaults(defineProps<{ iniziale: StatoPiano, inCorso?: boolean, errore?: string | null }>(), { inCorso: false, errore: null })
const emit = defineEmits<{ salva: [stato: StatoPiano], annulla: [], sporco: [valore: boolean] }>()

const stato = ref<StatoPiano>(structuredClone(toRaw(props.iniziale)))
const istantanea = JSON.stringify(props.iniziale)
watch(stato, s => emit('sporco', JSON.stringify(s) !== istantanea), { deep: true })

const opzioniPasti = (Object.entries(PASTI) as [TipoPasto, { label: string, icona: string }][]).map(([value, p]) => ({ label: p.label, value, icon: p.icona }))
const calorie = computed(() => caloriePiano(stato.value))
const problemi = ref<string[]>([])
watch(stato, () => { problemi.value = [] }, { deep: true })

function salva() {
  const p = validaPiano(stato.value)
  if (p.length) { problemi.value = p; return }
  emit('salva', stato.value)
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="salva">
    <UPageCard>
      <UFormField label="Nome del piano" required>
        <UInput v-model="stato.nome" class="w-full" placeholder="Normocalorico, dicembre" />
      </UFormField>
    </UPageCard>

    <UPageCard v-for="(p, i) in stato.pasti" :key="p.chiave">
      <section class="space-y-3" :aria-label="p.tipo ? PASTI[p.tipo].label : `Pasto ${i + 1}`">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
          <UFormField label="Pasto" class="sm:w-64">
            <USelect v-model="p.tipo" :items="opzioniPasti" placeholder="Scegli il pasto" class="w-full" />
          </UFormField>
          <div class="flex gap-1 sm:ml-auto">
            <UButton icon="i-lucide-arrow-up" color="neutral" variant="ghost" :disabled="i === 0" :aria-label="`Sposta su il pasto ${i + 1}`" @click="stato.pasti = sposta(stato.pasti, i, -1)" />
            <UButton icon="i-lucide-arrow-down" color="neutral" variant="ghost" :disabled="i === stato.pasti.length - 1" :aria-label="`Sposta giù il pasto ${i + 1}`" @click="stato.pasti = sposta(stato.pasti, i, 1)" />
            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" :aria-label="`Togli il pasto ${i + 1}`" @click="stato.pasti.splice(i, 1)" />
          </div>
        </div>

        <ol class="space-y-3">
          <li v-for="(a, j) in p.alimenti" :key="a.chiave" class="rounded-md border border-default p-3">
            <div class="grid grid-cols-6 gap-3 lg:grid-cols-12 lg:items-end">
              <UFormField :label="`Alimento ${j + 1}`" class="col-span-4 lg:col-span-4">
                <UInput v-model="a.nome" class="w-full" placeholder="Riso basmati" />
              </UFormField>
              <UFormField label="Grammi" class="col-span-2 lg:col-span-2">
                <UInputNumber v-model="a.grammi" :min="1" :max="2000" class="w-full" placeholder="—" />
              </UFormField>
              <UFormField label="kcal" class="col-span-2 lg:col-span-1"><UInputNumber v-model="a.calorie" :min="0" class="w-full" :increment="false" :decrement="false" placeholder="—" /></UFormField>
              <UFormField label="Prot. g" class="col-span-2 lg:col-span-1"><UInputNumber v-model="a.proteine" :min="0" class="w-full" :increment="false" :decrement="false" placeholder="—" /></UFormField>
              <UFormField label="Carb. g" class="col-span-2 lg:col-span-1"><UInputNumber v-model="a.carboidrati" :min="0" class="w-full" :increment="false" :decrement="false" placeholder="—" /></UFormField>
              <UFormField label="Grassi g" class="col-span-2 lg:col-span-1"><UInputNumber v-model="a.grassi" :min="0" class="w-full" :increment="false" :decrement="false" placeholder="—" /></UFormField>
              <div class="col-span-4 flex items-end justify-end lg:col-span-2">
                <UButton icon="i-lucide-x" color="error" variant="ghost" :aria-label="`Togli l'alimento ${j + 1} del pasto ${i + 1}`" @click="p.alimenti.splice(j, 1)" />
              </div>
              <UFormField label="Note" class="col-span-6 lg:col-span-12">
                <UInput v-model="a.note" class="w-full" placeholder="Facoltative: cottura, alternative" />
              </UFormField>
            </div>
          </li>
        </ol>
        <UButton icon="i-lucide-plus" variant="subtle" @click="p.alimenti.push(alimentoVuoto())">Aggiungi alimento</UButton>
      </section>
    </UPageCard>

    <UButton icon="i-lucide-utensils" variant="outline" block :disabled="!prossimoTipo(stato.pasti)" @click="stato.pasti.push(pastoVuoto(stato.pasti))">
      Aggiungi pasto
    </UButton>

    <UAlert v-if="problemi.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Prima di salvare, correggi questi punti">
      <template #description><ul class="list-inside list-disc space-y-1"><li v-for="x in problemi" :key="x">{{ x }}</li></ul></template>
    </UAlert>
    <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Salvataggio non riuscito" :description="errore" />

    <div class="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:rounded-md sm:border">
      <p class="text-sm text-muted" aria-live="polite">
        Giornata: <span class="font-semibold text-highlighted">{{ intero(calorie.totale) }} kcal</span>
        <template v-if="!calorie.completo"> (alcuni alimenti senza calorie)</template>
      </p>
      <div class="flex flex-col-reverse gap-3 sm:ml-auto sm:flex-row">
        <UButton color="neutral" variant="ghost" :disabled="inCorso" block class="sm:w-auto" @click="emit('annulla')">Annulla</UButton>
        <UButton type="submit" :loading="inCorso" block class="sm:w-auto">Crea il piano</UButton>
      </div>
    </div>
  </form>
</template>
