import { nomeFilePdf } from '~/types/scheda'

/**
 * Scarica il PDF di una scheda. Un semplice link non basta: la rotta vuole il
 * token nell'header Authorization, che il browser non allega ai link. Si
 * scarica il file con il token e lo si consegna al browser come un download.
 * Il nome lo decide il frontend: Content-Disposition non è esposto dal CORS.
 */
export function usePdfScheda() {
  const { raw } = useApi()
  const pdfInCorso = ref(false)
  const errorePdf = ref<string | null>(null)

  async function scaricaPdf(scheda: { id: string, name: string }) {
    pdfInCorso.value = true
    errorePdf.value = null
    try {
      const risposta = await raw<Blob>(`/api/workout-plans/${encodeURIComponent(scheda.id)}/pdf`, { responseType: 'blob', timeout: 30_000 })
      const url = URL.createObjectURL(risposta._data as Blob)
      const link = document.createElement('a')
      link.href = url
      link.download = nomeFilePdf(scheda.name)
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }
    catch (err) {
      errorePdf.value = (err as Error).message
    }
    finally {
      pdfInCorso.value = false
    }
  }

  return { pdfInCorso, errorePdf, scaricaPdf }
}
