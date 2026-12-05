import { describe, expect, it } from 'vitest'
import type { Esquinas } from '../../../src/core/types'
import {
  aplicarHomografia,
  esConvexo,
  esquinasPorDefecto,
  homografia,
  homografiaDesdeRectangulo,
  limitarEsquinas,
  ordenarEsquinas,
  tamanoRecorte,
} from '../../../src/worker/geometria'

const cuadro: Esquinas = [
  { x: 100, y: 50 },
  { x: 500, y: 80 },
  { x: 480, y: 400 },
  { x: 90, y: 380 },
]

describe('ordenarEsquinas', () => {
  it('ordena en sentido horario desde arriba a la izquierda, sin importar el orden de entrada', () => {
    const revuelto = [cuadro[2], cuadro[0], cuadro[3], cuadro[1]]
    expect(ordenarEsquinas(revuelto)).toEqual(cuadro)
    expect(ordenarEsquinas([...cuadro].reverse())).toEqual(cuadro)
  })

  it('exige cuatro puntos', () => {
    expect(() => ordenarEsquinas(cuadro.slice(0, 3))).toThrow()
  })
})

describe('esConvexo', () => {
  it('acepta un cuadrilátero normal', () => {
    expect(esConvexo(cuadro)).toBe(true)
  })

  it('rechaza esquinas cruzadas o repetidas', () => {
    expect(esConvexo([cuadro[0], cuadro[2], cuadro[1], cuadro[3]])).toBe(false)
    expect(esConvexo([cuadro[0], cuadro[0], cuadro[2], cuadro[3]])).toBe(false)
  })
})

describe('esquinasPorDefecto y limitarEsquinas', () => {
  it('propone un recuadro con margen del 10 %', () => {
    expect(esquinasPorDefecto(1000, 500)).toEqual([
      { x: 100, y: 50 },
      { x: 900, y: 50 },
      { x: 900, y: 450 },
      { x: 100, y: 450 },
    ])
  })

  it('lleva las esquinas dentro de la imagen', () => {
    const fuera: Esquinas = [
      { x: -5, y: -5 },
      { x: 120, y: 0 },
      { x: 120, y: 90 },
      { x: 0, y: 90 },
    ]
    expect(limitarEsquinas(fuera, 100, 80)).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
      { x: 0, y: 80 },
    ])
  })
})

describe('homografia', () => {
  it('lleva cada esquina del rectángulo destino a su esquina en la foto', () => {
    const m = homografiaDesdeRectangulo(856, 540, cuadro)
    const rect = [
      { x: 0, y: 0 },
      { x: 856, y: 0 },
      { x: 856, y: 540 },
      { x: 0, y: 540 },
    ]
    rect.forEach((p, i) => {
      const q = aplicarHomografia(m, p)
      expect(q.x).toBeCloseTo(cuadro[i]!.x, 6)
      expect(q.y).toBeCloseTo(cuadro[i]!.y, 6)
    })
  })

  it('con un rectángulo da una transformación afín sencilla', () => {
    const m = homografia(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      [
        { x: 10, y: 20 },
        { x: 30, y: 20 },
        { x: 30, y: 60 },
        { x: 10, y: 60 },
      ],
    )
    const q = aplicarHomografia(m, { x: 0.5, y: 0.5 })
    expect(q.x).toBeCloseTo(20, 9)
    expect(q.y).toBeCloseTo(40, 9)
  })
})

describe('tamanoRecorte', () => {
  // Foto grande de una cédula: la foto tiene detalle de sobra.
  const grande: Esquinas = [
    { x: 0, y: 0 },
    { x: 2000, y: 0 },
    { x: 2000, y: 1260 },
    { x: 0, y: 1260 },
  ]

  it('sin medida usa el largo de los lados en la foto', () => {
    expect(tamanoRecorte(cuadro)).toEqual({ ancho: 401, alto: 330 })
  })

  it('con medida de la cédula (ID-1) a 300 DPI da unos 1011 × 638 px', () => {
    const t = tamanoRecorte(grande, { medida: { ancho: 85.6, alto: 54 } })
    expect(t).toEqual({ ancho: 1011, alto: 638 })
  })

  it('respeta la proporción física del documento aunque la foto esté deformada', () => {
    const t = tamanoRecorte(cuadro, { medida: { ancho: 85.6, alto: 54 } })
    expect(t.ancho / t.alto).toBeCloseTo(85.6 / 54, 2)
  })

  it('no amplía por encima del detalle real de la foto', () => {
    const medida = { ancho: 85.6, alto: 54 }
    const t600 = tamanoRecorte(cuadro, { medida, dpi: 600 })
    // El lado mejor resuelto de la foto (330 px de alto) manda; pedir más DPI no cambia nada.
    expect(t600.alto).toBe(330)
    expect(t600).toEqual(tamanoRecorte(cuadro, { medida, dpi: 300 }))
  })

  it('no supera el tope de píxeles (memoria en gama baja)', () => {
    const t = tamanoRecorte(grande, { medida: { ancho: 210, alto: 297 }, maxPixeles: 1_000_000 })
    expect(t.ancho * t.alto).toBeLessThanOrEqual(1_000_000 * 1.01)
    expect(t.ancho / t.alto).toBeCloseTo(210 / 297, 2)
  })
})
