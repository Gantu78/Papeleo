/**
 * Decodificar y codificar imágenes con `OffscreenCanvas` dentro del worker.
 *
 * Safari 16.0 a 16.3 no tiene `OffscreenCanvas` 2D: ahí `crearLienzo()`
 * devuelve null y el cliente decodifica y codifica en el hilo principal
 * (ver `cliente.ts`). El resto del motor trabaja con píxeles y no cambia.
 */
import type { Pixeles } from './contrato'
import { factorReduccion } from './pixeles'

export interface Lienzo {
  /** Decodifica una foto (respeta la orientación EXIF) y la reduce a `maxLado`. */
  decodificar(archivo: Blob, maxLado: number): Promise<Pixeles>
  /** Comprime a JPEG o PNG. El resultado no lleva EXIF ni metadatos. */
  codificar(p: Pixeles, tipo: 'image/jpeg' | 'image/png', calidad: number): Promise<Uint8Array>
}

export function hayLienzoEnWorker(): boolean {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    return false
  }
  try {
    const c = new OffscreenCanvas(1, 1)
    return c.getContext('2d') !== null && typeof c.convertToBlob === 'function'
  } catch {
    return false
  }
}

export function crearLienzo(): Lienzo | null {
  if (!hayLienzoEnWorker()) return null
  return {
    async decodificar(archivo, maxLado) {
      const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
      try {
        const f = factorReduccion(bitmap.width, bitmap.height, maxLado)
        const ancho = Math.max(1, Math.round(bitmap.width * f))
        const alto = Math.max(1, Math.round(bitmap.height * f))
        const c = new OffscreenCanvas(ancho, alto)
        const ctx = c.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Sin contexto 2D')
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bitmap, 0, 0, ancho, alto)
        const datos = ctx.getImageData(0, 0, ancho, alto).data
        // Liberar la memoria del lienzo cuanto antes.
        c.width = 0
        c.height = 0
        return { ancho, alto, datos }
      } finally {
        bitmap.close()
      }
    },
    async codificar(p, tipo, calidad) {
      const c = new OffscreenCanvas(p.ancho, p.alto)
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('Sin contexto 2D')
      ctx.putImageData(
        new ImageData(p.datos as Uint8ClampedArray<ArrayBuffer>, p.ancho, p.alto),
        0,
        0,
      )
      const blob = await c.convertToBlob({ type: tipo, quality: calidad })
      c.width = 0
      c.height = 0
      return new Uint8Array(await blob.arrayBuffer())
    },
  }
}
