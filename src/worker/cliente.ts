/**
 * Cliente del motor de imagen para el hilo principal. Es la única puerta de
 * entrada al worker para la capa `app`.
 *
 * Crea el worker de forma diferida, y cubre a los navegadores sin
 * `OffscreenCanvas` en workers (Safari 16.0 a 16.3): ahí decodifica y codifica
 * en el hilo principal con un `<canvas>`, y el resto del trabajo sigue en el
 * worker.
 */
import * as Comlink from 'comlink'
import type { Esquinas } from '../core/types'
import type {
  AjustesFiltro,
  Deteccion,
  ImagenCargada,
  ImagenExportada,
  ImagenRecortada,
  OpcionesRecorte,
  Pixeles,
} from './contrato'
import { LADO_TRABAJO, LADO_VISTA_PREVIA } from './contrato'
import type { ApiMotor } from './motor.worker'
import { factorReduccion } from './pixeles'
import { ultimoGana } from './ultimoGana'

export interface MotorImagen {
  cargar(archivo: Blob): Promise<ImagenCargada>
  detectar(id: string): Promise<Deteccion>
  /**
   * Detección sobre un cuadro de la cámara en vivo (unos 320 px). Si llega
   * otro cuadro antes de terminar, este devuelve null.
   */
  detectarEnVivo(cuadro: Pixeles): Promise<Deteccion | null>
  recortar(id: string, esquinas: Esquinas, opciones?: OpcionesRecorte): Promise<ImagenRecortada>
  /** Vista previa. Si se pide otra antes de terminar, esta devuelve null. */
  vistaPrevia(id: string, ajustes?: AjustesFiltro, maxLado?: number): Promise<Pixeles | null>
  exportar(id: string, ajustes: AjustesFiltro, calidad?: number): Promise<ImagenExportada>
  liberar(id: string): Promise<void>
  /** Borra todas las imágenes y apaga el worker. */
  cerrar(): Promise<void>
}

export function crearMotorImagen(): MotorImagen {
  const worker = new Worker(new URL('./motor.worker.ts', import.meta.url), {
    type: 'module',
    name: 'papeleo-motor',
  })
  const remoto = Comlink.wrap<ApiMotor>(worker)
  const capacidades = remoto.capacidades()

  const vistaPrevia = ultimoGana((id: string, ajustes?: AjustesFiltro, maxLado?: number) =>
    remoto.vistaPrevia(id, ajustes, maxLado ?? LADO_VISTA_PREVIA),
  )

  const detectarEnVivo = ultimoGana((cuadro: Pixeles) => {
    // Copia: el cuadro de la interfaz puede seguir en uso y el búfer se transfiere.
    const copia = { ancho: cuadro.ancho, alto: cuadro.alto, datos: cuadro.datos.slice() }
    return remoto.detectarPixeles(Comlink.transfer(copia, [copia.datos.buffer]))
  })

  return {
    async cargar(archivo) {
      if ((await capacidades).lienzoEnWorker) return remoto.cargarArchivo(archivo, LADO_TRABAJO)
      const p = await decodificarEnHiloPrincipal(archivo, LADO_TRABAJO)
      return remoto.cargarPixeles(Comlink.transfer(p, [p.datos.buffer]), LADO_TRABAJO)
    },
    detectar: (id) => remoto.detectar(id),
    detectarEnVivo,
    recortar: (id, esquinas, opciones) => remoto.recortar(id, esquinas, opciones),
    vistaPrevia,
    async exportar(id, ajustes, calidad = 0.9) {
      if ((await capacidades).lienzoEnWorker) return remoto.exportar(id, ajustes, calidad)
      const p = await remoto.procesar(id, ajustes)
      const tipo = ajustes.filtro === 'byn' ? 'image/png' : 'image/jpeg'
      return codificarEnHiloPrincipal(p, tipo, calidad)
    },
    liberar: (id) => remoto.liberar(id),
    async cerrar() {
      try {
        await remoto.liberarTodo()
      } finally {
        remoto[Comlink.releaseProxy]()
        worker.terminate()
      }
    },
  }
}

/** Para pintar una vista previa en un `<canvas>` de la interfaz. */
export function aImageData(p: Pixeles): ImageData {
  return new ImageData(p.datos as Uint8ClampedArray<ArrayBuffer>, p.ancho, p.alto)
}

async function decodificarEnHiloPrincipal(archivo: Blob, maxLado: number): Promise<Pixeles> {
  const url = URL.createObjectURL(archivo)
  try {
    // <img> respeta la orientación EXIF en Safari y Chrome actuales.
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const f = factorReduccion(img.naturalWidth, img.naturalHeight, maxLado)
    const ancho = Math.max(1, Math.round(img.naturalWidth * f))
    const alto = Math.max(1, Math.round(img.naturalHeight * f))
    const c = document.createElement('canvas')
    c.width = ancho
    c.height = alto
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Sin contexto 2D')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, ancho, alto)
    const datos = ctx.getImageData(0, 0, ancho, alto).data
    c.width = 0
    c.height = 0
    return { ancho, alto, datos }
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function codificarEnHiloPrincipal(
  p: Pixeles,
  tipo: 'image/jpeg' | 'image/png',
  calidad: number,
): Promise<ImagenExportada> {
  const c = document.createElement('canvas')
  c.width = p.ancho
  c.height = p.alto
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Sin contexto 2D')
  ctx.putImageData(aImageData(p), 0, 0)
  const blob = await new Promise<Blob>((ok, mal) =>
    c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo codificar'))), tipo, calidad),
  )
  c.width = 0
  c.height = 0
  return { bytes: new Uint8Array(await blob.arrayBuffer()), tipo, ancho: p.ancho, alto: p.alto }
}
