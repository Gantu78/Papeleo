import { afterEach, describe, expect, it, vi } from 'vitest'
import { desdeScanic, detectarConScanic, LADO_DETECCION } from '../../../src/adapters/scanic'
import { LienzoSoftware } from '../../../src/adapters/scanic/lienzoSoftware'
import { balanceBlancos } from '../../../src/worker/filtros'
import { reducir } from '../../../src/worker/pixeles'
import type { Esquinas } from '../../../src/core/types'
import { distancia, fotoConDocumento, uniforme } from './ayudas'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('adaptador de scanic', () => {
  it('convierte las esquinas al orden de Papeleo', () => {
    expect(
      desdeScanic({
        topLeft: { x: 1, y: 2 },
        topRight: { x: 3, y: 4 },
        bottomRight: { x: 5, y: 6 },
        bottomLeft: { x: 7, y: 8 },
      }),
    ).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
      { x: 5, y: 6 },
      { x: 7, y: 8 },
    ])
  })

  it('exige la imagen ya reducida al lado de detección', async () => {
    await expect(
      detectarConScanic({ width: LADO_DETECCION + 1, height: 10, data: new Uint8ClampedArray(0) }),
    ).rejects.toThrow()
  })

  it('detecta sin hacer ninguna petición de red (regla de cero red)', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('red prohibida')))
    vi.stubGlobal('fetch', fetch)
    const q: Esquinas = [
      { x: 150, y: 80 },
      { x: 520, y: 120 },
      { x: 480, y: 400 },
      { x: 110, y: 360 },
    ]
    const foto = reducir(fotoConDocumento(640, 480, q), LADO_DETECCION)
    const r = await detectarConScanic({ width: foto.ancho, height: foto.alto, data: foto.datos })
    expect(fetch).not.toHaveBeenCalled()
    expect(r.valida).toBe(true)
    r.esquinas!.forEach((p, i) => expect(distancia(p, q[i]!)).toBeLessThan(8))
  })
})

describe('LienzoSoftware', () => {
  it('copia píxeles con putImageData, drawImage y getImageData a tamaño completo', () => {
    const img = uniforme(3, 2, [9, 8, 7])
    const a = new LienzoSoftware(3, 2)
    a.getContext('2d')!.putImageData({ width: 3, height: 2, data: img.datos }, 0, 0)
    const b = new LienzoSoftware(3, 2)
    const ctx = b.getContext('2d')!
    ctx.drawImage(a, 0, 0, 3, 2, 0, 0, 3, 2)
    expect(Array.from(ctx.getImageData(0, 0, 3, 2).data)).toEqual(Array.from(img.datos))
  })

  it('falla con claridad si se le pide escalar', () => {
    const a = new LienzoSoftware(4, 4)
    const b = new LienzoSoftware(2, 2)
    expect(() => b.getContext('2d')!.drawImage(a, 0, 0, 4, 4, 0, 0, 2, 2)).toThrow()
    expect(b.getContext('webgl')).toBeNull()
  })
})

describe('balanceBlancos', () => {
  it('compensa el papel amarillento y deja igual el papel blanco', () => {
    const [r, , b] = balanceBlancos(uniforme(50, 50, [240, 233, 204]))
    expect(b).toBeGreaterThan(1.1)
    expect(r).toBeLessThan(1)
    const neutro = balanceBlancos(uniforme(50, 50, [230, 230, 230]))
    neutro.forEach((f) => expect(f).toBeCloseTo(1, 1))
  })
})
