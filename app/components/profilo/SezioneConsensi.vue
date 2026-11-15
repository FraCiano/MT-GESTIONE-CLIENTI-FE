<script setup lang="ts">
import type { Profilo } from '~/types/profilo'

/**
 * I consensi. L'onboarding ha promesso che si possono revocare in qualsiasi
 * momento: questa è la pagina che mantiene la promessa.
 *
 *  - dati biometrici e comunicazioni: si attivano e si revocano qui, e si
 *    salvano subito. Revocare il biometrico chiede conferma e spiega cosa
 *    comporta, onestamente;
 *  - consenso di base al trattamento: il backend non lo lascia modificare da
 *    questo endpoint (si presta alla registrazione). Si mostra in sola
 *    lettura, con l'indicazione di chi contattare.
 */
const props = defineProps<{ profilo: Profilo }>()
const emit = defineEmits<{ salvato: [aggiornato: Profilo] }>()

const { api } = useApi()
const toast = useToast()

const biometrico = ref(props.profilo.gdpr_biometric_consent)
const marketing = ref(props.profilo.gdpr_marketing_consent)
const inCorso = ref<'biometrico' | 'marketing' | null>(null)
const errore = ref<string | null>(null)
const confermaRevoca = ref(false)

async function salva(campo: 'gdpr_biometric_consent' | 'gdpr_marketing_consent', valore: boolean) {
  inCorso.value = campo === 'gdpr_biometric_consent' ? 'biometrico' : 'marketing'
  errore.value = null
  try {
    const aggiornato = await api<Profilo>('/api/users/me', { method: 'PATCH', body: { [campo]: valore } })
    biometrico.value = aggiornato.gdpr_biometric_consent
    marketing.value = aggiornato.gdpr_marketing_consent
    emit('salvato', aggiornato)
    toast.add({ title: valore ? 'Consenso dato' : 'Consenso revocato', icon: 'i-lucide-check', color: 'success' })
  }
  catch (err) {
    errore.value = (err as Error).message
    // L'interruttore torna dov'era: il cambiamento non è avvenuto.
    if (campo === 'gdpr_biometric_consent') biometrico.value = !valore
    else marketing.value = !valore
  }
  finally {
    inCorso.value = null
  }
}

function cambiaBiometrico(valore: boolean) {
  // Revocare ha conseguenze: si chiede conferma. Darlo no.
  if (!valore) { confermaRevoca.value = true; return }
  biometrico.value = true
  salva('gdpr_biometric_consent', true)
}

function revoca() {
  confermaRevoca.value = false
  biometrico.value = false
  salva('gdpr_biometric_consent', false)
}

function cambiaMarketing(valore: boolean) {
  marketing.value = valore
  salva('gdpr_marketing_consent', valore)
}
</script>

<template>
  <UPageCard title="Consensi" icon="i-lucide-shield-check">
    <div class="space-y-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="font-medium text-highlighted">Dati biometrici</p>
          <p class="text-sm text-muted">Misure, peso e foto, usati dal tuo trainer solo per seguire il tuo percorso.</p>
        </div>
        <USwitch
          :model-value="biometrico"
          :loading="inCorso === 'biometrico'"
          :disabled="inCorso !== null"
          aria-label="Consenso ai dati biometrici"
          @update:model-value="cambiaBiometrico"
        />
      </div>

      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="font-medium text-highlighted">Comunicazioni e iniziative</p>
          <p class="text-sm text-muted">Facoltativo: novità, iniziative e offerte del tuo trainer.</p>
        </div>
        <USwitch
          :model-value="marketing"
          :loading="inCorso === 'marketing'"
          :disabled="inCorso !== null"
          aria-label="Consenso alle comunicazioni"
          @update:model-value="cambiaMarketing"
        />
      </div>

      <USeparator />

      <div class="flex items-start gap-3">
        <UIcon name="i-lucide-lock" class="mt-0.5 size-4 shrink-0 text-muted" />
        <p class="text-sm text-muted">
          <span class="font-medium text-default">Trattamento dei dati personali</span>:
          {{ profilo.gdpr_consent ? 'consenso dato alla registrazione' : 'consenso non registrato' }}.
          È necessario per usare il servizio: per revocarlo e chiudere l'account, contatta il tuo trainer.
        </p>
      </div>

      <UAlert v-if="errore" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Consenso non aggiornato" :description="errore" />
    </div>

    <UModal
      v-model:open="confermaRevoca"
      title="Revocare il consenso ai dati biometrici?"
      description="Il tuo trainer non potrà più usare misure, peso e foto per seguire il tuo percorso. I dati già raccolti restano conservati finché non chiedi di cancellarli. Potrai ridare il consenso quando vuoi."
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton color="neutral" variant="ghost" @click="confermaRevoca = false">Annulla</UButton>
          <UButton color="error" @click="revoca">Revoca il consenso</UButton>
        </div>
      </template>
    </UModal>
  </UPageCard>
</template>
