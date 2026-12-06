/**
 * Salidas locales del trabajo (ADR 0007): descargar y compartir con la Web
 * Share API. Nada sale del dispositivo salvo lo que la persona comparte.
 */

/** true si el navegador puede compartir archivos de este tipo (Web Share nivel 2). */
export function puedeCompartirArchivos(tipo = 'application/pdf'): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof navigator.canShare !== 'function' || typeof File === 'undefined') return false
  try {
    return navigator.canShare({ files: [new File([new Uint8Array(1)], 'prueba', { type: tipo })] })
  } catch {
    return false
  }
}

/**
 * Abre el panel de compartir del sistema. Devuelve false si la persona lo
 * cerró sin compartir (no es un error).
 */
export async function compartirArchivo(archivo: File, titulo: string): Promise<boolean> {
  try {
    await navigator.share({ files: [archivo], title: titulo })
    return true
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return false
    throw e
  }
}

/** Descarga un archivo con un enlace temporal (sin red: es un `blob:` local). */
export function descargar(datos: Blob, nombre: string): void {
  const url = URL.createObjectURL(datos)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.rel = 'noopener'
  enlace.style.display = 'none'
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  // Safari necesita que la URL siga viva un momento después del clic.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
