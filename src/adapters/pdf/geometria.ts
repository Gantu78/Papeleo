/**
 * Paso de coordenadas de la hoja (mm, origen arriba a la izquierda) a
 * coordenadas PDF (puntos, origen abajo a la izquierda). Puro: sin pdf-lib.
 */
import { mmAPuntos } from '../../core/unidades'
import type { RectanguloMm, SegmentoMm } from './tipos'

export interface RectanguloPt {
  x: number
  y: number
  ancho: number
  alto: number
}

export interface PuntoPt {
  x: number
  y: number
}

/** Convierte un punto de la hoja (mm) a puntos PDF. */
export function puntoAPdf(xMm: number, yMm: number, altoHojaMm: number): PuntoPt {
  return { x: mmAPuntos(xMm), y: mmAPuntos(altoHojaMm - yMm) }
}

/** Convierte un rectángulo de la hoja a puntos PDF; `x, y` queda abajo a la izquierda. */
export function rectanguloAPdf(rect: RectanguloMm, altoHojaMm: number): RectanguloPt {
  return {
    x: mmAPuntos(rect.x),
    y: mmAPuntos(altoHojaMm - rect.y - rect.alto),
    ancho: mmAPuntos(rect.ancho),
    alto: mmAPuntos(rect.alto),
  }
}

export function segmentoAPdf(s: SegmentoMm, altoHojaMm: number): [PuntoPt, PuntoPt] {
  return [puntoAPdf(s.x1, s.y1, altoHojaMm), puntoAPdf(s.x2, s.y2, altoHojaMm)]
}

/** true si el rectángulo cabe en la hoja (con tolerancia de redondeo). */
export function cabeEnHoja(rect: RectanguloMm, hoja: { ancho: number; alto: number }): boolean {
  const e = 1e-6
  return (
    rect.ancho > 0 &&
    rect.alto > 0 &&
    rect.x >= -e &&
    rect.y >= -e &&
    rect.x + rect.ancho <= hoja.ancho + e &&
    rect.y + rect.alto <= hoja.alto + e
  )
}
