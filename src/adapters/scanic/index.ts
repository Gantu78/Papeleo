/**
 * Adaptador de scanic: detección automática de los bordes del documento.
 *
 * - scanic se carga de forma diferida (import dinámico) la primera vez.
 * - Solo se usa el detector clásico. El detector "ml" descarga un modelo de
 *   un CDN y eso rompe la regla de cero red (AGENTS.md, regla 1).
 * - Recibe la imagen ya reducida (ver `LADO_DETECCION`): así scanic no hace
 *   otra copia a tamaño completo, y el lienzo en software basta cuando no hay
 *   `OffscreenCanvas`.
 * - La decisión de qué hacer si falla (recuadro por defecto, validar forma)
 *   es del worker, no de este adaptador.
 */
import type { Esquinas, Punto } from '../../core/types'
import { asegurarLienzo } from './lienzoSoftware'

/** Lado máximo con el que scanic busca bordes (más grande = más lento). */
export const LADO_DETECCION = 800

export interface ImagenDeteccion {
  width: number
  height: number
  data: Uint8ClampedArray
}

export interface ResultadoScanic {
  /** Esquinas en el orden de Papeleo, o null si no encontró nada. */
  esquinas: Esquinas | null
  /** 0 a 1. */
  confianza: number
  /** false si scanic devolvió solo una suposición (forma no válida). */
  valida: boolean
}

interface EsquinasScanic {
  topLeft: Punto
  topRight: Punto
  bottomRight: Punto
  bottomLeft: Punto
}

type Escaner = InstanceType<typeof import('scanic').Scanner>

let escaner: Promise<Escaner> | null = null

function obtenerEscaner(): Promise<Escaner> {
  if (!escaner) {
    const carga = import('scanic').then(async ({ Scanner }) => {
      asegurarLienzo()
      const s = new Scanner({ detector: 'classical' })
      await s.initialize()
      return s
    })
    // Si falla la carga, permitir reintentar la próxima vez.
    carga.catch(() => {
      if (escaner === carga) escaner = null
    })
    escaner = carga
  }
  return escaner
}

/** Convierte las esquinas de scanic al contrato de Papeleo (horario desde arriba-izquierda). */
export function desdeScanic(c: EsquinasScanic): Esquinas {
  const p = (q: Punto): Punto => ({ x: q.x, y: q.y })
  return [p(c.topLeft), p(c.topRight), p(c.bottomRight), p(c.bottomLeft)]
}

function comoImageData(img: ImagenDeteccion): ImagenDeteccion {
  // Con OffscreenCanvas real, putImageData exige un ImageData de verdad.
  if (typeof ImageData !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      return new ImageData(img.data as Uint8ClampedArray<ArrayBuffer>, img.width, img.height)
    } catch {
      // Sigue con el objeto plano.
    }
  }
  return img
}

/**
 * Busca los bordes del documento. `imagen` no debe pasar de `LADO_DETECCION`
 * por lado. Lanza un error si scanic no se puede cargar.
 */
export async function detectarConScanic(imagen: ImagenDeteccion): Promise<ResultadoScanic> {
  if (Math.max(imagen.width, imagen.height) > LADO_DETECCION) {
    throw new Error(`La imagen para detección debe medir como mucho ${LADO_DETECCION} px por lado`)
  }
  const s = await obtenerEscaner()
  const r = await s.scan(comoImageData(imagen) as ImageData, {
    mode: 'detect',
    detector: 'classical',
    maxProcessingDimension: LADO_DETECCION,
  })
  if (!r.success || !r.corners)
    return { esquinas: null, confianza: r.confidence ?? 0, valida: false }
  return {
    esquinas: desdeScanic(r.corners),
    confianza: r.confidence ?? 0,
    valida: r.isValid !== false,
  }
}
