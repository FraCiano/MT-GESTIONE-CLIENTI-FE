/**
 * Tutto ciò che descrive una misurazione fisica, in un punto solo: la forma del
 * dato, l'elenco dei campi con etichette e limiti, e la normalizzazione dei
 * valori prima di spedirli al backend.
 *
 * Sta qui e non dentro le pagine perché elenco, dettaglio, modulo e onboarding
 * devono ragionare sugli stessi campi: quando ne aggiungeremo uno (per esempio
 * il collo, o la massa grassa) va toccato soltanto questo file.
 */

/** Una riga di mt_physical_checks, come la restituisce il backend. */
export type CheckFisico = {
  id: string
  client_id: string
  recorded_at: string
  weight: number | null
  waist: number | null
  hips: number | null
  chest: number | null
  left_arm_cm: number | null
  right_arm_cm: number | null
  left_thigh_cm: number | null
  right_thigh_cm: number | null
  notes: string | null
}

/** Le sole chiavi numeriche: le uniche misurabili e confrontabili. */
export type ChiaveMisura =
  | 'weight' | 'chest' | 'waist' | 'hips'
  | 'left_arm_cm' | 'right_arm_cm' | 'left_thigh_cm' | 'right_thigh_cm'

export type CampoMisura = {
  chiave: ChiaveMisura
  /** Etichetta piena, per il modulo. */
  label: string
  /** Etichetta corta, per le schede e gli elenchi. */
  breve: string
  unita: 'kg' | 'cm'
  segnaposto: string
  min: number
  max: number
}

/**
 * I limiti non rendono obbligatorio nessun campo: servono solo a intercettare
 * gli errori di battitura. "785" invece di "78.5" resterebbe per sempre nello
 * storico e falserebbe ogni confronto successivo; sono larghi di proposito, per
 * non respingere un dato legittimo fuori dalla media.
 */
export const CAMPI_MISURA: readonly CampoMisura[] = [
  { chiave: 'weight', label: 'Peso', breve: 'Peso', unita: 'kg', segnaposto: '75', min: 20, max: 400 },
  { chiave: 'chest', label: 'Torace', breve: 'Torace', unita: 'cm', segnaposto: '100', min: 30, max: 250 },
  { chiave: 'waist', label: 'Vita', breve: 'Vita', unita: 'cm', segnaposto: '82', min: 30, max: 250 },
  { chiave: 'hips', label: 'Fianchi', breve: 'Fianchi', unita: 'cm', segnaposto: '95', min: 30, max: 250 },
  { chiave: 'left_arm_cm', label: 'Braccio sinistro', breve: 'Braccio sx', unita: 'cm', segnaposto: '35', min: 10, max: 100 },
  { chiave: 'right_arm_cm', label: 'Braccio destro', breve: 'Braccio dx', unita: 'cm', segnaposto: '35', min: 10, max: 100 },
  { chiave: 'left_thigh_cm', label: 'Coscia sinistra', breve: 'Coscia sx', unita: 'cm', segnaposto: '55', min: 20, max: 150 },
  { chiave: 'right_thigh_cm', label: 'Coscia destra', breve: 'Coscia dx', unita: 'cm', segnaposto: '55', min: 20, max: 150 },
]

/** 70.9 -> "70,9": i numeri si mostrano con la virgola, come si scrivono in Italia. */
export function numeroIt(n: number): string {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(n)
}

/** Una variazione con il segno davanti: +0,4 / -0,8 / 0. */
export function variazioneIt(n: number): string {
  return n > 0 ? `+${numeroIt(n)}` : numeroIt(n)
}

/** Quello che può uscire da un <input type="number"> prima di essere ripulito. */
type ValoreGrezzo = number | string | null | undefined

/**
 * Converte un valore del modulo in numero, oppure in "niente".
 *
 * Serve perché un <input type="number"> svuotato NON restituisce undefined:
 * Nuxt UI passa il valore a looseToNumber di Vue, che su stringa vuota
 * restituisce la stringa stessa. Verificato eseguendolo:
 *     ''  -> ''        (stringa)
 *     '75' -> 75       (numero)
 *     '0'  -> 0        (numero, ed è falso: per questo il filtro non può
 *                       basarsi sulla verità del valore)
 * Spedire '' a uno z.number() del backend produce un 400 "Dati non validi".
 */
export function numeroOppureNiente(v: ValoreGrezzo): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

