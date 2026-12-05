/**
 * Tipos públicos del modo Maquetar y de la vista de hoja que comparte con Copiar.
 *
 * Si la integración los necesita fuera de la UI (src/app), conviene moverlos a
 * src/core/types.ts en un PR propio (AGENTS.md, «contratos»).
 */
import type {
  Distribucion,
  MedidaMm,
  Orientacion,
  RectanguloMm,
  SegmentoMm,
} from '../../../core/types'

/** Cómo se imprime la copia. Independiente del filtro de Mejorar. */
export type ModoColor = 'color' | 'gris' | 'byn'

/** Copias (juegos frente + reverso) por hoja que ofrece el panel. */
export type CopiasPorHoja = 1 | 2 | 'llenar'

/** Todo lo que el usuario elige en Maquetar. Es serializable (sin imágenes). */
export interface AjustesMaquetar {
  /** Id de src/core/data/papeles.json. */
  papelId: string
  /** Id de src/core/data/documentos.json, o ID_PERSONALIZADO. */
  documentoId: string
  /** Medida del documento si `documentoId` es ID_PERSONALIZADO. */
  medidaPersonalizada?: MedidaMm
  orientacion: Orientacion
  distribucion: Distribucion
  /** Factor respecto al tamaño real (1,5 = 150 %) o 'ajustar' a la hoja. */
  escala: number | 'ajustar'
  copias: CopiasPorHoja
  lineasCorte: boolean
  modoColor: ModoColor
}

/** Una imagen colocada sobre la hoja para la vista previa. */
export interface ImagenVista {
  rect: RectanguloMm
  /** Texto si no hay imagen (FRENTE, REVERSO, PÁGINA 2…). */
  etiqueta: string
  /** URL de la imagen (object URL o data URL); sin ella se dibuja la etiqueta. */
  url?: string
}

/**
 * Hoja lista para dibujar. Tiene la misma forma que la PaginaPdf del adaptador,
 * con URLs en lugar de bytes: la app la traduce al generar el PDF.
 */
export interface VistaHoja {
  papel: MedidaMm
  imagenes: ImagenVista[]
  lineasCorte: SegmentoMm[]
}
