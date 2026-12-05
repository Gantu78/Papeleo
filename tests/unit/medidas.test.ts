import { describe, expect, it } from 'vitest'
import {
  esMedidaDocumentoValida,
  esMedidaPositiva,
  escalarMedida,
  girarMedida,
  MEDIDA_MAXIMA_MM,
  MEDIDA_MINIMA_MM,
  orientacionDe,
  orientarMedida,
} from '../../src/core/medidas'

const ID1 = { ancho: 85.6, alto: 54 }

describe('medidas', () => {
  it('a 150 % cada lado mide 1,5 veces y el área 2,25 veces', () => {
    const m = escalarMedida(ID1, 1.5)
    expect(m.ancho).toBeCloseTo(128.4, 10)
    expect(m.alto).toBeCloseTo(81, 10)
    expect((m.ancho * m.alto) / (ID1.ancho * ID1.alto)).toBeCloseTo(2.25, 10)
  })

  it('gira intercambiando ancho y alto', () => {
    expect(girarMedida(ID1)).toEqual({ ancho: 54, alto: 85.6 })
  })

  it('detecta la orientación (un cuadrado es vertical)', () => {
    expect(orientacionDe(ID1)).toBe('horizontal')
    expect(orientacionDe({ ancho: 210, alto: 297 })).toBe('vertical')
    expect(orientacionDe({ ancho: 100, alto: 100 })).toBe('vertical')
  })

  it('orienta una hoja sin mutar la original', () => {
    const a4 = { ancho: 210, alto: 297 }
    expect(orientarMedida(a4, 'horizontal')).toEqual({ ancho: 297, alto: 210 })
    const igual = orientarMedida(a4, 'vertical')
    expect(igual).toEqual(a4)
    expect(igual).not.toBe(a4)
  })

  it('valida medidas positivas y finitas', () => {
    expect(esMedidaPositiva(ID1)).toBe(true)
    expect(esMedidaPositiva({ ancho: 0, alto: 10 })).toBe(false)
    expect(esMedidaPositiva({ ancho: 10, alto: -1 })).toBe(false)
    expect(esMedidaPositiva({ ancho: Number.NaN, alto: 10 })).toBe(false)
    expect(esMedidaPositiva({ ancho: Number.POSITIVE_INFINITY, alto: 10 })).toBe(false)
  })

  it('acota la medida de un documento personalizado', () => {
    expect(esMedidaDocumentoValida(ID1)).toBe(true)
    expect(esMedidaDocumentoValida({ ancho: MEDIDA_MINIMA_MM, alto: MEDIDA_MAXIMA_MM })).toBe(true)
    expect(esMedidaDocumentoValida({ ancho: MEDIDA_MINIMA_MM - 0.1, alto: 50 })).toBe(false)
    expect(esMedidaDocumentoValida({ ancho: 50, alto: MEDIDA_MAXIMA_MM + 0.1 })).toBe(false)
    expect(esMedidaDocumentoValida({ ancho: Number.NaN, alto: 50 })).toBe(false)
  })
})
