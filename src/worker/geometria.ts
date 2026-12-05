/**
 * Geometría pura del recorte: orden de esquinas, homografía y tamaño de salida.
 * Sin DOM; se prueba en Node.
 */
import type { Esquinas, MedidaMm, Punto } from '../core/types'
import type { OpcionesRecorte } from './contrato'

/** Matriz 3×3 en orden de filas. */
export type Matriz3 = [number, number, number, number, number, number, number, number, number]

const MM_POR_PULGADA = 25.4

/** Ordena cuatro puntos cualesquiera en sentido horario desde arriba a la izquierda. */
export function ordenarEsquinas(puntos: readonly Punto[]): Esquinas {
  if (puntos.length !== 4) throw new Error('Se necesitan exactamente 4 esquinas')
  const cx = puntos.reduce((s, p) => s + p.x, 0) / 4
  const cy = puntos.reduce((s, p) => s + p.y, 0) / 4
  // Ángulo desde el centro; en coordenadas de imagen (y hacia abajo) crecer el
  // ángulo es ir en sentido horario.
  const ordenados = [...puntos].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  )
  // Empezar por el más cercano a arriba-izquierda (menor x + y).
  let inicio = 0
  for (let i = 1; i < 4; i++) {
    const p = ordenados[i]!
    const q = ordenados[inicio]!
    if (p.x + p.y < q.x + q.y) inicio = i
  }
  const r = [0, 1, 2, 3].map((k) => {
    const p = ordenados[(inicio + k) % 4]!
    return { x: p.x, y: p.y }
  })
  return [r[0]!, r[1]!, r[2]!, r[3]!]
}

/** Recuadro por defecto (margen del 10 %) cuando la detección falla. */
export function esquinasPorDefecto(ancho: number, alto: number, margen = 0.1): Esquinas {
  const mx = ancho * margen
  const my = alto * margen
  return [
    { x: mx, y: my },
    { x: ancho - mx, y: my },
    { x: ancho - mx, y: alto - my },
    { x: mx, y: alto - my },
  ]
}

/** Lleva las esquinas dentro de la imagen. */
export function limitarEsquinas(esquinas: Esquinas, ancho: number, alto: number): Esquinas {
  const lim = (p: Punto): Punto => ({
    x: Math.min(Math.max(p.x, 0), ancho),
    y: Math.min(Math.max(p.y, 0), alto),
  })
  return [lim(esquinas[0]), lim(esquinas[1]), lim(esquinas[2]), lim(esquinas[3])]
}

/** Escala las esquinas (por ejemplo, de la imagen de trabajo a otra resolución). */
export function escalarEsquinas(esquinas: Esquinas, factor: number): Esquinas {
  const e = (p: Punto): Punto => ({ x: p.x * factor, y: p.y * factor })
  return [e(esquinas[0]), e(esquinas[1]), e(esquinas[2]), e(esquinas[3])]
}

/** true si el cuadrilátero es convexo y no degenerado (se puede enderezar). */
export function esConvexo(esquinas: Esquinas): boolean {
  let signo = 0
  for (let i = 0; i < 4; i++) {
    const a = esquinas[i]!
    const b = esquinas[(i + 1) % 4]!
    const c = esquinas[(i + 2) % 4]!
    const cruz = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
    if (Math.abs(cruz) < 1e-9) return false
    const s = Math.sign(cruz)
    if (signo === 0) signo = s
    else if (s !== signo) return false
  }
  return true
}

function distancia(a: Punto, b: Punto): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/**
 * Calcula el tamaño en píxeles del recorte.
 *
 * - Sin `medida`: usa el largo de los lados en la foto (no inventa detalle).
 * - Con `medida`: respeta exactamente su proporción, a `dpi` (300 por defecto),
 *   sin superar la resolución que de verdad tiene la foto.
 * - Nunca supera `maxPixeles` (memoria en equipos de gama baja).
 */
export function tamanoRecorte(
  esquinas: Esquinas,
  opciones: OpcionesRecorte = {},
): { ancho: number; alto: number } {
  const [a, b, c, d] = esquinas
  const anchoFoto = Math.max(distancia(a, b), distancia(d, c))
  const altoFoto = Math.max(distancia(a, d), distancia(b, c))
  const maxPixeles = opciones.maxPixeles ?? 9_000_000

  let ancho: number
  let alto: number
  if (opciones.medida) {
    const m: MedidaMm = opciones.medida
    const dpi = opciones.dpi ?? 300
    ancho = (m.ancho / MM_POR_PULGADA) * dpi
    alto = (m.alto / MM_POR_PULGADA) * dpi
    // No ampliar más allá del detalle real de la foto.
    const factorFoto = Math.max(anchoFoto / ancho, altoFoto / alto)
    if (factorFoto < 1) {
      ancho *= factorFoto
      alto *= factorFoto
    }
  } else {
    ancho = anchoFoto
    alto = altoFoto
  }

  if (ancho * alto > maxPixeles) {
    const f = Math.sqrt(maxPixeles / (ancho * alto))
    ancho *= f
    alto *= f
  }
  return { ancho: Math.max(1, Math.round(ancho)), alto: Math.max(1, Math.round(alto)) }
}

/**
 * Homografía que lleva el rectángulo destino (0,0)-(ancho,alto) a las esquinas
 * de la foto. Se usa para el mapeo inverso: por cada píxel destino, de dónde
 * leer en la foto.
 */
export function homografiaDesdeRectangulo(
  ancho: number,
  alto: number,
  esquinas: Esquinas,
): Matriz3 {
  const origen: Punto[] = [
    { x: 0, y: 0 },
    { x: ancho, y: 0 },
    { x: ancho, y: alto },
    { x: 0, y: alto },
  ]
  return homografia(origen, esquinas)
}

/** Homografía que lleva 4 puntos `de` a 4 puntos `a` (resuelve un sistema 8×8). */
export function homografia(de: readonly Punto[], a: readonly Punto[]): Matriz3 {
  const A: number[][] = []
  for (let i = 0; i < 4; i++) {
    const { x, y } = de[i]!
    const { x: u, y: v } = a[i]!
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  // Eliminación gaussiana con pivoteo parcial.
  for (let col = 0; col < 8; col++) {
    let piv = col
    for (let f = col + 1; f < 8; f++) {
      if (Math.abs(A[f]![col]!) > Math.abs(A[piv]![col]!)) piv = f
    }
    if (Math.abs(A[piv]![col]!) < 1e-12) throw new Error('Esquinas degeneradas')
    ;[A[col], A[piv]] = [A[piv]!, A[col]!]
    const fila = A[col]!
    for (let f = 0; f < 8; f++) {
      if (f === col) continue
      const otra = A[f]!
      const k = otra[col]! / fila[col]!
      if (k === 0) continue
      for (let j = col; j < 9; j++) otra[j] = otra[j]! - k * fila[j]!
    }
  }
  const h = A.map((fila, i) => fila[8]! / fila[i]!)
  return [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1]
}

/** Aplica una homografía a un punto. */
export function aplicarHomografia(m: Matriz3, p: Punto): Punto {
  const w = m[6] * p.x + m[7] * p.y + m[8]
  return {
    x: (m[0] * p.x + m[1] * p.y + m[2]) / w,
    y: (m[3] * p.x + m[4] * p.y + m[5]) / w,
  }
}
