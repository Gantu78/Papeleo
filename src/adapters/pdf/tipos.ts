/**
 * Tipos de entrada del adaptador PDF.
 *
 * Todas las medidas van en milímetros con origen en la esquina superior
 * izquierda de la hoja (como la geometría de la disposición en src/core). El
 * adaptador las convierte a puntos PDF, cuyo origen está abajo a la izquierda.
 */
import type { MedidaMm } from '../../core/types'

/** Rectángulo en mm, origen arriba a la izquierda de la hoja. */
export interface RectanguloMm {
  x: number
  y: number
  ancho: number
  alto: number
}

/** Segmento de recta en mm, origen arriba a la izquierda de la hoja. */
export interface SegmentoMm {
  x1: number
  y1: number
  x2: number
  y2: number
}

export type TipoImagen = 'image/jpeg' | 'image/png'

/**
 * Imagen ya recortada, enderezada y con la orientación aplicada (el worker la
 * reencoda desde un canvas). Se estira para llenar `rect` exactamente.
 */
export interface ImagenColocada {
  rect: RectanguloMm
  datos: Uint8Array
  tipo: TipoImagen
}

export interface PaginaPdf {
  /** Tamaño de la hoja en mm (vertical: ancho < alto). */
  papel: MedidaMm
  imagenes: ImagenColocada[]
  /** Líneas de corte opcionales, discontinuas y finas. */
  lineasCorte?: SegmentoMm[]
}
