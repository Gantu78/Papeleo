/**
 * Limpieza de metadatos de JPEG antes de incrustarlo en el PDF.
 *
 * pdf-lib copia los bytes JPEG tal cual (DCTDecode), así que cualquier EXIF
 * (GPS, modelo de cámara, fecha) acabaría dentro del PDF. Los PNG no tienen
 * este problema: pdf-lib decodifica los píxeles y descarta los fragmentos de
 * texto.
 *
 * Se conservan APP0 (JFIF), APP2 (perfil de color ICC) y APP14 (Adobe, necesario
 * para interpretar bien los colores). Se quitan el resto de APPn y los
 * comentarios (COM). La orientación EXIF se pierde: la imagen debe llegar ya
 * rotada.
 */

const CONSERVAR = new Set([0xe0, 0xe2, 0xee])

export function quitarMetadatosJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('No es un JPEG válido')
  }
  const partes: Uint8Array[] = [bytes.subarray(0, 2)]
  let i = 2
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) throw new Error('JPEG mal formado')
    const marcador = bytes[i + 1]!
    // Relleno entre segmentos.
    if (marcador === 0xff) {
      i += 1
      continue
    }
    // Inicio de los datos de imagen: copiar todo lo que queda.
    if (marcador === 0xda) {
      partes.push(bytes.subarray(i))
      return unir(partes)
    }
    const largo = (bytes[i + 2]! << 8) | bytes[i + 3]!
    const fin = i + 2 + largo
    if (largo < 2 || fin > bytes.length) throw new Error('JPEG mal formado')
    const esApp = marcador >= 0xe0 && marcador <= 0xef
    const quitar = (esApp && !CONSERVAR.has(marcador)) || marcador === 0xfe
    if (!quitar) partes.push(bytes.subarray(i, fin))
    i = fin
  }
  throw new Error('JPEG sin datos de imagen')
}

function unir(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((n, p) => n + p.length, 0)
  const salida = new Uint8Array(total)
  let o = 0
  for (const p of partes) {
    salida.set(p, o)
    o += p.length
  }
  return salida
}
