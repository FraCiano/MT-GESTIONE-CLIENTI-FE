<script setup lang="ts">
// Pagina iniziale, segnaposto: serve a verificare che il progetto sia avviato correttamente.
// L'impalcatura vera (menu per ruolo, area contenuto) e' competenza del Lead.
const config = useRuntimeConfig()
const token = useCookie<string | null>('mt_token')
</script>

<template>
  <main class="min-h-screen flex items-center justify-center bg-elevated/40 p-6">
    <div class="w-full max-w-lg space-y-6 text-center">
      <div>
        <h1 class="text-3xl font-bold text-highlighted">MT Gestione Clienti</h1>
        <p class="mt-2 text-muted">Frontend — Fase 0</p>
      </div>

      <UPageCard>
        <div class="space-y-3 text-left text-sm">
          <div>
            <p class="font-medium text-highlighted">Backend configurato su</p>
            <code class="text-muted">{{ config.public.apiBase }}</code>
          </div>
          <div>
            <p class="font-medium text-highlighted">Token in memoria</p>
            <code class="text-muted">{{ token ? `${token.slice(0, 24)}…` : 'nessuno' }}</code>
          </div>
        </div>
      </UPageCard>

      <UButton to="/login" icon="i-lucide-log-in" size="lg">
        Vai alla pagina di accesso
      </UButton>
    </div>
  </main>
</template>
