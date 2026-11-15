<script setup lang="ts">
definePageMeta({ layout: 'app', titolo: 'Home' })

// Bozza di home. Le sezioni con i dati veri (prossimo allenamento, ultimo
// check, prossimo appuntamento) arriveranno una alla volta.
const user = useUserStore()

onMounted(() => { user.verificaProfiloCompleto() })

const mostraRichiamo = computed(() => user.profiloCompleto !== true)

const scorciatoie = [
  { label: 'Le mie misurazioni', descrizione: 'Peso e circonferenze nel tempo', icona: 'i-lucide-ruler', to: '/check-fisici' },
  { label: 'La mia scheda', descrizione: 'Il programma attivo', icona: 'i-lucide-clipboard-list', to: '/scheda' },
  { label: 'Diario', descrizione: 'Gli allenamenti registrati', icona: 'i-lucide-notebook-pen', to: '/diario' },
  { label: 'Esercizi', descrizione: 'La libreria completa', icona: 'i-lucide-dumbbell', to: '/esercizi' },
]
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold text-highlighted">
        Ciao {{ user.profile?.fullName ?? '' }}
      </h1>
      <p class="text-sm text-muted">Ecco la tua situazione di oggi.</p>
    </div>

    <!-- Richiamo a completare il profilo: resta finché l'onboarding non è
         stato portato a termine. -->
    <UPageCard v-if="mostraRichiamo">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <UIcon name="i-lucide-user-round-pen" class="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <p class="font-medium text-highlighted">Completa il tuo profilo</p>
            <p class="mt-1 text-sm text-muted">
              Bastano pochi minuti. Servono al tuo personal trainer per
              costruire un programma su misura per te.
            </p>
          </div>
        </div>
        <UButton to="/onboarding" trailing-icon="i-lucide-arrow-right" class="shrink-0">
          Inizia
        </UButton>
      </div>
    </UPageCard>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <UPageCard
        v-for="s in scorciatoie"
        :key="s.to"
        :to="s.to"
        class="transition-colors hover:border-primary/50"
      >
        <div class="flex items-start gap-3">
          <UIcon :name="s.icona" class="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <p class="font-medium text-highlighted">{{ s.label }}</p>
            <p class="mt-1 text-sm text-muted">{{ s.descrizione }}</p>
          </div>
        </div>
      </UPageCard>
    </div>
  </div>
</template>
