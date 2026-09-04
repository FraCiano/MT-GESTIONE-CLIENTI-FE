// Configurazione dell'aspetto di Nuxt UI, valida per tutta l'applicazione.
// I nomi qui sotto devono corrispondere a scale di colore dichiarate nel CSS
// (vedi @theme in assets/css/main.css) oppure a quelle native di Tailwind.
export default defineAppConfig({
  ui: {
    colors: {
      // Tinta principale: la palette Blue Camouflage.
      primary: 'brand',
      // Grigi con sottotono freddo, per non stonare con i blu.
      neutral: 'slate',
    },
  },
})
