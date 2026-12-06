<script setup lang="ts">
// Opzione a scheda selezionabile, con icona e descrizione facoltativa.
// È il tipo di scelta usato nella maggior parte delle schermate.
defineProps<{
  label: string
  descrizione?: string
  icona?: string
  selezionata: boolean
}>()

const emit = defineEmits<{ seleziona: [] }>()
</script>

<template>
  <!-- aria-pressed dice ai lettori di schermo quale opzione è scelta:
       senza, l'unico segnale sarebbe il colore del bordo. -->
  <button
    type="button"
    :aria-pressed="selezionata"
    class="w-full rounded-lg border p-4 text-left transition-colors"
    :class="selezionata
      ? 'border-primary bg-primary/10 ring-1 ring-primary'
      : 'border-default bg-default hover:border-primary/50 hover:bg-elevated'"
    @click="emit('seleziona')"
  >
    <div class="flex items-start gap-3">
      <UIcon
        v-if="icona"
        :name="icona"
        class="mt-0.5 size-5 shrink-0"
        :class="selezionata ? 'text-primary' : 'text-dimmed'"
      />
      <div class="min-w-0 flex-1">
        <p class="font-medium text-highlighted">{{ label }}</p>
        <p v-if="descrizione" class="mt-1 text-sm text-muted">{{ descrizione }}</p>
      </div>
      <UIcon
        v-if="selezionata"
        name="i-lucide-check"
        class="mt-0.5 size-5 shrink-0 text-primary"
      />
    </div>
  </button>
</template>
