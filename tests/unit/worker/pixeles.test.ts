import { describe, expect, it } from 'vitest'
import type { Esquinas } from '../../../src/core/types'
import { enderezar, factorReduccion, reducir } from '../../../src/worker/pixeles'
import { fotoConDocumento, pixel, uniforme } from './ayudas'

describe('reducir', () => {
  it('no copia si la imagen ya cabe', () => {
    const p = uniforme(100, 50, [1, 2, 3])
    expect(reducir(p, 100)).toBe(p)
    expect(factorReduccion(100, 50, 200)).toBe(1)
  })

  it('reduce manteniendo la proporción y promediando áreas', () => {
    // Rayas verticales de 1 px blanco/negro: al reducir a la mitad deben dar gris.
    const p = uniforme(200, 100, [0, 0, 0])
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 200; x += 2) p.datos.fill(255, (y * 200 + x) * 4, (y * 200 + x) * 4 + 3)
    }
    const r = reducir(p, 100)
    expect([r.ancho, r.alto]).toEqual([100, 50])
    const [v] = pixel(r, 37, 21)
    expect(v).toBeGreaterThan(120)
    expect(v).toBeLessThan(135)
  })
})

describe('enderezar', () => {
  it('con las esquinas de toda la imagen, devuelve la misma imagen', () => {
    const p = uniforme(40, 30, [0, 0, 0])
    for (let i = 0; i < p.datos.length; i += 4) p.datos[i] = (i / 4) % 251
    const e: Esquinas = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 30 },
      { x: 0, y: 30 },
    ]
    const r = enderezar(p, e, 40, 30)
    expect(Array.from(r.datos)).toEqual(Array.from(p.datos))
  })

  it('extrae un documento inclinado y en perspectiva como un rectángulo limpio', () => {
    const q: Esquinas = [
      { x: 60, y: 40 },
      { x: 330, y: 70 },
      { x: 310, y: 260 },
      { x: 40, y: 220 },
    ]
    const foto = fotoConDocumento(400, 300, q, 230, 20)
    const r = enderezar(foto, q, 200, 126)
    // Dejando un margen de 2 px en los bordes (interpolación), todo es papel.
    let fondo = 0
    for (let y = 2; y < r.alto - 2; y++) {
      for (let x = 2; x < r.ancho - 2; x++) if (pixel(r, x, y)[0] < 200) fondo++
    }
    expect(fondo).toBe(0)
    expect(pixel(r, 100, 63)[3]).toBe(255)
  })

  it('respeta la orientación: lo que está arriba a la izquierda sigue ahí', () => {
    const q: Esquinas = [
      { x: 10, y: 10 },
      { x: 90, y: 10 },
      { x: 90, y: 60 },
      { x: 10, y: 60 },
    ]
    const foto = uniforme(100, 70, [255, 255, 255])
    // Marca roja arriba a la izquierda del documento.
    for (let y = 10; y < 20; y++) {
      for (let x = 10; x < 20; x++) foto.datos.set([255, 0, 0, 255], (y * 100 + x) * 4)
    }
    const r = enderezar(foto, q, 80, 50)
    expect(pixel(r, 4, 4).slice(0, 3)).toEqual([255, 0, 0])
    expect(pixel(r, 75, 45).slice(0, 3)).toEqual([255, 255, 255])
  })
})
