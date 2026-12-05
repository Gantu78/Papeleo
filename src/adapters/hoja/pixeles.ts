/** Codifica píxeles RGBA como JPEG con un `<canvas>` del hilo principal. */

/** Imagen RGBA sin comprimir (misma forma que `Pixeles` del motor). */
export interface Pixeles {
  ancho: number
  alto: number
  datos: Uint8ClampedArray
}

export async function pixelesAJpeg(p: Pixeles, calidad = 0.85): Promise<Blob> {
  const lienzo = document.createElement('canvas')
  lienzo.width = p.ancho
  lienzo.height = p.alto
  const ctx = lienzo.getContext('2d')
  if (!ctx) throw new Error('Sin contexto 2D')
  try {
    ctx.putImageData(
      new ImageData(p.datos as Uint8ClampedArray<ArrayBuffer>, p.ancho, p.alto),
      0,
      0,
    )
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
