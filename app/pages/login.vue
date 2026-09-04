<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent, AuthFormField, ButtonProps } from '@nuxt/ui'

// L'accesso vero e proprio vive nello store: questa pagina si occupa solo
// del modulo e di mostrare l'esito. Cosi' la stessa logica e' riutilizzabile
// da qualunque altro punto dell'applicazione.
const user = useUserStore()

// Lo schema descrive che forma devono avere i dati. UAuthForm lo usa da solo
// per validare i campi e mostrare i messaggi sotto ciascuno di essi, senza
// che parta nessuna chiamata al backend.
const schema = z.object({
  email: z.email('Indirizzo email non valido'),
  password: z.string().min(1, 'La password e\' obbligatoria'),
})

type LoginSchema = z.output<typeof schema>

const fields: AuthFormField[] = [
  {
    name: 'email',
    type: 'email',
    label: 'Email',
    placeholder: 'nome@markustank.com',
    required: true,
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    placeholder: 'La tua password',
    required: true,
  },
]

// Accesso con Google: il pulsante c'e', il backend no. Vedi onGoogleClick.
const providers: ButtonProps[] = [
  {
    label: 'Continua con Google',
    icon: 'i-simple-icons-google',
    color: 'neutral',
    variant: 'subtle',
    block: true,
    onClick: onGoogleClick,
  },
]

const loading = ref(false)
const errorMessage = ref<string | null>(null)
const infoMessage = ref<string | null>(null)

async function onSubmit(payload: FormSubmitEvent<LoginSchema>) {
  loading.value = true
  errorMessage.value = null
  infoMessage.value = null

  try {
    await user.login(payload.data.email, payload.data.password)

    // Destinazione provvisoria: la dashboard non esiste ancora.
    await navigateTo('/')
  }
  catch (err) {
    // Il composable ha gia' tradotto l'errore in un messaggio leggibile.
    errorMessage.value = (err as Error).message
  }
  finally {
    loading.value = false
  }
}

function onGoogleClick() {
  // Il backend espone solo login e signup con email e password: non esiste
  // alcun endpoint OAuth, ne' il provider Google e' configurato su Supabase.
  // Meglio dirlo apertamente che lasciare un pulsante che sembra funzionare.
  errorMessage.value = null
  infoMessage.value = 'L\'accesso con Google non e\' ancora disponibile: '
    + 'il backend non espone endpoint OAuth. Per ora usa email e password.'
}
</script>

<template>
  <main class="min-h-screen flex items-center justify-center bg-elevated/40 p-4 sm:p-6">
    <div class="w-full max-w-sm space-y-4">
      <UAlert
        v-if="errorMessage"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        title="Accesso non riuscito"
        :description="errorMessage"
      />

      <UAlert
        v-if="infoMessage"
        color="info"
        variant="subtle"
        icon="i-lucide-info"
        title="Non ancora disponibile"
        :description="infoMessage"
      />

      <UPageCard>
        <UAuthForm
          :schema="schema"
          :fields="fields"
          :providers="providers"
          :loading="loading"
          title="MT Gestione Clienti"
          description="Inserisci le tue credenziali per accedere."
          icon="i-lucide-dumbbell"
          separator="oppure"
          :submit="{ label: 'Accedi' }"
          @submit="onSubmit"
        >
          <template #footer>
            <p class="text-center text-sm text-muted">
              Non hai un account?
              <ULink to="/registrazione" class="text-primary font-medium">Registrati</ULink>
            </p>
          </template>
        </UAuthForm>
      </UPageCard>
    </div>
  </main>
</template>
