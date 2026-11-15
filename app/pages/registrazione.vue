<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'

// Registrazione: solo i dati che servono a creare l'account.
// Peso, altezza e occupazione sono stati tolti di proposito e verranno chiesti
// in un onboarding successivo al primo accesso: il backend oggi li ignora e
// non ha dove metterli. Vedi Attention.md, punto 1.
const { raw } = useApi()
const user = useUserStore()

const oggi = new Date().toISOString().slice(0, 10)

const schema = z.object({
  nome: z.string().min(1, 'Il nome e\' obbligatorio'),
  cognome: z.string().min(1, 'Il cognome e\' obbligatorio'),
  email: z.email('Indirizzo email non valido'),
  password: z.string().min(8, 'Almeno 8 caratteri'),
  dataNascita: z.string()
    .min(1, 'La data di nascita e\' obbligatoria')
    .refine(v => v < oggi, 'La data deve essere nel passato'),
  telefono: z.string().regex(/^[0-9+\s]{6,20}$/, 'Numero di telefono non valido'),
  // boolean con refine e non literal(true): la validazione rifiuta comunque
  // il valore false, ma il tipo resta boolean, che e' quello che una casella
  // di spunta puo' davvero contenere.
  allowGdpr: z.boolean().refine(v => v, 'Il consenso e\' obbligatorio per registrarsi'),
})

type SignupSchema = z.output<typeof schema>

const state = reactive<Partial<SignupSchema>>({
  nome: undefined,
  cognome: undefined,
  email: undefined,
  password: undefined,
  dataNascita: undefined,
  telefono: undefined,
  allowGdpr: false,
})

const loading = ref(false)
const errorMessage = ref<string | null>(null)
const done = ref(false)

async function onSubmit(event: FormSubmitEvent<SignupSchema>) {
  loading.value = true
  errorMessage.value = null

  try {
    // raw e non api: il signup risponde { success, message } e non
    // { success, data }, quindi non c'e' nessun data da srotolare.
    await raw('/api/public/auth/signup', {
      method: 'POST',
      body: event.data,
    })
  }
  catch (err) {
    // Il composable ha gia' tradotto l'errore in un messaggio leggibile.
    errorMessage.value = (err as Error).message
    loading.value = false
    return
  }

  // Account creato. Il signup non restituisce alcun token, quindi si esegue
  // l'accesso con le stesse credenziali appena usate: cosi' si arriva
  // all'onboarding senza chiedere di digitarle una seconda volta.
  try {
    await user.login(event.data.email, event.data.password)
    await navigateTo('/onboarding')
  }
  catch {
    // L'account esiste comunque: si mostra la conferma e si rimanda
    // all'accesso manuale.
    done.value = true
  }
  finally {
    loading.value = false
  }
}

</script>

<template>
  <main class="min-h-screen flex items-center justify-center bg-elevated/40 p-4 sm:p-6">
    <div class="w-full max-w-xl space-y-4">
      <UAlert
        v-if="errorMessage"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        title="Registrazione non riuscita"
        :description="errorMessage"
      />

      <!-- Esito positivo: il modulo sparisce, resta la conferma. -->
      <UPageCard v-if="done">
        <div class="space-y-4 text-center">
          <UIcon name="i-lucide-circle-check" class="size-10 text-primary" />
          <h1 class="text-xl font-semibold text-highlighted">Registrazione completata</h1>
          <p class="text-muted">
            L'account e' stato creato. Ora puoi accedere con le tue credenziali.
          </p>
          <UButton to="/login" icon="i-lucide-log-in" block size="lg">
            Vai all'accesso
          </UButton>
        </div>
      </UPageCard>

      <UPageCard v-else>
        <div class="mb-6 space-y-1">
          <h1 class="text-xl font-semibold text-highlighted">Crea il tuo account</h1>
          <p class="text-sm text-muted">
            I dati servono a impostare il tuo profilo di allenamento.
          </p>
        </div>

        <UForm :schema="schema" :state="state" class="space-y-4" @submit="onSubmit">
          <!-- Una colonna sul telefono, due dal tablet in su. -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <UFormField label="Nome" name="nome" required>
              <UInput v-model="state.nome" placeholder="Mario" class="w-full" />
            </UFormField>

            <UFormField label="Cognome" name="cognome" required>
              <UInput v-model="state.cognome" placeholder="Rossi" class="w-full" />
            </UFormField>
          </div>

          <UFormField label="Email" name="email" required>
            <UInput v-model="state.email" type="email" placeholder="nome@esempio.it" class="w-full" />
          </UFormField>

          <UFormField
            label="Password" name="password" required
            help="Almeno 8 caratteri."
          >
            <UInput v-model="state.password" type="password" class="w-full" />
          </UFormField>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <UFormField label="Data di nascita" name="dataNascita" required>
              <UInput v-model="state.dataNascita" type="date" :max="oggi" class="w-full" />
            </UFormField>

            <UFormField label="Telefono" name="telefono" required>
              <UInput v-model="state.telefono" type="tel" placeholder="333 1234567" class="w-full" />
            </UFormField>
          </div>

          <UFormField name="allowGdpr">
            <UCheckbox
              v-model="state.allowGdpr"
              label="Acconsento al trattamento dei miei dati personali"
              description="Necessario per creare l'account e conservare i tuoi dati di allenamento."
            />
          </UFormField>

          <UButton type="submit" :loading="loading" block size="lg">
            Registrati
          </UButton>

          <p class="text-center text-sm text-muted">
            Hai gia' un account?
            <ULink to="/login" class="text-primary font-medium">Accedi</ULink>
          </p>
        </UForm>
      </UPageCard>
    </div>
  </main>
</template>
