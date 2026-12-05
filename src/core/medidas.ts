/**
 * Operaciones sobre medidas físicas (MedidaMm). Dominio puro: sin DOM.
 */
import type { MedidaMm, Orientacion } from './types'

/** Medida mínima y máxima aceptada para un documento personalizado, en mm. */
export const MEDIDA_MINIMA_MM = 10
export const MEDIDA_MAXIMA_MM = 500

/** Multiplica ambos lados por el factor (1,5 = 150 % por lado). */
export function escalarMedida(medida: MedidaMm, factor: number): MedidaMm {
  return { ancho: medida.ancho * factor, alto: medida.alto * factor }
}

/** Intercambia ancho y alto. */
export function girarMedida(medida: MedidaMm): MedidaMm {
  return { ancho: medida.alto, alto: medida.ancho }
}

/** Orientación de una medida (un cuadrado cuenta como vertical). */
export function orientacionDe(medida: MedidaMm): Orientacion {
  return medida.ancho > medida.alto ? 'horizontal' : 'vertical'
}

/** Devuelve la medida con la orientación pedida, girándola si hace falta. */
export function orientarMedida(medida: MedidaMm, orientacion: Orientacion): MedidaMm {
  return orientacionDe(medida) === orientacion ? { ...medida } : girarMedida(medida)
}

/** true si ambos lados son números finitos y positivos. */
export function esMedidaPositiva(medida: MedidaMm): boolean {
  return [medida.ancho, medida.alto].every((v) => Number.isFinite(v) && v > 0)
}

/** true si la medida sirve como documento personalizado (entre MEDIDA_MINIMA_MM y MEDIDA_MAXIMA_MM). */
export function esMedidaDocumentoValida(medida: MedidaMm): boolean {
  return (
    esMedidaPositiva(medida) &&
    [medida.ancho, medida.alto].every((v) => v >= MEDIDA_MINIMA_MM && v <= MEDIDA_MAXIMA_MM)
  )
}