/** Delle misure grezze tiene solo quelle che sono numeri validi. */
export function misureValorizzate(
  grezzi: Partial<Record<ChiaveMisura, ValoreGrezzo>>,
): Partial<Record<ChiaveMisura, number>> {
  const pulite: Partial<Record<ChiaveMisura, number>> = {}
  for (const campo of CAMPI_MISURA) {
    const n = numeroOppureNiente(grezzi[campo.chiave])
    if (n !== undefined) pulite[campo.chiave] = n
  }
  return pulite
}

/**
 * Messaggi per i valori fuori limite. Restituisce un elenco vuoto se va tutto
 * bene: così chi chiama non deve distinguere fra "nessun errore" e "non
 * controllato".
 */
export function verificaLimiti(
  misure: Partial<Record<ChiaveMisura, number>>,
): string[] {
  const problemi: string[] = []
  for (const campo of CAMPI_MISURA) {
    const v = misure[campo.chiave]
    if (v === undefined) continue
    // Il backend pretende .positive(): zero e negativi vanno fermati qui, con
    // un messaggio comprensibile, invece di farli respingere con un 400.
    if (v <= 0) {
      problemi.push(`${campo.label}: deve essere un numero positivo.`)
    }
    else if (v < campo.min || v > campo.max) {
      problemi.push(
        `${campo.label}: ${v} ${campo.unita} non sembra un valore plausibile`
        + ` (atteso fra ${campo.min} e ${campo.max} ${campo.unita}).`,
      )
    }
  }
  return problemi
}

// ── Date ────────────────────────────────────────────────────
// Il backend vuole un ISO completo (z.string().datetime()), l'input di tipo
// date dà solo 'AAAA-MM-GG'. Le due conversioni stanno insieme per non
// perdere di vista che devono essere l'una l'inversa dell'altra.

/** 'AAAA-MM-GG' di oggi, per il valore iniziale e per il massimo dell'input. */
export function oggiInGiorno(): string {
  return giornoDaData(new Date())
}

/** Da ISO del backend a 'AAAA-MM-GG' locale, per precompilare la modifica. */
export function isoInGiorno(iso: string): string {
  return giornoDaData(new Date(iso))
}

/**
 * Da 'AAAA-MM-GG' a ISO completo, fissando il **mezzogiorno locale**.
 * Non è un vezzo: con la mezzanotte, uno scarto di fuso orario di una sola ora
 * sposta la misurazione al giorno prima o dopo. A mezzogiorno nessun fuso
 * realistico può cambiarle il giorno.
 */
export function giornoInIso(giorno: string): string {
  const [anno, mese, giornoDelMese] = giorno.split('-').map(Number)
  return new Date(anno!, mese! - 1, giornoDelMese!, 12, 0, 0).toISOString()
}

