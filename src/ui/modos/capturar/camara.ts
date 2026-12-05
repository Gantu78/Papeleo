/**
 * Cámara en vivo con `getUserMedia`, con respaldos para equipos de gama baja.
 *
 * Nota de capas: es código de navegador y debería vivir en
 * `src/adapters/camara/`. Está aquí porque este trabajo solo puede tocar
 * `src/ui/modos/`; la integración puede moverlo sin cambiar la interfaz
 * `Camara` (tipos.ts).
 */
import { tamanoCuadro } from './analisis'
import type { Camara, CuadroVideo, ErrorCamara } from './tipos'

/** Resolución pedida al flujo de video. La foto puede salir mayor con ImageCapture. */
const RESTRICCIONES: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
}

/** Tiempo máximo para `ImageCapture.takePhoto` antes de usar el cuadro del video. */
const ESPERA_FOTO_MS = 4000

interface ImageCaptureLike {
  takePhoto(): Promise<Blob>
}
type ImageCaptureCtor = new (pista: MediaStreamTrack) => ImageCaptureLike

export function crearCamaraNavegador(): Camara {
  let flujo: MediaStream | null = null
  let lienzo: HTMLCanvasElement | null = null

  function cerrar() {
    flujo?.getTracks().forEach((p) => p.stop())
    flujo = null
    if (lienzo) {
      lienzo.width = 0
      lienzo.height = 0
      lienzo = null
    }
  }

  return {
    disponible() {
      return (
        typeof navigator !== 'undefined' &&
        typeof navigator.mediaDevices?.getUserMedia === 'function' &&
        globalThis.isSecureContext !== false
      )
    },

    async abrir(video) {
      cerrar()
      try {
        flujo = await navigator.mediaDevices.getUserMedia(RESTRICCIONES)
      } catch (e) {
        // Algunos Android viejos rechazan las restricciones de tamaño.
        if ((e as Error)?.name !== 'OverconstrainedError') throw e
        flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: true })
      }
      // iOS exige muted + playsinline para reproducir sin pantalla completa.
      video.muted = true
      video.playsInline = true
      video.setAttribute('playsinline', '')
      video.srcObject = flujo
      await video.play()
    },

    async tomarFoto(video) {
      const pista = flujo?.getVideoTracks()[0]
      const IC = (globalThis as { ImageCapture?: ImageCaptureCtor }).ImageCapture
      if (pista && IC) {
        try {
          return await conEspera(new IC(pista).takePhoto(), ESPERA_FOTO_MS)
        } catch {
          // Hay equipos con ImageCapture roto: se usa el cuadro del video.
        }
      }
      return cuadroComoJpeg(video)
    },

    leerCuadro(video, maxLado) {
      lienzo ??= document.createElement('canvas')
      return leerCuadroVideo(video, lienzo, maxLado)
    },

    cerrar,
  }
}

/** Traduce el error de `getUserMedia` a un motivo que la pantalla sabe explicar. */
export function clasificarErrorCamara(e: unknown): ErrorCamara {
  const nombre = (e as { name?: string } | null)?.name
  switch (nombre) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'denegada'
    case 'NotFoundError':
    case 'OverconstrainedError':
    case 'DevicesNotFoundError':
      return 'sin-camara'
    case 'NotReadableError':
    case 'AbortError':
    case 'TrackStartError':
      return 'ocupada'
    case 'TypeError':
      return 'no-soportada'
    default:
      return 'desconocido'
  }
}

/**
 * Lee un cuadro reducido del video para el análisis en vivo. Reutiliza
 * `lienzo` para no crear memoria en cada cuadro. null si aún no hay imagen.
 */
export function leerCuadroVideo(
  video: HTMLVideoElement,
  lienzo: HTMLCanvasElement,
  maxLado?: number,
): CuadroVideo | null {
  if (video.readyState < 2 || !video.videoWidth) return null
  const { ancho, alto } = tamanoCuadro(video.videoWidth, video.videoHeight, maxLado)
  if (!ancho) return null
  if (lienzo.width !== ancho) lienzo.width = ancho
  if (lienzo.height !== alto) lienzo.height = alto
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(video, 0, 0, ancho, alto)
  return { ancho, alto, datos: ctx.getImageData(0, 0, ancho, alto).data }
}

async function cuadroComoJpeg(video: HTMLVideoElement): Promise<Blob> {
  const c = document.createElement('canvas')
  c.width = video.videoWidth
  c.height = video.videoHeight
  const ctx = c.getContext('2d')
  if (!ctx || !c.width) throw new Error('Sin imagen de la cámara')
  ctx.drawImage(video, 0, 0)
  try {
    return await new Promise<Blob>((ok, mal) =>
      c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo codificar'))), 'image/jpeg', 0.92),
    )
  } finally {
    c.width = 0
    c.height = 0
  }
}

function conEspera<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((ok, mal) => {
    const t = setTimeout(() => mal(new Error('Tiempo agotado')), ms)
    promesa.then(
      (v) => {
        clearTimeout(t)
        ok(v)
      },
      (e) => {
        clearTimeout(t)
        mal(e)
      },
    )
  })
}
