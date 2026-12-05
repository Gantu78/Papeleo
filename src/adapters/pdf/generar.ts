/**
 * Genera un PDF con imágenes colocadas en milímetros exactos.
 *
 * La geometría (dónde va cada cara) la calcula src/core; aquí solo se dibuja.
 */
import type { PDFImage } from '@cantoo/pdf-lib'
import { mmAPuntos } from '../../core/unidades'
import { cargarPdfLib, crearDocumento, dibujarSegmento, guardar } from './documento'
import { cabeEnHoja, rectanguloAPdf } from './geometria'
import { quitarMetadatosJpeg } from './metadatos'
import type { ImagenColocada, PaginaPdf } from './tipos'

/** Línea de corte: 0,2 mm, gris medio, 2 mm de trazo y 1,5 mm de hueco. */
export const TRAZO_CORTE = { grosorMm: 0.2, gris: 0.45, discontinuo: [2, 1.5] as [number, number] }

export class ErrorPdf extends Error {
  constructor(
    public readonly codigo: 'sin-paginas' | 'papel-invalido' | 'no-cabe',
    mensaje: string,
  ) {
    super(mensaje)
    this.name = 'ErrorPdf'
  }
}

export async function generarPdf(paginas: PaginaPdf[]): Promise<Uint8Array> {
  if (paginas.length === 0) throw new ErrorPdf('sin-paginas', 'El PDF necesita al menos una página')
  validar(paginas)

  const lib = await cargarPdfLib()
  const doc = await crearDocumento(lib)
  // La misma imagen puede repetirse en la hoja: se incrusta una sola vez.
  const incrustadas = new Map<Uint8Array, PDFImage>()

  const incrustar = async (img: ImagenColocada): Promise<PDFImage> => {
    const previa = incrustadas.get(img.datos)
    if (previa) return previa
    const nueva =
      img.tipo === 'image/jpeg'
        ? await doc.embedJpg(quitarMetadatosJpeg(img.datos))
        : await doc.embedPng(img.datos)
    incrustadas.set(img.datos, nueva)
    return nueva
  }

  for (const p of paginas) {
    const { ancho, alto } = p.papel
    const pagina = doc.addPage([mmAPuntos(ancho), mmAPuntos(alto)])

    for (const img of p.imagenes) {
      const imagen = await incrustar(img)
      const r = rectanguloAPdf(img.rect, alto)
      const nombre = pagina.node.newXObject('Image', imagen.ref)
      // La imagen unitaria se escala al rectángulo exacto: q w 0 0 h x y cm /Im Do Q
      pagina.pushOperators(
        lib.pushGraphicsState(),
        lib.concatTransformationMatrix(r.ancho, 0, 0, r.alto, r.x, r.y),
        lib.drawObject(nombre),
        lib.popGraphicsState(),
      )
    }

    for (const s of p.lineasCorte ?? []) {
      dibujarSegmento(lib, pagina, alto, s, TRAZO_CORTE)
    }
  }

  return guardar(doc)
}

function validar(paginas: PaginaPdf[]): void {
  paginas.forEach((p, n) => {
    const { ancho, alto } = p.papel
    if (!(ancho > 0 && alto > 0 && Number.isFinite(ancho) && Number.isFinite(alto))) {
      throw new ErrorPdf('papel-invalido', `Página ${n + 1}: tamaño de papel inválido`)
    }
    for (const img of p.imagenes) {
      if (!cabeEnHoja(img.rect, p.papel)) {
        throw new ErrorPdf('no-cabe', `Página ${n + 1}: una imagen se sale de la hoja`)
      }
    }
  })
}
