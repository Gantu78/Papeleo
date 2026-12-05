import { describe, expect, it } from 'vitest'
import type { Pixeles } from '../../../src/worker/contrato'
import { aplicarFiltro, tablaBrilloContraste, umbralOtsu } from '../../../src/worker/filtros'
import { pixel, uniforme } from './ayudas'

/**
 * Hoja sintética con sombra: el papel va de 250 (izquierda) a 120 (derecha,
 * en sombra, con tono amarillento) y tiene trazos de tinta oscura.
 */
function hojaConSombra(ancho = 300, alto = 200): Pixeles {
  const datos = new Uint8ClampedArray(ancho * alto * 4)
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const papel = 250 - (130 * x) / (ancho - 1)
      const tinta = y % 40 >= 18 && y % 40 < 22 && x % 50 > 5
      const k = tinta ? 0.25 : 1
      const i = (y * ancho + x) * 4
      datos[i] = papel * k
      datos[i + 1] = papel * k * 0.97
      datos[i + 2] = papel * k * 0.85
      datos[i + 3] = 255
    }
  }
  return { ancho, alto, datos }
}

const esTinta = (y: number, x: number) => y % 40 >= 18 && y % 40 < 22 && x % 50 > 5

describe('tablaBrilloContraste', () => {
  it('con 0 y 0 no cambia nada', () => {
    const t = tablaBrilloContraste(0, 0)
    for (let v = 0; v < 256; v++) expect(Math.abs(t[v]! - v)).toBeLessThanOrEqual(1)
  })

  it('el brillo aclara y oscurece', () => {
    expect(tablaBrilloContraste(50, 0)[100]).toBeGreaterThan(150)
    expect(tablaBrilloContraste(-50, 0)[100]).toBeLessThan(50)
  })

  it('el contraste separa los tonos alrededor del gris medio', () => {
    const t = tablaBrilloContraste(0, 100)
    expect(t[100]).toBeLessThan(100)
    expect(t[160]).toBeGreaterThan(160)
    const s = tablaBrilloContraste(0, -100)
    expect(s[0]).toBeGreaterThan(70)
    expect(s[255]).toBeLessThan(190)
  })

  it('ignora valores fuera de rango o inválidos', () => {
    expect(tablaBrilloContraste(1000, 0)).toEqual(tablaBrilloContraste(100, 0))
    expect(tablaBrilloContraste(Number.NaN, 0)).toEqual(tablaBrilloContraste(0, 0))
  })
})

describe('aplicarFiltro', () => {
  it('no modifica la imagen de origen', () => {
    const p = hojaConSombra()
    const copia = new Uint8ClampedArray(p.datos)
    for (const filtro of ['original', 'documento', 'gris', 'byn'] as const) {
      aplicarFiltro(p, { filtro, brillo: 10, contraste: 10 })
    }
    expect(p.datos).toEqual(copia)
  })

  it('Original sin ajustes deja los colores igual', () => {
    const p = uniforme(4, 4, [10, 128, 240])
    const r = aplicarFiltro(p, { filtro: 'original', brillo: 0, contraste: 0 })
    expect(pixel(r, 2, 2)).toEqual([10, 128, 240, 255])
  })

  it('Gris deja los tres canales iguales', () => {
    const r = aplicarFiltro(hojaConSombra(), { filtro: 'gris', brillo: 0, contraste: 0 })
    for (const [x, y] of [
      [3, 3],
      [150, 100],
      [290, 19],
    ] as const) {
      const [rr, g, b] = pixel(r, x, y)
      expect(rr).toBe(g)
      expect(g).toBe(b)
    }
  })

  it('Documento blanquea el papel aunque esté en sombra y conserva la tinta oscura', () => {
    const r = aplicarFiltro(hojaConSombra(), { filtro: 'documento', brillo: 0, contraste: 0 })
    // Papel claro y en sombra: los dos casi blancos.
    expect(Math.min(...pixel(r, 20, 5).slice(0, 3))).toBeGreaterThan(235)
    expect(Math.min(...pixel(r, 280, 5).slice(0, 3))).toBeGreaterThan(235)
    // Tinta: oscura en ambos lados.
    expect(pixel(r, 20, 20)[0]).toBeLessThan(80)
    expect(pixel(r, 280, 20)[0]).toBeLessThan(80)
  })

  it('Blanco y negro solo usa 0 y 255, sin manchas negras en la sombra', () => {
    const p = hojaConSombra()
    const r = aplicarFiltro(p, { filtro: 'byn', brillo: 0, contraste: 0 })
    let errores = 0
    for (let y = 0; y < r.alto; y++) {
      for (let x = 0; x < r.ancho; x++) {
        const [v, g, b] = pixel(r, x, y)
        expect(v === 0 || v === 255).toBe(true)
        expect(g).toBe(v)
        expect(b).toBe(v)
        // Comparar con lo esperado, ignorando el borde de cada trazo.
        const esperado = esTinta(y, x) ? 0 : 255
        if (v !== esperado && !esTinta(y - 1, x) === !esTinta(y + 1, x)) errores++
      }
    }
    expect(errores / (r.ancho * r.alto)).toBeLessThan(0.01)
  })

  it('Blanco y negro sobre una hoja en blanco no inventa manchas', () => {
    const r = aplicarFiltro(uniforme(64, 64, [230, 228, 220]), {
      filtro: 'byn',
      brillo: 0,
      contraste: 0,
    })
    expect(r.datos.every((v) => v === 255)).toBe(true)
  })
})

describe('umbralOtsu', () => {
  it('separa dos grupos de tonos', () => {
    const h = new Uint32Array(256)
    h[30] = 100
    h[220] = 400
    const u = umbralOtsu(h)
    expect(u).toBeGreaterThanOrEqual(30)
    expect(u).toBeLessThan(220)
  })
})
