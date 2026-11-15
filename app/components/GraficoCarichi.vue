<script setup lang="ts">
import type { PuntoGrafico } from '~/types/diario'
import { formattaCarico, taccheAsse } from '~/types/diario'

/**
 * L'andamento del carico di un esercizio nel tempo. Una serie sola, quindi
 * niente legenda: il titolo della scheda che lo contiene dice cos'è.
 *
 * Scelte dalla guida ai grafici del progetto:
 *  - linea 2px, punti da 8px con un anello del colore dello sfondo;
 *  - griglia sottile e discreta, tacche dell'asse a numeri tondi;
 *  - l'ultimo valore scritto alla fine della linea, non un numero su ogni punto;
 *  - mirino che si aggancia al punto più vicino, con tooltip: il valore in
 *    evidenza, la data in secondo piano. Funziona anche con le frecce della
 *    tastiera, e ogni spostamento viene annunciato ai lettori di schermo;
 *  - il colore è il primario del marchio (--ui-primary), validato contro lo
 *    sfondo chiaro e scuro; il testo usa sempre i colori del testo.
 *
 * L'alternativa testuale completa è l'elenco delle registrazioni che la
 * pagina mostra sotto il grafico.
 */
const props = defineProps<{ punti: PuntoGrafico[] }>()

// La larghezza si misura: un viewBox elastico deformerebbe punti e testi.
// Il contenitore non deve farsi allargare dal grafico (min-w-0 e
// overflow-hidden), e l'SVG prende via CSS la sua larghezza: altrimenti la
// larghezza iniziale allargherebbe il contenitore, l'osservatore misurerebbe
// di nuovo quella, e su un telefono il grafico uscirebbe dallo schermo.
const contenitore = ref<HTMLElement | null>(null)
const larghezza = ref(600)
let osservatore: ResizeObserver | null = null
onMounted(() => {
  if (!contenitore.value) return
  osservatore = new ResizeObserver(([voce]) => { larghezza.value = Math.max(240, voce!.contentRect.width) })
  osservatore.observe(contenitore.value)
})
onBeforeUnmount(() => osservatore?.disconnect())

const ALTEZZA = 200
const MARGINE = { alto: 16, destra: 56, basso: 28, sinistra: 40 }

const tacche = computed(() => {
  const carichi = props.punti.map(p => p.carico)
  return taccheAsse(Math.min(...carichi), Math.max(...carichi))
})

const scala = computed(() => {
  const w = larghezza.value - MARGINE.sinistra - MARGINE.destra
  const h = ALTEZZA - MARGINE.alto - MARGINE.basso
  const t0 = props.punti[0]!.quando
  const t1 = props.punti.at(-1)!.quando
  const yMin = tacche.value[0]!
  const yMax = tacche.value.at(-1)!
  return {
    x: (t: number) => MARGINE.sinistra + (t1 === t0 ? w / 2 : ((t - t0) / (t1 - t0)) * w),
    y: (c: number) => MARGINE.alto + h - ((c - yMin) / (yMax - yMin || 1)) * h,
  }
})

const posizioni = computed(() => props.punti.map(p => ({ ...p, x: scala.value.x(p.quando), y: scala.value.y(p.carico) })))
const percorso = computed(() => posizioni.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '))
const ultimo = computed(() => posizioni.value.at(-1)!)

const formatoData = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })
const formatoDataLunga = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })

// ── Mirino e tooltip ────────────────────────────────────────
const attivo = ref<number | null>(null)

function piuVicino(xPuntatore: number): number {
  let migliore = 0
  posizioni.value.forEach((p, i) => {
    if (Math.abs(p.x - xPuntatore) < Math.abs(posizioni.value[migliore]!.x - xPuntatore)) migliore = i
  })
  return migliore
}

function alMovimento(e: PointerEvent) {
  const r = (e.currentTarget as SVGElement).getBoundingClientRect()
  attivo.value = piuVicino(e.clientX - r.left)
}

function daTastiera(e: KeyboardEvent) {
  const n = posizioni.value.length
  const corrente = attivo.value ?? n - 1
  const mappa: Record<string, number> = { ArrowLeft: corrente - 1, ArrowRight: corrente + 1, Home: 0, End: n - 1 }
  if (!(e.key in mappa)) return
  e.preventDefault()
  attivo.value = Math.min(n - 1, Math.max(0, mappa[e.key]!))
}

const puntoAttivo = computed(() => (attivo.value === null ? null : posizioni.value[attivo.value] ?? null))

