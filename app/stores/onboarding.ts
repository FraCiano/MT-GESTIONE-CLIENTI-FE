/**
 * Store dell'onboarding.
 *
 * Tiene le risposte mentre l'utente attraversa le schermate, calcola la
 * percentuale di completamento e si occupa del salvataggio.
 *
 * Serve uno store perché le schermate sono pagine distinte: passando da una
 * all'altra il componente viene distrutto, e senza un contenitore esterno le
 * risposte andrebbero perse a ogni passaggio.
 *
 * I dati finiscono in tre posti diversi, ed è per questo che il salvataggio
 * è diviso in tre funzioni:
 *   - consensi e altezza   -> mt_users        (PATCH /api/users/me)
 *   - peso e misure        -> mt_physical_checks (POST /api/physical-checks)
 *   - tutto il resto       -> mt_training_profiles
 *                             (PATCH /api/users/me/training-profile)
 */

// L'ordine delle schermate. Da qui si ricavano percentuale, avanti e indietro:
// aggiungere o togliere un passo significa toccare solo questo elenco.
export const PASSI = [
  { path: '/onboarding/consensi', titolo: 'Consensi' },
  { path: '/onboarding/misure', titolo: 'Le tue misure' },
  { path: '/onboarding/obiettivo', titolo: 'Obiettivo' },
  { path: '/onboarding/esperienza', titolo: 'Esperienza' },
  { path: '/onboarding/attrezzatura', titolo: 'Dove ti alleni' },
  { path: '/onboarding/disponibilita', titolo: 'Disponibilità' },
  { path: '/onboarding/salute', titolo: 'Salute' },
  { path: '/onboarding/stile-di-vita', titolo: 'Stile di vita' },
  { path: '/onboarding/recupero', titolo: 'Recupero' },
] as const

export type Risposte = {
  // passo 1 — consensi
  gdpr_biometric_consent: boolean
  gdpr_marketing_consent: boolean
  // passo 2 — misure
  height: number | undefined
  weight: number | undefined
  waist: number | undefined
  hips: number | undefined
  chest: number | undefined
  left_arm_cm: number | undefined
  right_arm_cm: number | undefined
  left_thigh_cm: number | undefined
  right_thigh_cm: number | undefined
  // passi 3-9 — profilo di allenamento
  lifestyle_goal: string | undefined
  experience_level: string | undefined
  training_place: string | undefined
  equipment: string | undefined
  training_frequency: string | undefined
  session_duration: string | undefined
  has_injuries: boolean | undefined
  injury_areas: string | undefined
  injury_notes: string | undefined
  pathologies: string | undefined
  activity_level: string | undefined
  occupation: string | undefined
  sleep_hours: string | undefined
  stress_level: number | undefined
}

const RISPOSTE_INIZIALI: Risposte = {
  gdpr_biometric_consent: false,
  gdpr_marketing_consent: false,
  height: undefined, weight: undefined, waist: undefined, hips: undefined,
  chest: undefined, left_arm_cm: undefined, right_arm_cm: undefined,
  left_thigh_cm: undefined, right_thigh_cm: undefined,
  lifestyle_goal: undefined, experience_level: undefined,
  training_place: undefined, equipment: undefined,
  training_frequency: undefined, session_duration: undefined,
  has_injuries: undefined, injury_areas: undefined, injury_notes: undefined,
  pathologies: undefined, activity_level: undefined, occupation: undefined,
  sleep_hours: undefined, stress_level: undefined,
}

export const useOnboardingStore = defineStore('onboarding', () => {
  const risposte = reactive<Risposte>({ ...RISPOSTE_INIZIALI })
  const salvataggio = ref(false)

  // L'ultimo salvataggio rifiutato dal backend, con il motivo. Finché c'è,
  // si resta sulla schermata: andare avanti farebbe perdere i dati in
  // silenzio. Sparisce al tentativo successivo o cambiando schermata.
  const erroreSalvataggio = ref<string | null>(null)

  const route = useRoute()
  watch(() => route.path, () => { erroreSalvataggio.value = null })

  const indiceCorrente = computed(() =>
    PASSI.findIndex(p => p.path === route.path))

  const numeroPasso = computed(() => indiceCorrente.value + 1)
  const totalePassi = computed(() => PASSI.length)

  const percentuale = computed(() => {
    // La schermata finale non e' un passo dell'elenco, ma la barra deve
    // mostrare il percorso concluso.
    if (route.path === '/onboarding/completato') return 100
    if (indiceCorrente.value < 0) return 0
    return Math.round((numeroPasso.value / totalePassi.value) * 100)
  })

  const passoPrecedente = computed(() =>
    indiceCorrente.value > 0 ? PASSI[indiceCorrente.value - 1]!.path : null)

  const passoSuccessivo = computed(() =>
    indiceCorrente.value >= 0 && indiceCorrente.value < PASSI.length - 1
      ? PASSI[indiceCorrente.value + 1]!.path
      : null)

  /** Toglie le chiavi non valorizzate: il backend fa aggiornamenti parziali. */
  function soloValorizzati(oggetto: Record<string, unknown>) {
    return Object.fromEntries(
      Object.entries(oggetto).filter(([, v]) => v !== undefined && v !== ''),
    )
  }

  /** Salva i campi che appartengono al profilo utente (mt_users). */
  async function salvaProfilo(campi: Record<string, unknown>) {
    const dati = soloValorizzati(campi)
    if (Object.keys(dati).length === 0) return
    const { api } = useApi()
    await api('/api/users/me', { method: 'PATCH', body: dati })
  }

  /** Salva i campi del profilo di allenamento (mt_training_profiles). */
  async function salvaAllenamento(campi: Record<string, unknown>) {
    const dati = soloValorizzati(campi)
    if (Object.keys(dati).length === 0) return
    const { api } = useApi()
    await api('/api/users/me/training-profile', { method: 'PATCH', body: dati })
  }

  /**
   * Salva un passo e passa al successivo. Se il backend rifiuta, si resta
   * sulla schermata con il motivo in vista: i dati sono ancora nei campi e
   * basta correggere e riprovare.
   */
  async function salvaEProsegui(salvataggi: Array<() => Promise<void>>) {
    salvataggio.value = true
    erroreSalvataggio.value = null
    try {
      for (const salva of salvataggi) {
        await salva()
      }
    }
    catch (err) {
      erroreSalvataggio.value = (err as Error).message || 'Salvataggio non riuscito. Riprova.'
      return
    }
    finally {
      salvataggio.value = false
    }

    if (passoSuccessivo.value) {
      await navigateTo(passoSuccessivo.value)
    }
    else {
      await navigateTo('/onboarding/completato')
    }
  }

  /** Salta il passo corrente senza salvare nulla. */
  async function salta() {
    if (passoSuccessivo.value) await navigateTo(passoSuccessivo.value)
    else await navigateTo('/onboarding/completato')
  }

  return {
    risposte, salvataggio, erroreSalvataggio,
    numeroPasso, totalePassi, percentuale,
    passoPrecedente, passoSuccessivo,
    salvaProfilo, salvaAllenamento, salvaEProsegui, salta,
  }
})
