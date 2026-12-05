import { describe, expect, it } from 'vitest'
import {
  factorAPorcentaje,
  mmAPixeles,
  mmAPuntos,
  pixelesAMm,
  porcentajeAFactor,
  puntosAMm,
} from '../../src/core/unidades'

describe('unidades', () => {
  it('convierte una pulgada a 72 puntos', () => {
    expect(mmAPuntos(25.4)).toBeCloseTo(72, 10)
  })

  it('A4 mide 595,28 × 841,89 puntos', () => {
    expect(mmAPuntos(210)).toBeCloseTo(595.28, 2)
    expect(mmAPuntos(297)).toBeCloseTo(841.89, 2)
  })

  it('ida y vuelta mm → puntos → mm sin pérdida', () => {
    expect(puntosAMm(mmAPuntos(85.6))).toBeCloseTo(85.6, 10)
  })

  it('un carné ID-1 a 300 DPI mide unos 1011 px de ancho', () => {
    expect(Math.round(mmAPixeles(85.6, 300))).toBe(1011)
  })
})

describe('unidades: píxeles y porcentajes', () => {
  it('ida y vuelta mm → px → mm', () => {
    expect(pixelesAMm(mmAPixeles(54, 300), 300)).toBeCloseTo(54, 10)
  })

  it('300 px a 300 DPI son 25,4 mm', () => {
    expect(pixelesAMm(300, 300)).toBeCloseTo(25.4, 10)
  })

  it('convierte porcentajes y factores', () => {
    expect(porcentajeAFactor(150)).toBe(1.5)
    expect(factorAPorcentaje(1.5)).toBe(150)
    expect(factorAPorcentaje(porcentajeAFactor(137))).toBeCloseTo(137, 10)
  })
})
