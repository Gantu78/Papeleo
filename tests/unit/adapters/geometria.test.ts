import { describe, expect, it } from 'vitest'
import { cabeEnHoja, puntoAPdf, rectanguloAPdf } from '../../../src/adapters/pdf'

describe('geometría hoja → PDF', () => {
  it('invierte el eje Y: la esquina superior izquierda en mm es (0, alto) en puntos', () => {
    expect(puntoAPdf(0, 0, 297)).toEqual({ x: 0, y: expect.closeTo(841.89, 2) })
    expect(puntoAPdf(0, 297, 297).y).toBeCloseTo(0, 10)
  })

  it('el rectángulo queda anclado abajo a la izquierda', () => {
    const r = rectanguloAPdf({ x: 25.4, y: 0, ancho: 25.4, alto: 25.4 }, 50.8)
    expect(r.x).toBeCloseTo(72, 10)
    expect(r.y).toBeCloseTo(72, 10)
    expect(r.ancho).toBeCloseTo(72, 10)
    expect(r.alto).toBeCloseTo(72, 10)
  })

  it('cabeEnHoja', () => {
    const hoja = { ancho: 210, alto: 297 }
    expect(cabeEnHoja({ x: 0, y: 0, ancho: 210, alto: 297 }, hoja)).toBe(true)
    expect(cabeEnHoja({ x: 0.1, y: 0, ancho: 210, alto: 297 }, hoja)).toBe(false)
    expect(cabeEnHoja({ x: -1, y: 0, ancho: 10, alto: 10 }, hoja)).toBe(false)
    expect(cabeEnHoja({ x: 0, y: 0, ancho: 0, alto: 10 }, hoja)).toBe(false)
  })
})
