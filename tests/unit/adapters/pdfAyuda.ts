import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFDict,
  decodePDFRawStream,
} from '@cantoo/pdf-lib'

import jpegConExif from '../../fixtures/rojo-con-exif.jpg?inline'
import pngAzul from '../../fixtures/azul.png?inline'

const FIXTURES = { 'rojo-con-exif.jpg': jpegConExif, 'azul.png': pngAzul }

/** Bytes de un fixture (Vite los entrega como data URL en base64). */
export function fixture(nombre: keyof typeof FIXTURES): Uint8Array {
  const base64 = FIXTURES[nombre].split(',')[1]!
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

/** Texto decodificado del flujo de contenido de una página. */
export async function contenidoPagina(bytes: Uint8Array, n = 0): Promise<string> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  const pagina = doc.getPage(n)
  const contenido = pagina.node.Contents()
  const flujos = contenido instanceof PDFArray ? contenido.asArray() : contenido ? [contenido] : []
  const dec = new TextDecoder('latin1')
  return flujos
    .map((ref) => doc.context.lookup(ref))
    .map((f) => {
      if (!(f instanceof PDFRawStream)) throw new Error('flujo inesperado')
      return dec.decode(decodePDFRawStream(f).decode())
    })
    .join('\n')
}

/** Número de imágenes incrustadas en el documento. */
export async function contarImagenes(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  return doc.context
    .enumerateIndirectObjects()
    .filter(
      ([, o]) =>
        o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'),
    ).length
}

export async function infoDict(bytes: Uint8Array): Promise<PDFDict | undefined> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  const info = doc.context.trailerInfo.Info
  return info ? doc.context.lookup(info, PDFDict) : undefined
}

const NUM = String.raw`(-?\d+(?:\.\d+)?)`

/** Operadores `a b c d e f cm` seguidos de un `Do`, como números. */
export function matricesDeImagen(contenido: string): number[][] {
  const re = new RegExp(`${Array(6).fill(NUM).join(' ')} cm\\s*/\\S+ Do`, 'g')
  return [...contenido.matchAll(re)].map((m) => m.slice(1, 7).map(Number))
}

/** Operadores `x y w h re`. */
export function rectangulos(contenido: string): number[][] {
  const re = new RegExp(`${Array(4).fill(NUM).join(' ')} re`, 'g')
  return [...contenido.matchAll(re)].map((m) => m.slice(1, 5).map(Number))
}
