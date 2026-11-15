<script setup lang="ts">
import { it } from '@nuxt/ui/locale'
</script>

<template>
  <!-- UApp e' richiesto da Nuxt UI: prepara la configurazione globale e i
       contenitori per notifiche, tooltip e finestre modali. La lingua italiana
       traduce i testi interni dei componenti ("Chiudi", "Nessun dato",
       "Cerca…") e fa usare la virgola nei numeri decimali. -->
  <UApp :locale="it">
    <!-- NuxtLayout applica il layout dichiarato dalla pagina con
         definePageMeta({ layout: '...' }). Senza questo contenitore Nuxt
         ignora la dichiarazione e mostra la pagina nuda: niente menu, niente
         titolo, niente barra di avanzamento dell'onboarding. -->
    <NuxtLayout>
      <!-- NuxtPage e' il punto in cui viene inserita la pagina corrispondente all'indirizzo. -->
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
