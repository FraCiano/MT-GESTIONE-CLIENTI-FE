<script setup lang="ts">
import { CAMPI_MISURA, misureValorizzate, numeroOppureNiente, verificaLimiti } from '~/types/misurazione'

definePageMeta({ layout: 'onboarding' })

const onboarding = useOnboardingStore()
const user = useUserStore()
const r = onboarding.risposte

// Altezza e peso finiscono in due posti diversi: l'altezza è un dato
// anagrafico e sta in mt_users, il peso è una misurazione nel tempo e sta in
// mt_physical_checks insieme alle circonferenze.

// Gli stessi controlli di plausibilità del modulo delle misurazioni, più
// l'altezza: un valore sbagliato riceve una spiegazione chiara invece di un
// rifiuto tecnico del backend.
const problemi = ref<string[]>([])
watch(r, () => { problemi.value = [] })

function controlla(): string[] {
  const p = verificaLimiti(misureValorizzate({
    weight: r.weight, chest: r.chest, waist: r.waist, hips: r.hips,
    left_arm_cm: r.left_arm_cm, right_arm_cm: r.right_arm_cm,
    left_thigh_cm: r.left_thigh_cm, right_thigh_cm: r.right_thigh_cm,
  }))
  const h = numeroOppureNiente(r.height)
  if (h !== undefined && (h < 100 || h > 250)) {
    p.unshift(`Altezza: ${h} cm non sembra un valore plausibile (attesa fra 100 e 250 cm).`)
  }
  return p
}

function avanti() {
  problemi.value = controlla()
  if (problemi.value.length) return
  onboarding.salvaEProsegui([
    () => onboarding.salvaProfilo({ height: r.height }),
    async () => {
      // Il primo check fisico si crea solo se c'è almeno una misura.
      const misurazioni = {
        weight: r.weight, chest: r.chest, waist: r.waist, hips: r.hips,
        left_arm_cm: r.left_arm_cm, right_arm_cm: r.right_arm_cm,
        left_thigh_cm: r.left_thigh_cm, right_thigh_cm: r.right_thigh_cm,
      }
      // misureValorizzate scarta anche le stringhe vuote, che un campo
      // svuotato lascia al posto di undefined: spedirle farebbe fallire la
      // richiesta con un 400, perche' il backend pretende z.number().
      const valorizzate = misureValorizzate(misurazioni)
      if (Object.keys(valorizzate).length === 0 || !user.profile) return

      const { api } = useApi()
      await api('/api/physical-checks', {
        method: 'POST',
        body: {
          client_id: user.profile.id,
          recorded_at: new Date().toISOString(),
          ...valorizzate,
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
        <UFormField v-for="m in CAMPI_MISURA" :key="m.chiave" :label="m.label">
          <UInput
            v-model="r[m.chiave]"
            type="number"
            step="0.1"
            :placeholder="m.segnaposto"
            class="w-full"
          >
            <template #trailing>
              <span class="text-xs text-dimmed">{{ m.unita }}</span>
            </template>
          </UInput>
        </UFormField>
      </div>

      <UAlert
        v-if="problemi.length"
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="problemi.length === 1 ? 'Controlla questo punto' : 'Controlla questi punti'"
      >
        <template #description>
          <ul class="list-inside list-disc space-y-1">
            <li v-for="p in problemi" :key="p">{{ p }}</li>
          </ul>
        </template>
      </UAlert>
    </div>
  </OnboardingCard>
</template>
