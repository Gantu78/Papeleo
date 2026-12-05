/** Contrato público de la pantalla Ajustar. */
import type { Esquinas } from '../../../core/types'
import type { Rotacion } from './geometria'

export type { Rotacion } from './geometria'
export type { Cara, CarasCapturadas } from '../capturar/tipos'

/**
 * Foto que se ajusta. `ancho` y `alto` son los de la imagen de trabajo del
 * motor (`ImagenCargada`), que es el sistema de coordenadas de las esquinas.
 * `url` puede ser un `blob:` del archivo original: se escala a ese tamaño.
 */
export interface ImagenAjuste {
  url: string
  ancho: number
  alto: number
}

/** Subconjunto de `Deteccion` (src/worker/contrato.ts) que usa la pantalla. */
export interface DeteccionAjuste {
  esquinas: Esquinas
  automatica: boolean
}

export interface ResultadoAjuste {
  /** Esquinas en la imagen sin girar, en sentido horario desde arriba a la izquierda. */
  esquinas: Esquinas
  rotacion: Rotacion
  /**
   * Las mismas esquinas en el orden para `motor.recortar(id, esquinasRecorte)`:
   * así el recorte sale ya girado.
   */
  esquinasRecorte: Esquinas
  /** false si las esquinas se cruzan o encierran un área mínima. */
  valido: boolean
}
