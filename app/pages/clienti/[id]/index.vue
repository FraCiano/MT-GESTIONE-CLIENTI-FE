<script setup lang="ts">
import type { ClienteDettaglio, PaginaUtenti } from '~/types/cliente'
import type { ProfiloAllenamento } from '~/types/profilo'
import { nomeCompleto } from '~/types/cliente'
import {
  DURATE, elencoDaTesto, ESPERIENZE, etichettaDi, ETICHETTE_STRESS, LIVELLI_ATTIVITA, LUOGHI,
  OBIETTIVI, ORE_SONNO,
} from '~/types/profilo'
import { numeroIt } from '~/types/misurazione'

definePageMeta({ layout: 'app', titolo: 'Cliente' })

/**
 * Il profilo di un cliente, visto dal trainer. In cima ciò che conta per la
 * sicurezza in sala (patologie, infortuni, intolleranze, consenso ai dati
 * biometrici), poi obiettivo, allenamento, contatti. L'amministratore assegna
 * qui il collaboratore che segue il cliente.
 */
const route = useRoute()
const id = computed(() => String(route.params.id))
const { api } = useApi()
const user = useUserStore()
const toast = useToast()
const { cliente: condiviso, aggiorna } = useCliente(id)

const allenamento = ref<ProfiloAllenamento | null>(null)
const erroreAllenamento = ref(false)

async function caricaAllenamento() {
  try {
    allenamento.value = await api<ProfiloAllenamento>(`/api/users/me/training-profile?clientId=${encodeURIComponent(id.value)}`)
  }
  catch { erroreAllenamento.value = true }
}

// ── Collaboratore (solo amministratore) ─────────────────────
const NESSUNO = '__nessuno__'
const collaboratori = ref<{ label: string, value: string }[]>([])
const scelto = ref<string>(NESSUNO)
// La scelta parte dal collaboratore attuale, e si riallinea quando il cliente
// arriva o cambia (per esempio dopo un'assegnazione).
watch(() => condiviso.value?.collaborator_id, (c) => { scelto.value = c ?? NESSUNO }, { immediate: true })
const assegnazione = ref(false)
const erroreAssegnazione = ref<string | null>(null)

async function caricaCollaboratori() {
  if (!user.isAdmin) return
  const r = await api<PaginaUtenti>('/api/users?role=COLLABORATOR&pageSize=100')
  collaboratori.value = [{ label: 'Nessun collaboratore', value: NESSUNO }, ...r.users.map(c => ({ label: nomeCompleto(c), value: c.id }))]
}

onMounted(() => { caricaCollaboratori().catch(() => {}) })

// Il profilo di allenamento si chiede SOLO dopo che la testata ha confermato
// il cliente: una pagina non deve chiedere dati di un cliente prima di sapere
// che l'utente può vederlo (per un collaboratore, un cliente altrui è "non
// trovato" e qui non parte nessuna richiesta).
watch(() => condiviso.value?.id, (c) => { if (c === id.value) caricaAllenamento() }, { immediate: true })

function nomeCollaboratore(c: ClienteDettaglio): string | null {
  if (!c.collaborator_id) return null
  if (c.collaborator_id === user.profile?.id) return 'Tu'
  return collaboratori.value.find(x => x.value === c.collaborator_id)?.label ?? 'Un collaboratore'
}

async function assegna(c: ClienteDettaglio) {
  assegnazione.value = true
  erroreAssegnazione.value = null
  try {
    const collaboratorId = scelto.value === NESSUNO ? null : scelto.value
    const aggiornato = await api<ClienteDettaglio>(`/api/users/${encodeURIComponent(c.id)}/collaborator`, { method: 'PATCH', body: { collaboratorId } })
    aggiorna(aggiornato)
    toast.add({ title: collaboratorId ? 'Collaboratore assegnato' : 'Assegnazione rimossa', icon: 'i-lucide-check', color: 'success' })
  }
  catch (err) {
    erroreAssegnazione.value = (err as Error).message
  }
  finally {
    assegnazione.value = false
  }
}

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const riga = (label: string, valore: string | null | undefined) => ({ label, valore: valore || null })
</script>

