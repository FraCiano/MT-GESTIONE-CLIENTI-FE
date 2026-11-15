/**
 * Foto dei progressi, agganciate a una misurazione.
 *
 * Il backend le conserva in un archivio privato e restituisce indirizzi
 * firmati che scadono dopo un'ora: si usano subito, non si salvano.
 */

export type FotoProgresso = {
  id: string
  check_id: string
  storage_path: string
  notes: string | null
  uploaded_at: string
  /** Indirizzo firmato e temporaneo; vuoto se il backend non è riuscito a firmarlo. */
  url: string
}

/** Gli stessi limiti del backend e dell'archivio: si controllano prima di inviare. */
export const MAX_BYTE = 5 * 1024 * 1024
export const LATO_MASSIMO = 1600
export const QUALITA_JPEG = 0.85

/**
 * Le dimensioni ridotte mantenendo le proporzioni, con il lato lungo al più
 * `massimo`. Un'immagine già piccola resta com'è: ingrandirla non aggiunge
 * dettaglio, solo peso.
 */
export function dimensioniRidotte(larghezza: number, altezza: number, massimo = LATO_MASSIMO) {
  const lato = Math.max(larghezza, altezza)
  if (lato <= massimo) return { larghezza, altezza }
  const k = massimo / lato
  return { larghezza: Math.round(larghezza * k), altezza: Math.round(altezza * k) }
}

/** Le foto di una misurazione, dalla più recente. */
export function fotoDellaMisurazione(foto: readonly FotoProgresso[], checkId: string): FotoProgresso[] {
  return foto.filter(f => f.check_id === checkId)
    .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))
}

export class FotoNonValida extends Error {}

/**
 * Prepara la foto per l'invio, nel browser:
 *  - la ridisegna e la riesporta in JPEG. È il punto che conta: le foto del
 *    telefono portano nei metadati EXIF la posizione GPS, spesso di casa, e
 *    accanto a foto del corpo è un dato che non deve uscire. Ridisegnando
 *    l'immagine i metadati non vengono copiati: tutti, non solo il GPS;
 *  - applica la rotazione indicata dal telefono, così la foto non arriva
 *    girata dopo aver perso i metadati;
 *  - riduce il lato lungo a 1600 pixel: più leggera da caricare dalla
 *    palestra, e sotto i 5 MB del backend.
 *
 * Accetta qualunque immagine che il browser sa leggere (anche HEIC su
 * Safari): il risultato è sempre un JPEG, quindi un formato che il backend
 * accetta.
 */
export async function preparaFoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new FotoNonValida('Il file scelto non è un\'immagine.')

  let immagine: ImageBitmap
  try {
    immagine = await createImageBitmap(file, { imageOrientation: 'from-image' })
  }
  catch {
    throw new FotoNonValida('Il formato di questa immagine non è supportato dal browser. Prova con una foto JPEG o PNG.')
  }

  const { larghezza, altezza } = dimensioniRidotte(immagine.width, immagine.height)
  const tela = document.createElement('canvas')
  tela.width = larghezza
  tela.height = altezza
  const ctx = tela.getContext('2d')
  if (!ctx) throw new FotoNonValida('Il browser non riesce a elaborare l\'immagine.')
  ctx.drawImage(immagine, 0, 0, larghezza, altezza)
  immagine.close()

  const blob = await new Promise<Blob | null>(ok => tela.toBlob(ok, 'image/jpeg', QUALITA_JPEG))
  if (!blob) throw new FotoNonValida('Il browser non riesce a elaborare l\'immagine.')
  if (blob.size > MAX_BYTE) throw new FotoNonValida('La foto è troppo grande anche dopo la riduzione.')

  const nome = file.name.replace(/\.[^.]+$/, '') || 'foto'
  return new File([blob], `${nome}.jpg`, { type: 'image/jpeg' })
}
