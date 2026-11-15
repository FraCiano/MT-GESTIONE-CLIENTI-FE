<script setup lang="ts">
import type { Profilo, ProfiloAllenamento } from '~/types/profilo'

definePageMeta({ layout: 'app', titolo: 'Il mio profilo' })

/**
 * Il profilo dell'utente collegato. Quattro sezioni indipendenti, ognuna con
 * il suo "Salva": un errore in una non blocca le altre, e ognuna manda solo i
 * campi cambiati. Obiettivi, allenamento e consensi riguardano solo il
 * cliente.
 *
 * Il cambio password non c'è perché il backend non ha un endpoint per farlo:
 * lo si dice, invece di nasconderlo.
 */
const { api } = useApi()
const user = useUserStore()

const profilo = ref<Profilo | null>(null)
const allenamento = ref<ProfiloAllenamento | null>(null)
const caricamento = ref(true)
const errore = ref<string | null>(null)

async function carica() {
  caricamento.value = true
  errore.value = null
  try {
    const [p, a] = await Promise.all([
      api<Profilo>('/api/users/me'),
      user.isClient ? api<ProfiloAllenamento>('/api/users/me/training-profile') : Promise.resolve(null),
    ])
    profilo.value = p
    allenamento.value = a
  }
  catch (err) {
    errore.value = (err as Error).message
  }
  finally {
    caricamento.value = false
  }
}

onMounted(carica)

const ETICHETTA_RUOLO: Record<string, string> = { ADMIN: 'Amministratore', COLLABORATOR: 'Collaboratore', CLIENTE: 'Cliente' }
const formatoData = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })
const nomeCompleto = computed(() => [profilo.value?.name, profilo.value?.surname].filter(Boolean).join(' '))
</script>

<template>
  <div class="mx-auto w-full max-w-3xl space-y-4">
    <StatoCaricamento v-if="caricamento" :righe="4" />
    <StatoErrore v-else-if="errore" :messaggio="errore" @riprova="carica" />

    <template v-else-if="profilo">
      <UPageCard>
        <div class="flex items-center gap-4">
          <UAvatar :alt="nomeCompleto" size="xl" />
          <div class="min-w-0">
            <h2 class="truncate text-xl font-semibold text-highlighted">{{ nomeCompleto }}</h2>
            <p class="text-sm text-muted">
              {{ ETICHETTA_RUOLO[profilo.role] ?? profilo.role }}
              <template v-if="user.profile?.email"> · {{ user.profile.email }}</template>
            </p>
            <p class="text-xs text-dimmed">Iscritto da {{ formatoData.format(new Date(profilo.created_at)) }}</p>
          </div>
        </div>
      </UPageCard>

      <ProfiloSezioneDati :profilo="profilo" :cliente="user.isClient" @salvato="p => profilo = p" />

      <template v-if="user.isClient">
        <ProfiloSezioneObiettivi :profilo="profilo" @salvato="p => profilo = p" />
        <ProfiloSezioneAllenamento v-if="allenamento" :allenamento="allenamento" @salvato="a => allenamento = a" />
        <ProfiloSezioneConsensi :profilo="profilo" @salvato="p => profilo = p" />
      </template>

      <UPageCard title="Accesso" icon="i-lucide-key-round">
        <div class="space-y-3">
          <p class="text-sm text-muted">
            Il cambio della password non è ancora disponibile dall'app: se ti serve, chiedi al tuo trainer.
          </p>
          <UButton color="neutral" variant="outline" icon="i-lucide-log-out" @click="user.logout()">
            Esci
          </UButton>
        </div>
      </UPageCard>
    </template>
  </div>
</template>
