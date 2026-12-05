/**
 * Contratos compartidos entre capas y entre agentes.
 *
 * Cambiar este archivo es un cambio de contrato: hazlo en un PR pequeño y
 * propio antes de depender del cambio en otras tareas (ver AGENTS.md).
 */

/** Medida física en milímetros. */
export interface MedidaMm {
  ancho: number
  alto: number
}

/** Tamaño de papel del catálogo (src/core/data/papeles.json). */
export interface Papel {
  id: string
  nombre: string
  medida: MedidaMm
}

/** Tipo de documento con su tamaño físico (src/core/data/documentos.json). */
export interface TipoDocumento {
  id: string
  nombre: string
  medida: MedidaMm
  /** true si la medida ya se confirmó con un documento real. */
  confirmado: boolean
}

/** Punto en coordenadas de imagen (píxeles). */
export interface Punto {
  x: number
  y: number
}

/** Esquinas de un documento en una foto, en sentido horario desde arriba a la izquierda. */
export type Esquinas = [Punto, Punto, Punto, Punto]

export type Filtro = 'original' | 'documento' | 'gris' | 'byn'

export type Modo = 'capturar' | 'ajustar' | 'mejorar' | 'maquetar' | 'copiar'
