/**
 * Utilidades comunes sobre pdf-lib. pdf-lib se carga de forma diferida para no
 * pesar en el JavaScript inicial (AGENTS.md, regla 7).
 */
import type { PDFDocument, PDFPage } from '@cantoo/pdf-lib'
import { mmAPuntos } from '../../core/unidades'
import { puntoAPdf, rectanguloAPdf } from './geometria'
import type { RectanguloMm, SegmentoMm } from './tipos'

export type PdfLib = typeof import('@cantoo/pdf-lib')

let cargando: Promise<PdfLib> | undefined

/** Carga pdf-lib una sola vez, bajo demanda. */
export function cargarPdfLib(): Promise<PdfLib> {
  cargando ??= import('@cantoo/pdf-lib')
  return cargando
}

/**
 * Crea un documento sin metadatos: ni productor, ni creador, ni fechas
 * (AGENTS.md, regla 5).
 */
export async function crearDocumento(lib: PdfLib): Promise<PDFDocument> {
  return lib.PDFDocument.create({ updateMetadata: false })
}

export async function guardar(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({ useObjectStreams: false })
}

export interface Trazo {
  /** Grosor de la línea en mm. */
  grosorMm: number
  /** Gris de 0 (negro) a 1 (blanco). */
  gris?: number
  /** Patrón discontinuo en mm: [trazo, hueco]. */
  discontinuo?: [number, number]
}

function estiloTrazo(lib: PdfLib, t: Trazo) {
  const ops = [lib.setLineWidth(mmAPuntos(t.grosorMm)), lib.setStrokingGrayscaleColor(t.gris ?? 0)]
  if (t.discontinuo) {
    ops.push(lib.setDashPattern(t.discontinuo.map(mmAPuntos), 0))
  }
  return ops
}

export function dibujarSegmento(
  lib: PdfLib,
  pagina: PDFPage,
  altoHojaMm: number,
  s: SegmentoMm,
  t: Trazo,
): void {
  const a = puntoAPdf(s.x1, s.y1, altoHojaMm)
  const b = puntoAPdf(s.x2, s.y2, altoHojaMm)
  pagina.pushOperators(
    lib.pushGraphicsState(),
    ...estiloTrazo(lib, t),
    lib.moveTo(a.x, a.y),
    lib.lineTo(b.x, b.y),
    lib.stroke(),
    lib.popGraphicsState(),
  )
}

/** Rectángulo relleno, sin borde: sus bordes miden exactamente lo indicado. */
export function rellenarRectangulo(
  lib: PdfLib,
  pagina: PDFPage,
  altoHojaMm: number,
  rect: RectanguloMm,
  gris: number,
): void {
  const r = rectanguloAPdf(rect, altoHojaMm)
  pagina.pushOperators(
    lib.pushGraphicsState(),
    lib.setFillingGrayscaleColor(gris),
    lib.rectangle(r.x, r.y, r.ancho, r.alto),
    lib.fill(),
    lib.popGraphicsState(),
  )
}
