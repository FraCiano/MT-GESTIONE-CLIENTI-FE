/**
 * Protegge le modifiche non salvate: chiede conferma uscendo dalla pagina
 * dentro l'app, e attiva l'avviso del browser chiudendo o ricaricando la
 * scheda. `libera()` si chiama dopo un salvataggio riuscito, così la
 * navigazione che segue non chiede nulla.
 */
export function useGuardiaUscita(sporco: Ref<boolean>, messaggio = 'Ci sono modifiche non salvate. Uscire e perderle?') {
  const liberata = ref(false)
  const attiva = () => sporco.value && !liberata.value

  onBeforeRouteLeave(() => {
    if (attiva() && !window.confirm(messaggio)) return false
  })

  function primaDiChiudere(e: BeforeUnloadEvent) {
    if (attiva()) e.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', primaDiChiudere))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', primaDiChiudere))

  return { libera: () => { liberata.value = true } }
}
