import { describe, expect, it } from 'vitest'
import { PDFDocument } from '@cantoo/pdf-lib'
import papeles from '../../../src/core/data/papeles.json'
import { es } from '../../../src/i18n/es'
import { puntosAMm } from '../../../src/core/unidades'
import type { Papel } from '../../../src/core/types'
import {
  disenarHojaPrueba,
  generarHojaPrueba,
  ID1,
  MARGEN_ESQUINAS_MM,
} from '../../../src/adapters/pdf'
import { contenidoPagina, infoDict, rectangulos } from './pdfAyuda'

const catalogo = papeles as Papel[]
const a4 = catalogo.find((p) => p.id === 'a4')!
const textos = es.hojaPrueba

describe('disenarHojaPrueba', () => {
  it.each(catalogo.map((p) => [p.nombre, p] as const))(
    'en %s todo cabe dentro de las esquinas',
    (_, papel) => {
      const d = disenarHojaPrueba(papel, textos)
      const { ancho, alto } = papel.medida
      const m = MARGEN_ESQUINAS_MM
      const r = d.rectanguloId1
      // En A6 (105 mm) el carné deja solo 9,7 mm a cada lado: basta con que
      // quede lejos de la zona que las impresoras no imprimen (~5 mm).
      expect(r.x).toBeGreaterThanOrEqual(5)
      expect(r.x + r.ancho).toBeLessThanOrEqual(ancho - 5)
      expect(r.y + r.alto).toBeLessThanOrEqual(alto - m)
      for (const { segmento: s } of d.lineas) {
        for (const [x, y] of [
          [s.x1, s.y1],
          [s.x2, s.y2],
        ] as const) {
          expect(x).toBeGreaterThanOrEqual(m - 1e-9)
          expect(x).toBeLessThanOrEqual(ancho - m + 1e-9)
          expect(y).toBeGreaterThanOrEqual(m - 1e-9)
          expect(y).toBeLessThanOrEqual(alto - m + 1e-9)
        }
      }
      for (const t of d.textos) {
        expect(t.y).toBeGreaterThan(m)
        expect(t.y).toBeLessThan(alto - m)
      }
    },
  )

  it.each(catalogo.map((p) => [p.nombre, p] as const))(
    'en %s el rectángulo mide 85,6 × 54 mm y está centrado',
    (_, papel) => {
      const r = disenarHojaPrueba(papel, textos).rectanguloId1
      expect(r.ancho).toBe(85.6)
      expect(r.alto).toBe(54)
      expect(r.x + r.ancho / 2).toBeCloseTo(papel.medida.ancho / 2, 10)
    },
  )

  it('en A4 hay una regla horizontal de 17 cm y una vertical de 10 cm', () => {
    const { reglas } = disenarHojaPrueba(a4, textos)
    expect(reglas).toEqual([
      expect.objectContaining({ orientacion: 'horizontal', largoMm: 170 }),
      expect.objectContaining({ orientacion: 'vertical', largoMm: 100 }),
    ])
  })

  it('las marcas de la regla caen en cada milímetro exacto', () => {
    const d = disenarHojaPrueba(a4, textos)
    const h = d.reglas[0]!
    const marcas = d.lineas
      .map((l) => l.segmento)
      .filter((s) => s.x1 === s.x2 && s.y1 === h.y)
      .map((s) => ({ x: s.x1 - h.x, largo: s.y2 - s.y1 }))
    expect(marcas).toHaveLength(h.largoMm + 1)
    marcas.forEach((m, i) => {
      expect(m.x).toBeCloseTo(i, 10)
      expect(m.largo).toBe(i % 10 === 0 ? 5 : i % 5 === 0 ? 3.5 : 2)
    })
  })

  it('pone una marca en cada esquina a 10 mm de los bordes', () => {
    const d = disenarHojaPrueba(a4, textos)
    const vertices = new Set(d.lineas.map((l) => `${l.segmento.x1},${l.segmento.y1}`))
    for (const v of ['10,10', '200,10', '10,287', '200,287']) expect(vertices).toContain(v)
  })

  it('el pie indica el papel con coma decimal', () => {
    const carta = catalogo.find((p) => p.id === 'carta')!
    const pie = disenarHojaPrueba(carta, textos).textos.at(-1)!
    expect(pie.texto).toBe('Papel: Carta (215,9 × 279,4 mm)')
  })
})

describe('generarHojaPrueba', () => {
  it.each(catalogo.map((p) => [p.nombre, p] as const))('genera la hoja en %s', async (_, papel) => {
    const bytes = await generarHojaPrueba({ papel, textos })
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect(puntosAMm(width)).toBeCloseTo(papel.medida.ancho, 2)
    expect(puntosAMm(height)).toBeCloseTo(papel.medida.alto, 2)
  })

  it('el rectángulo ID-1 del PDF mide 85,6 × 54 mm (±0,01 mm) en su sitio', async () => {
    const d = disenarHojaPrueba(a4, textos)
    const [r, ...resto] = rectangulos(
      await contenidoPagina(await generarHojaPrueba({ papel: a4, textos })),
    )
    expect(resto).toHaveLength(0)
    const [x, y, w, h] = r!.map(puntosAMm)
    expect(Math.abs(w! - ID1.ancho)).toBeLessThan(0.01)
    expect(Math.abs(h! - ID1.alto)).toBeLessThan(0.01)
    expect(Math.abs(x! - d.rectanguloId1.x)).toBeLessThan(0.01)
    expect(Math.abs(y! - (297 - d.rectanguloId1.y - ID1.alto))).toBeLessThan(0.01)
  })

  it('usa Helvetica estándar (sin incrustar fuentes) y no deja metadatos', async () => {
    const bytes = await generarHojaPrueba({ papel: a4, textos })
    const texto = new TextDecoder('latin1').decode(bytes)
    expect(texto).toContain('/BaseFont /Helvetica')
    expect(texto).not.toContain('/FontFile')
    expect(texto).not.toMatch(/\/Producer|\/CreationDate/)
    expect((await infoDict(bytes))?.keys() ?? []).toHaveLength(0)
  })
})
