<script setup lang="ts">
// Cornice di una singola schermata: titolo, sottotitolo, contenuto e i due
// pulsanti di navigazione. Tenerla in un componente evita di ripetere la
// stessa struttura in nove pagine.
//
// I default espliciti sono indispensabili. Per Vue una proprietà booleana
// NON passata vale false, non undefined (è il "boolean casting", la stessa
// regola per cui <button disabled> significa disabilitato). Senza default
// le schermate che non passano avanti-abilitato (misure, salute) avevano
// "Avanti" sempre bloccato, e "Salta" spariva da tutte.
withDefaults(defineProps<{
  titolo: string
  descrizione?: string
  icona?: string
  /** Disabilita "Avanti" finché la schermata non è compilata. */
  avantiAbilitato?: boolean
  /** Nasconde il pulsante "Salta" dove la risposta è obbligatoria. */
  saltabile?: boolean
}>(), { avantiAbilitato: true, saltabile: true })

const emit = defineEmits<{ avanti: [] }>()

const onboarding = useOnboardingStore()

// Quando il backend rifiuta, l'avviso compare sopra i pulsanti e spinge giù
// il resto: al telefono finirebbe sotto la barra di avanzamento fissa. Lo si
// porta al centro dello schermo appena compare.
const avvisoErrore = ref<{ $el: HTMLElement } | null>(null)
watch(() => onboarding.erroreSalvataggio, async (errore) => {
  if (!errore) return
  await nextTick()
  avvisoErrore.value?.$el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
})

// I messaggi del backend non sempre finiscono col punto: senza, la frase
// successiva si attaccherebbe ("positivo Correggi…").
const descrizioneErrore = computed(() => {
  const m = (onboarding.erroreSalvataggio ?? '').trim()
  const chiuso = /[.!?]$/.test(m) ? m : `${m}.`
  return `${chiuso} Correggi e premi di nuovo Avanti, oppure salta questo passo.`
})
</script>

<template>
  <UPageCard>
    <div class="space-y-6">
      <div class="space-y-2">
        <UIcon v-if="icona" :name="icona" class="size-8 text-primary" />
        <h1 class="text-xl font-semibold text-highlighted sm:text-2xl">
          {{ titolo }}
        </h1>
        <p v-if="descrizione" class="text-sm text-muted">
          {{ descrizione }}
        </p>
      </div>

      <slot />

      <!-- Il rifiuto del backend sta subito sopra i pulsanti: al telefono chi
           ha appena premuto Avanti è qui in fondo, e un avviso in cima alla
           pagina non lo vedrebbe. role="alert" lo fa annunciare ai lettori
           di schermo appena compare. -->
      <UAlert
        v-if="onboarding.erroreSalvataggio"
        ref="avvisoErrore"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        title="Non siamo riusciti a salvare"
        :description="descrizioneErrore"
        role="alert"
      />

      <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <UButton
          v-if="onboarding.passoPrecedente"
          :to="onboarding.passoPrecedente"
          variant="ghost"
          color="neutral"
          icon="i-lucide-arrow-left"
        >
          Indietro
        </UButton>
        <span v-else class="hidden sm:block" />

        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <UButton
            v-if="saltabile"
            variant="ghost"
            color="neutral"
            :disabled="onboarding.salvataggio"
            @click="onboarding.salta()"
          >
            Salta
          </UButton>
          <UButton
            size="lg"
            trailing-icon="i-lucide-arrow-right"
            :loading="onboarding.salvataggio"
            :disabled="!avantiAbilitato"
            @click="emit('avanti')"
          >
            Avanti
          </UButton>
        </div>
      </div>
    </div>
  </UPageCard>
</template>
