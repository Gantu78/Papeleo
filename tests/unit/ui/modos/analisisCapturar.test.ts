import { describe, expect, it } from 'vitest'
import type { Esquinas } from '../../../../src/core/types'
import {
  esImagen,
  esquinasParecidas,
  luminanciaMedia,
  puntosPoligono,
} from '../../../../src/ui/modos/capturar/analisis'
import { tamanoCuadro } from '../../../../src/adapters/camara'

const cuadrado = (d = 0): Esquinas => [
  { x: 10 + d, y: 10 },
  { x: 100, y: 10 },
  { x: 100, y: 100 },
  { x: 10, y: 100 },
]

describe('tamanoCuadro', () => {
  it('reduce el lado mayor y conserva la proporción', () => {
    expect(tamanoCuadro(1920, 1080)).toEqual({ ancho: 320, alto: 180 })
    expect(tamanoCuadro(1080, 1920, 160)).toEqual({ ancho: 90, alto: 160 })
  })

  it('no agranda videos pequeños ni falla sin video', () => {
    expect(tamanoCuadro(200, 100)).toEqual({ ancho: 200, alto: 100 })
    expect(tamanoCuadro(0, 0)).toEqual({ ancho: 0, alto: 0 })
  })
})

describe('luminanciaMedia', () => {
  it('blanco ≈ 255, negro = 0 y vacío = 0', () => {
    expect(luminanciaMedia(new Uint8ClampedArray(64).fill(255))).toBeCloseTo(255, 0)
    expect(luminanciaMedia(new Uint8ClampedArray(64))).toBe(0)
    expect(luminanciaMedia(new Uint8ClampedArray(0))).toBe(0)
  })

  it('pondera el verde más que el azul', () => {
    const verde = new Uint8ClampedArray([0, 255, 0, 255])
    const azul = new Uint8ClampedArray([0, 0, 255, 255])
    expect(luminanciaMedia(verde, 1)).toBeGreaterThan(luminanciaMedia(azul, 1))
  })
})

describe('esquinasParecidas', () => {
  it('tolera movimientos pequeños y rechaza saltos', () => {
    expect(esquinasParecidas(cuadrado(), cuadrado(5), 320)).toBe(true)
    expect(esquinasParecidas(cuadrado(), cuadrado(40), 320)).toBe(false)
  })
})

describe('utilidades', () => {
  it('puntosPoligono', () => {
    expect(puntosPoligono(cuadrado())).toBe('10,10 100,10 100,100 10,100')
  })

  it('esImagen acepta imágenes y HEIC sin tipo', () => {
    expect(esImagen({ type: 'image/jpeg' })).toBe(true)
    expect(esImagen({ type: '', name: 'IMG_0001.HEIC' })).toBe(true)
    expect(esImagen({ type: 'application/pdf', name: 'a.pdf' })).toBe(false)
    expect(esImagen({ type: '', name: 'notas.txt' })).toBe(false)
  })
})
