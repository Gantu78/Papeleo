/**
 * Operaciones puras sobre píxeles RGBA: crear, reducir y enderezar.
 * Sin DOM; se prueba en Node.
 */
import type { Esquinas } from '../core/types'
import type { Pixeles } from './contrato'
import { homografiaDesdeRectangulo } from './geometria'

export function crearPixeles(ancho: number, alto: number): Pixeles {
  return { ancho, alto, datos: new Uint8ClampedArray(ancho * alto * 4) }
}

/** Factor (≤ 1) para que el lado mayor no pase de `maxLado`. */
export function factorReduccion(ancho: number, alto: number, maxLado: number): number {
  const lado = Math.max(ancho, alto)
  return lado > maxLado ? maxLado / lado : 1
}

/**
 * Reduce la imagen promediando áreas (sin el "aliasing" de muestrear un solo
 * píxel). Si ya cabe, devuelve la misma imagen sin copiar.
 */
export function reducir(origen: Pixeles, maxLado: number): Pixeles {
  const f = factorReduccion(origen.ancho, origen.alto, maxLado)
  if (f === 1) return origen
  return redimensionarArea(
    origen,
    Math.max(1, Math.round(origen.ancho * f)),
    Math.max(1, Math.round(origen.alto * f)),
  )
}

/** Reduce a un tamaño exacto promediando áreas (solo para reducir). */
export function redimensionarArea(origen: Pixeles, ancho: number, alto: number): Pixeles {
  const { ancho: aw, alto: ah, datos: src } = origen
  const destino = crearPixeles(ancho, alto)
  const dst = destino.datos
  const sx = aw / ancho
  const sy = ah / alto
  for (let y = 0; y < alto; y++) {
    const y0 = Math.floor(y * sy)
    const y1 = Math.max(y0 + 1, Math.min(ah, Math.floor((y + 1) * sy)))
    for (let x = 0; x < ancho; x++) {
      const x0 = Math.floor(x * sx)
      const x1 = Math.max(x0 + 1, Math.min(aw, Math.floor((x + 1) * sx)))
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let yy = y0; yy < y1; yy++) {
        let i = (yy * aw + x0) * 4
        for (let xx = x0; xx < x1; xx++, i += 4) {
          r += src[i]!
          g += src[i + 1]!
          b += src[i + 2]!
          a += src[i + 3]!
        }
      }
      const n = (y1 - y0) * (x1 - x0)
      const o = (y * ancho + x) * 4
      dst[o] = r / n
      dst[o + 1] = g / n
      dst[o + 2] = b / n
      dst[o + 3] = a / n
    }
  }
  return destino
}

/**
 * Corrige la perspectiva: lleva el cuadrilátero `esquinas` de la foto a un
 * rectángulo de `ancho` × `alto`, con interpolación bilineal.
 *
 * Si el recorte es mucho más pequeño que el área en la foto, conviene reducir
 * antes la foto (ver `motor.ts`) para evitar aliasing.
 */
export function enderezar(
  origen: Pixeles,
  esquinas: Esquinas,
  ancho: number,
  alto: number,
): Pixeles {
  const m = homografiaDesdeRectangulo(ancho, alto, esquinas)
  const { ancho: aw, alto: ah, datos: src } = origen
  const destino = crearPixeles(ancho, alto)
  const dst = destino.datos
  const maxX = aw - 1
  const maxY = ah - 1
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m
  let o = 0
  for (let y = 0; y < alto; y++) {
    // Muestrear en el centro del píxel destino.
    const py = y + 0.5
    for (let x = 0; x < ancho; x++, o += 4) {
      const px = x + 0.5
      const w = m6 * px + m7 * py + m8
      let fx = (m0 * px + m1 * py + m2) / w - 0.5
      let fy = (m3 * px + m4 * py + m5) / w - 0.5
      if (fx < 0) fx = 0
      else if (fx > maxX) fx = maxX
      if (fy < 0) fy = 0
      else if (fy > maxY) fy = maxY
      const x0 = fx | 0
      const y0 = fy | 0
      const x1 = x0 < maxX ? x0 + 1 : x0
      const y1 = y0 < maxY ? y0 + 1 : y0
      const tx = fx - x0
      const ty = fy - y0
      const i00 = (y0 * aw + x0) * 4
      const i10 = (y0 * aw + x1) * 4
      const i01 = (y1 * aw + x0) * 4
      const i11 = (y1 * aw + x1) * 4
      for (let c = 0; c < 4; c++) {
        const arriba = src[i00 + c]! + (src[i10 + c]! - src[i00 + c]!) * tx
        const abajo = src[i01 + c]! + (src[i11 + c]! - src[i01 + c]!) * tx
        dst[o + c] = arriba + (abajo - arriba) * ty
      }
    }
  }
  return destino
}
