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

/** Orientación de la hoja. */
export type Orientacion = 'vertical' | 'horizontal'

/** Cómo se colocan las dos caras de un juego: frente arriba y reverso abajo, o lado a lado. */
export type Distribucion = 'apiladas' | 'lado-a-lado'

/** Rectángulo en milímetros, con origen en la esquina superior izquierda de la hoja. */
export interface RectanguloMm {
  x: number
  y: number
  ancho: number
  alto: number
}

/** Segmento de recta en milímetros (líneas de corte), mismo origen que RectanguloMm. */
export interface SegmentoMm {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Un juego es el frente y el reverso de un documento. */
export interface Juego {
  frente: RectanguloMm
  reverso: RectanguloMm
}

/** Entrada de calcularDisposicion (src/core/disposicion.ts). Medidas en mm. */
export interface OpcionesDisposicion {
  /** Medida de la hoja ya orientada. */
  papel: MedidaMm
  /** Medida física real del documento (100 %). */
  documento: MedidaMm
  /** Factor respecto al tamaño real (1 = 100 %, 1,5 = 150 %) o 'ajustar' a la hoja. */
  escala: number | 'ajustar'
  /** Juegos por hoja, o 'llenar' para todos los que quepan. Por defecto 1. */
  repeticiones?: number | 'llenar'
  /** Margen en los cuatro bordes de la hoja. Por defecto MARGEN_MM. */
  margen?: number
  /** Espacio entre caras. Por defecto SEPARACION_MM. */
  separacion?: number
  /** Por defecto 'apiladas'. */
  distribucion?: Distribucion
  /** Por defecto false. */
  lineasCorte?: boolean
}

export type AvisoDisposicion =
  /** Ni un juego cabe a esta escala. Se devuelve un juego centrado que se sale de la hoja. */
  | {
      tipo: 'no-cabe'
      /** Milímetros que sobran a lo ancho y a lo alto del área imprimible (0 si no sobra). */
      excesoAncho: number
      excesoAlto: number
      /** Mayor factor de escala con el que sí cabe un juego (0 si ni con escala mínima cabe). */
      escalaMaxima: number
    }
  /** Se pidieron más juegos de los que caben. */
  | { tipo: 'repeticiones-reducidas'; pedidas: number; colocadas: number }

/** Resultado de calcularDisposicion: la misma geometría alimenta la vista previa y el PDF. */
export interface Disposicion {
  papel: MedidaMm
  /** Factor de escala aplicado (resuelve 'ajustar'). */
  escala: number
  /** Medida de cada cara ya escalada. */
  cara: MedidaMm
  juegos: Juego[]
  lineasCorte: SegmentoMm[]
  /** true si todos los juegos caben dentro del área imprimible. */
  cabe: boolean
  avisos: AvisoDisposicion[]
}
