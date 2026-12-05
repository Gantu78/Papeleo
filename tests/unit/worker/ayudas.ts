import type { Esquinas, Punto } from '../../../src/core/types'
import type { Pixeles } from '../../../src/worker/contrato'

export function dentro(q: Esquinas, x: number, y: number): boolean {
  for (let i = 0; i < 4; i++) {
    const a = q[i]!
    const b = q[(i + 1) % 4]!
    if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < 0) return false
  }
  return true
}

/** Foto sintética: un cuadrilátero claro sobre fondo oscuro. */
export function fotoConDocumento(
  ancho: number,
  alto: number,
  q: Esquinas,
  papel = 235,
  fondo = 40,
): Pixeles {
  const datos = new Uint8ClampedArray(ancho * alto * 4)
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 4
      const v = dentro(q, x + 0.5, y + 0.5) ? papel : fondo
      datos[i] = v
      datos[i + 1] = v
      datos[i + 2] = v
      datos[i + 3] = 255
    }
  }
  return { ancho, alto, datos }
}

export function uniforme(ancho: number, alto: number, rgb: [number, number, number]): Pixeles {
  const datos = new Uint8ClampedArray(ancho * alto * 4)
  for (let i = 0; i < datos.length; i += 4) {
    datos[i] = rgb[0]
    datos[i + 1] = rgb[1]
    datos[i + 2] = rgb[2]
    datos[i + 3] = 255
  }
  return { ancho, alto, datos }
}

export function pixel(p: Pixeles, x: number, y: number): [number, number, number, number] {
  const i = (y * p.ancho + x) * 4
  return [p.datos[i]!, p.datos[i + 1]!, p.datos[i + 2]!, p.datos[i + 3]!]
}

export function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
