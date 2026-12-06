/**
 * Convierte una hoja (la misma `PaginaPdf` que va al PDF) en una imagen JPEG,
 * para la salida GUARDAR JPG (ADR 0003). Dibuja con un `<canvas>` del hilo
 * principal: es una sola imagen y se hace al pulsar el botón.
 */
import { mmAPixeles } from '../../core/unidades'
import type { PaginaPdf } from '../pdf/tipos'
import { TRAZO_CORTE } from '../pdf/generar'

/** 200 DPI: nítido al imprimir y liviano para enviar (Carta ≈ 1700 × 2200 px). */
export const DPI_JPEG = 200

export async function hojaAJpeg(hoja: PaginaPdf, dpi = DPI_JPEG, calidad = 0.9): Promise<Blob> {
  const px = (mm: number) => mmAPixeles(mm, dpi)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(px(hoja.papel.ancho))
  lienzo.height = Math.round(px(hoja.papel.alto))
  const ctx = lienzo.getContext('2d')
  if (!ctx) throw new Error('Sin contexto 2D')
  try {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, lienzo.width, lienzo.height)
    ctx.imageSmoothingQuality = 'high'

    // La misma imagen puede repetirse en la hoja: se decodifica una vez.
    const decodificadas = new Map<Uint8Array, ImageBitmap>()
    try {
      for (const img of hoja.imagenes) {
        let mapa = decodificadas.get(img.datos)
        if (!mapa) {
          mapa = await createImageBitmap(
            new Blob([img.datos as Uint8Array<ArrayBuffer>], { type: img.tipo }),
          )
          decodificadas.set(img.datos, mapa)
        }
        const r = img.rect
        ctx.drawImage(mapa, px(r.x), px(r.y), px(r.ancho), px(r.alto))
      }
    } finally {
      decodificadas.forEach((m) => m.close())
    }

    const gris = Math.round(TRAZO_CORTE.gris * 255)
    ctx.strokeStyle = `rgb(${gris}, ${gris}, ${gris})`
    ctx.lineWidth = Math.max(1, px(TRAZO_CORTE.grosorMm))
    ctx.setLineDash(TRAZO_CORTE.discontinuo.map(px))
    for (const s of hoja.lineasCorte ?? []) {
      ctx.beginPath()
      ctx.moveTo(px(s.x1), px(s.y1))
      ctx.lineTo(px(s.x2), px(s.y2))
      ctx.stroke()
    }

    return await new Promise<Blob>((ok, mal) =>
      lienzo.toBlob(
        (b) => (b ? ok(b) : mal(new Error('No se pudo codificar'))),
        'image/jpeg',
        calidad,
      ),
    )
  } finally {
    lienzo.width = 0
    lienzo.height = 0
  }
}
