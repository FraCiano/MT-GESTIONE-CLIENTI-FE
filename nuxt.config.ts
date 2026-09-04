// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Nuxt 4: il codice dell'applicazione vive in app/, il che e' gia' il
  // comportamento predefinito di questa versione.
  // Nuxt UI 4 richiede Nuxt 4: su Nuxt 3 il modulo delle icone si disattiva.

  // Gestionale dietro autenticazione: non deve essere indicizzato dai motori
  // di ricerca, quindi non serve renderizzare sul server. Cosi' si evitano
  // il doppio caricamento dei dati e i problemi di lettura del token in SSR.
  ssr: false,

  modules: [
    '@nuxt/ui',
    '@pinia/nuxt',
  ],

  css: ['~/assets/css/main.css'],

  // Il frontend sta sulla 3000, il backend sulla 3100 (vedi .env del backend).
  devServer: { port: 3000 },

  // Indirizzo del backend. In sviluppo punta al server locale;
  // in produzione si imposta la variabile d'ambiente NUXT_PUBLIC_API_BASE.
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE ?? 'http://localhost:3100',
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },
})