<template>
  <ClienteTestata :id="id" v-slot="{ cliente }">
    <!-- Prima ciò che conta per la sicurezza in sala. -->
    <UAlert
      v-if="!cliente.gdpr_biometric_consent"
      color="warning"
      variant="subtle"
      icon="i-lucide-shield-alert"
      title="Nessun consenso ai dati biometrici"
      description="Il cliente non ha dato (o ha revocato) il consenso: misure, peso e foto non andrebbero raccolti né usati."
    />

    <UPageCard title="Salute" icon="i-lucide-heart-pulse">
      <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-muted">Patologie o condizioni</dt>
          <dd class="whitespace-pre-line text-highlighted">{{ cliente.pathologies || 'Nessuna indicata' }}</dd>
        </div>
        <div>
          <dt class="text-muted">Intolleranze o allergie</dt>
          <dd class="whitespace-pre-line text-highlighted">{{ cliente.food_intolerances || 'Nessuna indicata' }}</dd>
        </div>
        <div v-if="allenamento" class="sm:col-span-2">
          <dt class="text-muted">Infortuni o dolori ricorrenti</dt>
          <dd class="text-highlighted">
            <template v-if="allenamento.has_injuries">
              {{ elencoDaTesto(allenamento.injury_areas).join(', ') || 'Sì, zone non indicate' }}
              <span v-if="allenamento.injury_notes" class="block text-muted">{{ allenamento.injury_notes }}</span>
            </template>
            <template v-else-if="allenamento.has_injuries === false">Nessuno</template>
            <template v-else>Non indicato</template>
          </dd>
        </div>
      </dl>
    </UPageCard>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <UPageCard title="Obiettivo e stile di vita" icon="i-lucide-target">
        <dl class="space-y-2 text-sm">
          <div v-for="r in [
            riga('Obiettivo', etichettaDi(OBIETTIVI, cliente.lifestyle_goal)),
            riga('Attività quotidiana', etichettaDi(LIVELLI_ATTIVITA, cliente.activity_level)),
            riga('Allenamenti a settimana', cliente.training_frequency),
            riga('Altezza', cliente.height ? `${numeroIt(cliente.height)} cm` : null),
          ]" :key="r.label" class="flex justify-between gap-4">
            <dt class="text-muted">{{ r.label }}</dt>
            <dd class="text-right font-medium" :class="r.valore ? 'text-highlighted' : 'text-dimmed'">{{ r.valore ?? '—' }}</dd>
          </div>
        </dl>
      </UPageCard>

      <UPageCard title="Profilo di allenamento" icon="i-lucide-dumbbell">
        <p v-if="erroreAllenamento" class="text-sm text-muted">Non disponibile al momento.</p>
        <dl v-else-if="allenamento" class="space-y-2 text-sm">
          <div v-for="r in [
            riga('Esperienza', etichettaDi(ESPERIENZE, allenamento.experience_level)),
            riga('Dove si allena', etichettaDi(LUOGHI, allenamento.training_place)),
            riga('Attrezzatura', allenamento.equipment),
            riga('Durata seduta', etichettaDi(DURATE, allenamento.session_duration)),
            riga('Sonno', etichettaDi(ORE_SONNO, allenamento.sleep_hours)),
            riga('Stress', allenamento.stress_level ? ETICHETTE_STRESS[allenamento.stress_level] : null),
            riga('Lavoro', allenamento.occupation),
          ]" :key="r.label" class="flex justify-between gap-4">
            <dt class="text-muted">{{ r.label }}</dt>
            <dd class="text-right font-medium" :class="r.valore ? 'text-highlighted' : 'text-dimmed'">{{ r.valore ?? '—' }}</dd>
          </div>
        </dl>
        <USkeleton v-else class="h-24 w-full" />
      </UPageCard>

      <UPageCard title="Contatti" icon="i-lucide-contact">
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-muted">Telefono</dt>
            <dd>
              <ULink v-if="cliente.phone" :to="`tel:${cliente.phone.replace(/[^\d+]/g, '')}`" class="font-medium text-primary">{{ cliente.phone }}</ULink>
              <span v-else class="text-dimmed">—</span>
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-muted">Data di nascita</dt>
            <dd class="font-medium" :class="cliente.birth_date ? 'text-highlighted' : 'text-dimmed'">{{ cliente.birth_date ? formatoData.format(new Date(`${cliente.birth_date.slice(0, 10)}T12:00:00`)) : '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-muted">Iscritto il</dt>
            <dd class="font-medium text-highlighted">{{ formatoData.format(new Date(cliente.created_at)) }}</dd>
          </div>
        </dl>
      </UPageCard>

      <UPageCard title="Collaboratore" icon="i-lucide-user-check">
        <div class="space-y-3">
          <p class="text-sm">
            <span class="text-muted">Seguito da: </span>
            <span class="font-medium text-highlighted">{{ nomeCollaboratore(cliente) ?? 'nessuno' }}</span>
          </p>
          <template v-if="user.isAdmin">
            <div class="flex flex-col gap-2 sm:flex-row">
              <USelect
                :model-value="scelto"
                :items="collaboratori"
                class="w-full sm:flex-1"
                aria-label="Scegli il collaboratore"
                @update:model-value="(v: string) => { scelto = v }"
              />
              <UButton
                :loading="assegnazione"
                :disabled="scelto === (cliente.collaborator_id ?? NESSUNO)"
                @click="assegna(cliente)"
              >
                Salva
              </UButton>
            </div>
            <p class="text-xs text-muted">Il collaboratore assegnato vede e modifica schede, misurazioni e appuntamenti di questo cliente.</p>
            <UAlert v-if="erroreAssegnazione" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Assegnazione non riuscita" :description="erroreAssegnazione" />
          </template>
        </div>
      </UPageCard>
    </div>
  </ClienteTestata>
</template>
