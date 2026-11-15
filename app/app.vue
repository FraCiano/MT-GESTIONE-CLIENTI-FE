<template>
  <!-- UApp e' richiesto da Nuxt UI: prepara la configurazione globale e i
       contenitori per notifiche, tooltip e finestre modali. -->
  <UApp>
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
