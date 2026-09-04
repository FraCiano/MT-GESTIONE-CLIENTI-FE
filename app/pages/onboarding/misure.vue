<script setup lang="ts">
definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const user = useUserStore()
const r = onboarding.risposte

// Altezza e peso finiscono in due posti diversi: l'altezza è un dato
// anagrafico e sta in mt_users, il peso è una misurazione nel tempo e sta in
// mt_physical_checks insieme alle circonferenze.
const misure = [
  { chiave: 'weight', label: 'Peso', unita: 'kg', segnaposto: '75' },
  { chiave: 'chest', label: 'Torace', unita: 'cm', segnaposto: '100' },
  { chiave: 'waist', label: 'Vita', unita: 'cm', segnaposto: '82' },
  { chiave: 'hips', label: 'Fianchi', unita: 'cm', segnaposto: '95' },
  { chiave: 'left_arm_cm', label: 'Braccio sinistro', unita: 'cm', segnaposto: '35' },
  { chiave: 'right_arm_cm', label: 'Braccio destro', unita: 'cm', segnaposto: '35' },
  { chiave: 'left_thigh_cm', label: 'Coscia sinistra', unita: 'cm', segnaposto: '55' },
  { chiave: 'right_thigh_cm', label: 'Coscia destra', unita: 'cm', segnaposto: '55' },
] as const

function avanti() {
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ height: r.height }),
    async () => {
      // Il primo check fisico si crea solo se c'è almeno una misura.
      const misurazioni = {
        weight: r.weight, chest: r.chest, waist: r.waist, hips: r.hips,
        left_arm_cm: r.left_arm_cm, right_arm_cm: r.right_arm_cm,
        left_thigh_cm: r.left_thigh_cm, right_thigh_cm: r.right_thigh_cm,
      }
      const valorizzate = Object.entries(misurazioni)
        .filter(([, v]) => v !== undefined)
      if (valorizzate.length === 0 || !user.profile) return

      const { api } = useApi()
      await api('/api/physical-checks', {
        method: 'POST',
        body: {
          client_id: user.profile.id,
          recorded_at: new Date().toISOString(),
          ...Object.fromEntries(valorizzate),
        },
      })
    },
  ])
}
</script>

<template>
  <OnboardingCard
    titolo="Le tue misure"
    descrizione="Servono al punto di partenza. Compila solo quelle che conosci: potrai aggiungere le altre in qualsiasi momento."
    icona="i-lucide-ruler"
    @avanti="avanti"
  >
    <div class="space-y-4">
      <UFormField label="Altezza" help="Il solo dato che non cambia nel tempo.">
        <UInput v-model="r.height" type="number" placeholder="178" class="w-full">
          <template #trailing>
            <span class="text-xs text-dimmed">cm</span>
          </template>
        </UInput>
      </UFormField>

      <USeparator label="Misurazioni di oggi" />

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UFormField v-for="m in misure" :key="m.chiave" :label="m.label">
          <UInput
            v-model="r[m.chiave]"
            type="number"
            :placeholder="m.segnaposto"
            class="w-full"
          >
            <template #trailing>
              <span class="text-xs text-dimmed">{{ m.unita }}</span>
            </template>
          </UInput>
        </UFormField>
      </div>
    </div>
  </OnboardingCard>
</template>
