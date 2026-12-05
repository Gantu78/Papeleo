/**
 * Contrato del motor de imagen (worker).
 *
 * Estos tipos los usa la capa `app` a través de `cliente.ts`. Si otras capas
 * los necesitan, deberían pasar a `src/core/types.ts` en un PR propio
 * (ver AGENTS.md, "Trabajo en paralelo").
 */
import type { Esquinas, Filtro, MedidaMm } from '../core/types'

/** Lado máximo de la foto de trabajo. 2560 px ≈ 6,5 MP: unos 26 MB en RGBA. */
export const LADO_TRABAJO = 2560
/** Lado máximo por defecto de las vistas previas. */
export const LADO_VISTA_PREVIA = 1024

/**
 * Imagen RGBA sin comprimir. Es la forma universal de mover píxeles: funciona
 * en todos los navegadores objetivo y en Node (pruebas). `datos.buffer` se
 * transfiere entre hilos sin copiar.
 */
export interface Pixeles {
  ancho: number
  alto: number
  datos: Uint8ClampedArray
}

/** Ajustes de mejora que el usuario elige en el modo Mejorar. */
export interface AjustesFiltro {
  filtro: Filtro
  /** -100 (más oscuro) a 100 (más claro). 0 = sin cambio. */
  brillo: number
  /** -100 (menos contraste) a 100 (más contraste). 0 = sin cambio. */
  contraste: number
}

export const AJUSTES_POR_DEFECTO: AjustesFiltro = {
  filtro: 'documento',
  brillo: 0,
  contraste: 0,
}

/** Resultado de cargar una foto en el motor. */
export interface ImagenCargada {
  /** Identificador para las siguientes operaciones. */
  id: string
  /** Tamaño de trabajo (ya reducido para cuidar la memoria). */
  ancho: number
  alto: number
}

/** Resultado de la detección automática de bordes. */
export interface Deteccion {
  /**
   * Esquinas en coordenadas de la imagen de trabajo, en sentido horario desde
   * arriba a la izquierda. Si la detección falla, es un recuadro por defecto
   * para que el usuario lo ajuste a mano.
   */
  esquinas: Esquinas
  /** true si scanic encontró un documento con forma válida. */
  automatica: boolean
  /** Qué tan "documento" parece el recuadro, de 0 a 1. */
  confianza: number
}

/** Cómo calcular el tamaño en píxeles del recorte enderezado. */
export interface OpcionesRecorte {
  /**
   * Medida física del documento. Si se da, el recorte toma exactamente su
   * proporción (importante para imprimir a tamaño real).
   */
  medida?: MedidaMm
  /** Resolución deseada si hay `medida`. Por defecto 300. */
  dpi?: number
  /** Tope de píxeles totales del recorte. Por defecto 9 MP (A4 a 300 DPI). */
  maxPixeles?: number
}

export interface ImagenRecortada {
  id: string
  ancho: number
  alto: number
}

/** Imagen final comprimida, lista para el PDF. Sin EXIF ni metadatos. */
export interface ImagenExportada {
  bytes: Uint8Array
  tipo: 'image/jpeg' | 'image/png'
  ancho: number
  alto: number
}

/** Lo que el motor puede hacer en este navegador. */
export interface Capacidades {
  /** El worker puede decodificar y codificar imágenes (OffscreenCanvas 2D). */
  lienzoEnWorker: boolean
}