/** Il tooltip resta dentro il grafico anche sui punti ai bordi. */
const stileTooltip = computed(() => {
  const p = puntoAttivo.value
  if (!p) return {}
  const aDestra = p.x > larghezza.value / 2
  return {
    left: aDestra ? 'auto' : `${p.x + 12}px`,
    right: aDestra ? `${larghezza.value - p.x + 12}px` : 'auto',
    top: `${Math.max(0, p.y - 44)}px`,
  }
})

const annuncio = computed(() => (puntoAttivo.value
  ? `${formattaCarico(puntoAttivo.value.carico)} chilogrammi, ${formatoDataLunga.format(new Date(puntoAttivo.value.quando))}`
  : ''))

const descrizione = computed(() => {
  const primo = props.punti[0]!
  const ult = props.punti.at(-1)!
  const max = Math.max(...props.punti.map(p => p.carico))
  return `Andamento del carico in ${props.punti.length} giorni di allenamento: da ${formattaCarico(primo.carico)} chili il ${formatoDataLunga.format(new Date(primo.quando))} a ${formattaCarico(ult.carico)} chili il ${formatoDataLunga.format(new Date(ult.quando))}. Massimo ${formattaCarico(max)} chili. Usa le frecce per scorrere i valori.`
})
</script>

<template>
  <div ref="contenitore" class="relative w-full min-w-0 overflow-hidden select-none">
    <svg
      :width="larghezza"
      :height="ALTEZZA"
      role="img"
      tabindex="0"
      :aria-label="descrizione"
      class="block w-full touch-pan-y rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary"
      @pointermove="alMovimento"
      @pointerdown="alMovimento"
      @pointerleave="attivo = null"
      @keydown="daTastiera"
      @focus="attivo = attivo ?? posizioni.length - 1"
      @blur="attivo = null"
    >
      <!-- Griglia orizzontale e tacche: sottili, a filo, in tinta col bordo. -->
      <g>
        <template v-for="t in tacche" :key="t">
          <line
            :x1="MARGINE.sinistra" :x2="larghezza - MARGINE.destra"
            :y1="scala.y(t)" :y2="scala.y(t)"
            stroke="var(--ui-border)" stroke-width="1"
          />
          <text :x="MARGINE.sinistra - 8" :y="scala.y(t)" text-anchor="end" dominant-baseline="middle" class="fill-(--ui-text-muted) text-[11px]">
            {{ formattaCarico(t) }}
          </text>
        </template>
        <text :x="MARGINE.sinistra" :y="ALTEZZA - 8" class="fill-(--ui-text-muted) text-[11px]">
          {{ formatoData.format(new Date(punti[0]!.quando)) }}
        </text>
        <text :x="larghezza - MARGINE.destra" :y="ALTEZZA - 8" text-anchor="end" class="fill-(--ui-text-muted) text-[11px]">
          {{ formatoData.format(new Date(punti.at(-1)!.quando)) }}
        </text>
      </g>

      <!-- Mirino: segue il dito o il mouse, agganciato al punto più vicino. -->
      <line
        v-if="puntoAttivo"
        :x1="puntoAttivo.x" :x2="puntoAttivo.x"
        :y1="MARGINE.alto" :y2="ALTEZZA - MARGINE.basso"
        stroke="var(--ui-text-dimmed)" stroke-width="1"
      />

      <path :d="percorso" fill="none" stroke="var(--ui-primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />

      <circle
        v-for="(p, i) in posizioni"
        :key="p.id"
        :cx="p.x" :cy="p.y"
        :r="i === attivo ? 6 : 4"
        fill="var(--ui-primary)"
        stroke="var(--ui-bg)"
        stroke-width="2"
      />

      <!-- L'ultimo valore, alla fine della linea. -->
      <text :x="ultimo.x + 10" :y="ultimo.y" dominant-baseline="middle" class="fill-(--ui-text-highlighted) text-xs font-semibold">
        {{ formattaCarico(ultimo.carico) }} kg
      </text>
    </svg>

    <div
      v-if="puntoAttivo"
      class="pointer-events-none absolute z-10 rounded-md border border-default bg-default px-2.5 py-1.5 shadow-sm"
      :style="stileTooltip"
    >
      <p class="text-sm font-semibold text-highlighted">{{ formattaCarico(puntoAttivo.carico) }} kg</p>
      <p class="text-xs text-muted">{{ formatoDataLunga.format(new Date(puntoAttivo.quando)) }}</p>
    </div>

    <p class="sr-only" aria-live="polite">{{ annuncio }}</p>
  </div>
</template>
