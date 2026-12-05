/**
 * Tipos públicos de la pantalla Mejorar.
 *
 * La capa `ui` no importa del worker (ADR 0012), así que aquí se declaran las
 * formas que la pantalla necesita. Son estructuralmente iguales a las del
 * motor (`AjustesFiltro`, `Pixeles` y `MotorImagen.vistaPrevia` en
 * `src/worker/`), de modo que la integración puede pasar
 * `motor.vistaPrevia` tal cual. Una prueba de tipos lo vigila. Cuando esos
 * tipos pasen a `src/core/types.ts`, estos deberían reexportarlos.
 */
import type { Filtro } from '../../../core/types'

/** Una de las dos caras del documento. */
export type Cara = 'frente' | 'reverso'

export const CARAS: readonly Cara[] = ['frente', 'reverso']

/** Ajustes de mejora de una cara (igual que `AjustesFiltro` del motor). */
export interface AjustesMejora {
  filtro: Filtro
  /** -100 (más oscuro) a 100 (más claro). 0 = sin cambio. */
  brillo: number
  /** -100 (menos contraste) a 100 (más contraste). 0 = sin cambio. */
  contraste: number
}

export type AjustesPorCara = Record<Cara, AjustesMejora>

/** Imagen RGBA sin comprimir (igual que `Pixeles` del motor). */
export interface ImagenVista {
  ancho: number
  alto: number
  datos: Uint8ClampedArray
}

/**
 * Genera la vista previa de una imagen ya recortada con unos ajustes.
 * Devuelve null si otra petición la reemplazó (el motor es «último gana»).
 * Encaja con `MotorImagen.vistaPrevia(id, ajustes, maxLado)`.
 */
export type GeneradorVista = (
  id: string,
  ajustes: AjustesMejora,
  maxLado?: number,
) => Promise<ImagenVista | null>

/** Identificadores en el motor de las caras recortadas. Una cara sin id no se muestra. */
export type ImagenesPorCara = Partial<Record<Cara, string>>
