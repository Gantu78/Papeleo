/**
 * Conversión de unidades físicas. Dominio puro: sin DOM.
 *
 * - 1 pulgada = 25,4 mm
 * - 1 punto PDF = 1/72 de pulgada
 */

export const MM_POR_PULGADA = 25.4
export const PUNTOS_POR_PULGADA = 72

/** Milímetros a puntos PDF. */
export function mmAPuntos(mm: number): number {
  return (mm / MM_POR_PULGADA) * PUNTOS_POR_PULGADA
}

/** Puntos PDF a milímetros. */
export function puntosAMm(puntos: number): number {
  return (puntos / PUNTOS_POR_PULGADA) * MM_POR_PULGADA
}

/** Milímetros a píxeles para una resolución dada (DPI). */
export function mmAPixeles(mm: number, dpi: number): number {
  return (mm / MM_POR_PULGADA) * dpi
}
