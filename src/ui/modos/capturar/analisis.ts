/** Cálculos puros de la vista en vivo de Capturar (sin DOM). */
import type { Esquinas } from '../../../core/types'

/** Lado mayor del cuadro que se analiza en vivo: barato hasta en gama baja. */
export const LADO_CUADRO = 320

/** Luminancia media (0-255) por debajo de la cual se avisa POCA LUZ. */
export const UMBRAL_POCA_LUZ = 60

/** Detecciones seguidas y parecidas para decir DOCUMENTO DETECTADO. */
export const DETECCIONES_ESTABLES = 2

/** Tamaño del cuadro reducido que conserva la proporción del video. */
export function tamanoCuadro(
  ancho: number,
  alto: number,
  maxLado = LADO_CUADRO,
): { ancho: number; alto: number } {
  if (ancho <= 0 || alto <= 0) return { ancho: 0, alto: 0 }
  const f = Math.min(1, maxLado / Math.max(ancho, alto))
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) }
}

/**
 * Luminancia media aproximada (Rec. 601) de un búfer RGBA, mirando un píxel
 * de cada `paso` para no gastar batería.
 */
export function luminanciaMedia(datos: Uint8ClampedArray, paso = 8): number {
  const salto = Math.max(1, Math.floor(paso)) * 4
  let suma = 0
  let n = 0
  for (let i = 0; i + 2 < datos.length; i += salto) {
    suma += 0.299 * datos[i]! + 0.587 * datos[i + 1]! + 0.114 * datos[i + 2]!
    n++
  }
  return n ? suma / n : 0
}

/**
 * true si dos detecciones son casi iguales: ninguna esquina se movió más que
 * `tolerancia` (fracción del lado mayor del cuadro).
 */
export function esquinasParecidas(
  a: Esquinas,
  b: Esquinas,
  ladoMayor: number,
  tolerancia = 0.04,
): boolean {
  const max = ladoMayor * tolerancia
  return a.every((p, i) => Math.hypot(p.x - b[i]!.x, p.y - b[i]!.y) <= max)
}

/** Puntos para un `<polygon>` SVG. */
export function puntosPoligono(esquinas: Esquinas): string {
  return esquinas.map((p) => `${p.x},${p.y}`).join(' ')
}

/** true si el archivo parece una imagen (algunos HEIC llegan sin tipo). */
export function esImagen(archivo: { type: string; name?: string }): boolean {
  if (archivo.type) return archivo.type.startsWith('image/')
  return /\.(jpe?g|png|webp|heic|heif|gif|bmp|avif)$/i.test(archivo.name ?? '')
}
