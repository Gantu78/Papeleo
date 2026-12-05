import { describe, expect, it, vi } from 'vitest'
import { detectarConScanic, LADO_DETECCION } from '../../../src/adapters/scanic'
import type { Esquinas } from '../../../src/core/types'
import type { DependenciasMotor } from '../../../src/worker/motor'
import { Motor } from '../../../src/worker/motor'
import { distancia, fotoConDocumento, pixel, uniforme } from './ayudas'

const documento: Esquinas = [
  { x: 300, y: 160 },
  { x: 1040, y: 240 },
  { x: 960, y: 800 },
  { x: 220, y: 720 },
]

function motorCon(extra: Partial<DependenciasMotor> = {}): Motor {
  return new Motor({
    detectar: detectarConScanic,
    ladoDeteccion: LADO_DETECCION,
    lienzo: null,
    ...extra,
  })
}

describe('Motor con scanic (detector clásico, lienzo en software)', () => {
  it('encuentra las cuatro esquinas de un documento en la foto', async () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(fotoConDocumento(1280, 960, documento))
    const d = await m.detectar(id)
    expect(d.automatica).toBe(true)
    expect(d.confianza).toBeGreaterThan(0.5)
    d.esquinas.forEach((p, i) => expect(distancia(p, documento[i]!)).toBeLessThan(12))
  })

  it('detecta en un cuadro pequeño de la cámara y no guarda nada', async () => {
    const m = motorCon()
    const chico = documento.map((p) => ({ x: p.x / 4, y: p.y / 4 })) as typeof documento
    const d = await m.detectarPixeles(fotoConDocumento(320, 240, chico))
    expect(d.automatica).toBe(true)
    d.esquinas.forEach((p, i) => expect(distancia(p, chico[i]!)).toBeLessThan(6))
    expect(m.memoria().imagenes).toBe(0)
  })

  it('si no hay documento, propone un recuadro para ajustar a mano', async () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(uniforme(640, 480, [128, 128, 128]))
    const d = await m.detectar(id)
    expect(d.automatica).toBe(false)
    expect(d.esquinas[0]).toEqual({ x: 64, y: 48 })
  })

  it('si scanic falla, no rompe el flujo', async () => {
    const m = motorCon({ detectar: vi.fn().mockRejectedValue(new Error('sin wasm')) })
    const { id } = m.cargarPixeles(uniforme(100, 100, [0, 0, 0]))
    expect((await m.detectar(id)).automatica).toBe(false)
  })

  it('descarta esquinas que no forman un cuadrilátero válido', async () => {
    const cruzadas: Esquinas = [
      { x: 10, y: 10 },
      { x: 90, y: 90 },
      { x: 90, y: 10 },
      { x: 10, y: 90 },
    ]
    const m = motorCon({
      detectar: vi.fn().mockResolvedValue({ esquinas: cruzadas, confianza: 0.9, valida: true }),
    })
    const { id } = m.cargarPixeles(uniforme(100, 100, [0, 0, 0]))
    const d = await m.detectar(id)
    expect(d.automatica).toBe(false)
    expect(d.confianza).toBe(0.9)
  })
})

describe('Motor: carga, recorte, filtros y memoria', () => {
  it('reduce las fotos grandes al tamaño de trabajo', () => {
    const m = motorCon()
    const r = m.cargarPixeles(uniforme(4000, 3000, [1, 1, 1]), 2000)
    expect([r.ancho, r.alto]).toEqual([2000, 1500])
  })

  it('recorta a la proporción exacta del documento elegido', () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(fotoConDocumento(1280, 960, documento, 230, 20))
    const r = m.recortar(id, documento, { medida: { ancho: 85.6, alto: 54 } })
    expect(r.ancho / r.alto).toBeCloseTo(85.6 / 54, 2)
    const vista = m.vistaPrevia(r.id, undefined, 10_000)
    expect(pixel(vista, Math.round(r.ancho / 2), Math.round(r.alto / 2))[0]).toBeGreaterThan(200)
  })

  it('rechaza esquinas inválidas al recortar', () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(uniforme(100, 100, [0, 0, 0]))
    const e: Esquinas = [
      { x: 10, y: 10 },
      { x: 10, y: 10 },
      { x: 90, y: 90 },
      { x: 10, y: 90 },
    ]
    expect(() => m.recortar(id, e)).toThrow()
  })

  it('reduce la foto antes de enderezar cuando el recorte es mucho más pequeño', () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(fotoConDocumento(1280, 960, documento, 230, 20))
    const r = m.recortar(id, documento, { medida: { ancho: 85.6, alto: 54 }, maxPixeles: 20_000 })
    expect(r.ancho * r.alto).toBeLessThanOrEqual(20_200)
    const vista = m.vistaPrevia(r.id, undefined, 10_000)
    expect(pixel(vista, 5, 5)[0]).toBeGreaterThan(200)
  })

  it('las vistas previas son pequeñas y no tocan la imagen guardada', () => {
    const m = motorCon()
    const { id } = m.cargarPixeles(uniforme(2000, 1000, [200, 100, 50]))
    const v = m.vistaPrevia(id, { filtro: 'gris', brillo: 0, contraste: 0 }, 500)
    expect([v.ancho, v.alto]).toEqual([500, 250])
    v.datos.fill(0)
    const otra = m.vistaPrevia(id, undefined, 500)
    expect(pixel(otra, 10, 10)).toEqual([200, 100, 50, 255])
  })

  it('libera la memoria de cada imagen y de todas', () => {
    const m = motorCon()
    const a = m.cargarPixeles(uniforme(100, 100, [0, 0, 0]))
    m.cargarPixeles(uniforme(100, 100, [0, 0, 0]))
    expect(m.memoria()).toEqual({ imagenes: 2, bytes: 2 * 100 * 100 * 4 })
    m.liberar(a.id)
    expect(m.memoria().imagenes).toBe(1)
    expect(() => m.vistaPrevia(a.id)).toThrow()
    m.liberarTodo()
    expect(m.memoria()).toEqual({ imagenes: 0, bytes: 0 })
  })

  it('sin OffscreenCanvas avisa que hay que exportar desde el hilo principal', async () => {
    const m = motorCon()
    expect(m.capacidades()).toEqual({ lienzoEnWorker: false })
    const { id } = m.cargarPixeles(uniforme(10, 10, [0, 0, 0]))
    await expect(m.exportar(id, { filtro: 'original', brillo: 0, contraste: 0 })).rejects.toThrow()
    const p = m.procesar(id, { filtro: 'original', brillo: 0, contraste: 0 })
    expect([p.ancho, p.alto]).toEqual([10, 10])
  })

  it('exporta PNG en blanco y negro y JPEG en los demás filtros', async () => {
    const codificar = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3]))
    const m = motorCon({ lienzo: { decodificar: vi.fn(), codificar } })
    const { id } = m.cargarPixeles(uniforme(10, 10, [0, 0, 0]))
    const byn = await m.exportar(id, { filtro: 'byn', brillo: 0, contraste: 0 })
    expect(byn.tipo).toBe('image/png')
    const doc = await m.exportar(id, { filtro: 'documento', brillo: 0, contraste: 0 }, 0.8)
    expect(doc).toMatchObject({ tipo: 'image/jpeg', ancho: 10, alto: 10 })
    expect(codificar).toHaveBeenLastCalledWith(expect.anything(), 'image/jpeg', 0.8)
  })
})