/** Si usano le parti LOCALI e non toISOString(), che è in UTC e sfaserebbe. */
function giornoDaData(d: Date): string {
  const mese = String(d.getMonth() + 1).padStart(2, '0')
  const giorno = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mese}-${giorno}`
}

// ── Costruzione del corpo della richiesta ───────────────────

export type EsitoCorpo =
  | { ok: true, corpo: Record<string, number | string | null> }
  | { ok: false, problemi: string[] }

/**
 * Da quello che c'è nel modulo al corpo della richiesta, validando.
 *
 * Sta qui e non dentro il componente per due motivi: è logica pura, quindi
 * collaudabile senza montare nulla, ed è il punto in cui creazione e modifica
 * si comportano in modo diverso. La differenza è sottile e vale scriverla:
 *
 *   - in CREAZIONE i campi vuoti si omettono, e le note non possono essere
 *     null, perché lo schema della POST è z.string().optional() senza
 *     .nullable(): un null darebbe 400;
 *   - in MODIFICA un campo svuotato è una cancellazione voluta e va mandato
 *     come null esplicito, perché per il backend l'assenza di un campo
 *     significa "non toccare". Senza questo passaggio, svuotare un campo non
 *     avrebbe alcun effetto visibile.
 */
export function corpoMisurazione(opzioni: {
  giorno: string
  grezzi: Partial<Record<ChiaveMisura, number | string>>
  note: string
  /** Assenti in creazione, presenti in modifica. */
  iniziali?: CheckFisico | null
}): EsitoCorpo {
  const { giorno, grezzi, note, iniziali = null } = opzioni

  const misure = misureValorizzate(grezzi)

  if (Object.keys(misure).length === 0) {
    return {
      ok: false,
      problemi: ['Compila almeno una misura: una misurazione senza numeri non registra nulla.'],
    }
  }

  const fuoriLimite = verificaLimiti(misure)
  if (fuoriLimite.length) return { ok: false, problemi: fuoriLimite }

  const corpo: Record<string, number | string | null> = {
    // Se la data viene svuotata si ricade su oggi: è l'intenzione più
    // probabile, e lasciarla vuota farebbe fallire la richiesta.
    recorded_at: giornoInIso(giorno || oggiInGiorno()),
    ...misure,
  }

  if (iniziali) {
    for (const campo of CAMPI_MISURA) {
      const avevaUnValore = iniziali[campo.chiave] != null
      if (avevaUnValore && misure[campo.chiave] === undefined) {
        corpo[campo.chiave] = null
      }
    }
    corpo.notes = note.trim() || null
  }
  else if (note.trim()) {
    corpo.notes = note.trim()
  }

  return { ok: true, corpo }
}

// ── Lettura delle variazioni in base all'obiettivo ──────────

/**
 * L'obiettivo del cliente, cioè la colonna lifestyle_goal di mt_users.
 * Vive qui perché è qui che viene consumato: serve a decidere se una
 * variazione va letta come un progresso o come un passo indietro.
 */
export type Obiettivo = 'MASSA' | 'DIMAGRIMENTO' | 'RICOMPOSIZIONE' | 'SALUTE' | 'PERFORMANCE'

/** I punti in cui la circonferenza cresce per muscolo e non per grasso. */
const SITI_MUSCOLARI: readonly ChiaveMisura[] = [
  'chest', 'left_arm_cm', 'right_arm_cm', 'left_thigh_cm', 'right_thigh_cm',
]

export type Direzione = 'su' | 'giu'

/**
 * In che direzione, per questo obiettivo e su questa misura, il cambiamento è
 * un progresso. Restituisce null quando la risposta onesta è "dipende": un
 * colore sbagliato dice al cliente che sta fallendo mentre sta riuscendo, e
 * questo è peggio di nessun colore.
 *
 * Le scelte, una per una:
 *  - MASSA: peso e siti muscolari in aumento. Vita e fianchi restano neutri
 *    perché una parte di crescita è fisiologica in un periodo di massa:
 *    segnalarla in arancione sarebbe un falso allarme.
 *  - DIMAGRIMENTO: peso, vita e fianchi in calo. Braccia e cosce restano
 *    neutre, perché perdere centimetri di braccio non è l'obiettivo di
 *    nessuno: quella diminuzione può essere grasso o muscolo, e il metro da
 *    sarto non sa distinguerli.
 *  - RICOMPOSIZIONE: vita in calo e siti muscolari in aumento. Il peso resta
 *    neutro per definizione: la ricomposizione è esattamente il caso in cui il
 *    peso non deve cambiare.
 *  - SALUTE: solo la vita, in calo. È la misura legata al grasso viscerale,
 *    l'unica con un significato clinico diretto.
 *  - PERFORMANCE: nessuna. La performance non si misura col metro.
 */
export function direzioneFavorevole(
  chiave: ChiaveMisura,
  obiettivo: Obiettivo | null,
): Direzione | null {
  if (!obiettivo) return null

  switch (obiettivo) {
    case 'MASSA':
      if (chiave === 'weight' || SITI_MUSCOLARI.includes(chiave)) return 'su'
      return null
    case 'DIMAGRIMENTO':
      if (chiave === 'weight' || chiave === 'waist' || chiave === 'hips') return 'giu'
      return null
    case 'RICOMPOSIZIONE':
      if (chiave === 'waist') return 'giu'
      if (SITI_MUSCOLARI.includes(chiave)) return 'su'
      return null
    case 'SALUTE':
      return chiave === 'waist' ? 'giu' : null
    case 'PERFORMANCE':
      return null
  }
}

/** I colori sono quelli di Nuxt UI, così si passano diretti ai componenti. */
export type ColoreVariazione = 'success' | 'warning' | 'neutral'

/**
 * Il colore di una variazione. Neutro quando non è cambiato niente o quando
 * la direzione non è interpretabile per questo obiettivo.
 */
export function coloreVariazione(
  chiave: ChiaveMisura,
  variazione: number | null,
  obiettivo: Obiettivo | null,
): ColoreVariazione {
  if (variazione === null || variazione === 0) return 'neutral'

  const favorevole = direzioneFavorevole(chiave, obiettivo)
  if (!favorevole) return 'neutral'

  return (variazione > 0 ? 'su' : 'giu') === favorevole ? 'success' : 'warning'
}

/** Come si chiama l'obiettivo, per spiegare al cliente da dove vengono i colori. */
export const NOMI_OBIETTIVO: Record<Obiettivo, string> = {
  MASSA: 'aumento della massa muscolare',
  DIMAGRIMENTO: 'dimagrimento',
  RICOMPOSIZIONE: 'ricomposizione corporea',
  SALUTE: 'salute generale',
  PERFORMANCE: 'performance',
}
