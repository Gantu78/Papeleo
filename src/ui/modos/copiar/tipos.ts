/** Tipos públicos del modo Copiar. */
import type { ModoColor } from '../maquetar/tipos'

/** Salidas del modo Copiar (ADR 0007). */
export type AccionCopiar = 'pdf' | 'imprimir' | 'compartir' | 'jpg'

/** Datos de la copia que se muestran en la pantalla. */
export interface ResumenCopia {
  /** Nombre del papel tal como se muestra (Carta, A4…). */
  papel: string
  /** Escala en porcentaje respecto al tamaño real; sin ella (documento de varias páginas) no se muestra. */
  escala?: number
  modoColor?: ModoColor
  /** Peso del PDF generado, si ya se conoce. */
  bytes?: number
}

/** Una página de documento para el flujo «documento a PDF». */
export interface PaginaDocumento {
  url: string
  /** Proporciones de la imagen recortada (píxeles o mm, solo importa la relación). */
  ancho: number
  alto: number
}
