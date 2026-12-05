/**
 * Contrato público de la pantalla Capturar. La integración (App y `src/app/`)
 * le pasa datos por props y recibe las fotos por `oncaptura`.
 */
import type { Esquinas } from '../../../core/types'

/** Qué se escanea: un carné de dos caras o un documento de varias páginas. */
export type ModoCaptura = 'carne' | 'documento'

/** Cara de un carné. */
export type Cara = 'frente' | 'reverso'

/** De dónde salió la foto. */
export type OrigenCaptura = 'camara' | 'galeria' | 'archivos'

/** Una foto lista para pasar al motor (`motor.cargar(archivo)`). */
export interface Captura {
  archivo: Blob
  origen: OrigenCaptura
  modo: ModoCaptura
  /** Solo en modo carné: a qué cara corresponde. */
  cara?: Cara
}

/** Cuadro reducido de la cámara, en RGBA (misma forma que `Pixeles` del motor). */
export interface CuadroVideo {
  ancho: number
  alto: number
  datos: Uint8ClampedArray
}

/**
 * Resultado de una detección en vivo, en coordenadas del `CuadroVideo` que se
 * pasó. Es un subconjunto de `Deteccion` (src/worker/contrato.ts).
 */
export interface DeteccionEnVivo {
  esquinas: Esquinas
  automatica: boolean
}

/** Detector de bordes para la vista en vivo. Devuelve null si se descartó (hay otro más nuevo). */
export type DetectarEnVivo = (cuadro: CuadroVideo) => Promise<DeteccionEnVivo | null>

/** Por qué no hay cámara en vivo. La pantalla ofrece la cámara del sistema como respaldo. */
export type ErrorCamara = 'no-soportada' | 'denegada' | 'sin-camara' | 'ocupada' | 'desconocido'

/**
 * Cámara en vivo. `crearCamaraNavegador()` (camara.ts) es la implementación
 * con `getUserMedia`; las pruebas pasan una falsa.
 */
export interface Camara {
  /** true si el navegador ofrece `getUserMedia` en un contexto seguro. */
  disponible(): boolean
  /** Pide permiso, abre la cámara trasera y la muestra en `video`. */
  abrir(video: HTMLVideoElement): Promise<void>
  /** Foto a la mayor resolución posible. */
  tomarFoto(video: HTMLVideoElement): Promise<Blob>
  /** Cuadro reducido del video para el análisis en vivo; null si aún no hay imagen. */
  leerCuadro(video: HTMLVideoElement, maxLado: number): CuadroVideo | null
  /** Apaga la cámara (la luz de grabación se apaga). */
  cerrar(): void
}

/** Estado de las caras capturadas, para los LED del panel. */
export interface CarasCapturadas {
  frente: boolean
  reverso: boolean
}
