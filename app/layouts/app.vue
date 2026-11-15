<script setup lang="ts">
/**
 * Impalcatura dell'applicazione: menu laterale su schermi larghi, che diventa
 * un pannello a scomparsa sul telefono. UDashboardSidebar gestisce da sola il
 * passaggio fra le due forme, quindi non serve scrivere niente di specifico
 * per il responsive.
 *
 * Le voci del menu cambiano in base al ruolo. Ricorda pero' che nascondere
 * una voce non protegge la pagina: la protezione vera e' nel middleware.
 */
const user = useUserStore()
const route = useRoute()

type Voce = { label: string, icon: string, to: string }

const vociCliente: Voce[] = [
  { label: 'Home', icon: 'i-lucide-house', to: '/' },
  { label: 'Le mie misurazioni', icon: 'i-lucide-ruler', to: '/check-fisici' },
  { label: 'La mia scheda', icon: 'i-lucide-clipboard-list', to: '/scheda' },
  { label: 'Diario', icon: 'i-lucide-notebook-pen', to: '/diario' },
  { label: 'Alimentazione', icon: 'i-lucide-apple', to: '/nutrizione' },
  { label: 'Appuntamenti', icon: 'i-lucide-calendar-days', to: '/appuntamenti' },
  { label: 'Esercizi', icon: 'i-lucide-dumbbell', to: '/esercizi' },
]

const vociGestione: Voce[] = [
  { label: 'Home', icon: 'i-lucide-house', to: '/' },
  { label: 'Clienti', icon: 'i-lucide-users', to: '/clienti' },
  { label: 'Agenda', icon: 'i-lucide-calendar-days', to: '/agenda' },
  { label: 'Esercizi', icon: 'i-lucide-dumbbell', to: '/esercizi' },
]

// Finché il ruolo non è noto si mostra il menu del cliente: è quello che
// riguarda la maggior parte delle persone che useranno l'applicazione.
const voci = computed(() =>
  (user.isAdmin || user.isCollaborator) ? vociGestione : vociCliente)

const menu = computed(() => [voci.value.map(v => ({
  ...v,
  active: v.to === '/' ? route.path === '/' : route.path.startsWith(v.to),
}))])

const etichettaRuolo: Record<string, string> = {
  ADMIN: 'Amministratore',
  COLLABORATOR: 'Collaboratore',
  CLIENTE: 'Cliente',
}
</script>

<template>
  <UDashboardGroup>
    <UDashboardSidebar collapsible resizable :ui="{ footer: 'border-t border-default' }">
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-dumbbell" class="size-6 text-primary" />
          <span class="truncate font-semibold text-highlighted">MT Gestione Clienti</span>
        </div>
      </template>

      <template #default>
        <UNavigationMenu :items="menu" orientation="vertical" />
      </template>

      <template #footer>
        <div class="w-full space-y-2">
          <!-- Nome e avatar portano al profilo: è il punto dove lo si cerca. -->
          <NuxtLink
            v-if="user.profile"
            to="/profilo"
            class="flex min-w-0 items-center gap-2 rounded-md px-1 py-1 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Il tuo profilo"
          >
            <UAvatar :alt="user.profile.fullName" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-highlighted">
                {{ user.profile.fullName }}
              </p>
              <p class="truncate text-xs text-muted">
                {{ user.role ? etichettaRuolo[user.role] : '' }}
              </p>
            </div>
          </NuxtLink>
          <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-log-out"
            block
            @click="user.logout()"
          >
            Esci
          </UButton>
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel>
      <template #header>
        <UDashboardNavbar :title="$route.meta.titolo as string ?? ''">
          <template #leading>
            <UDashboardSidebarCollapse />
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <slot />
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>
