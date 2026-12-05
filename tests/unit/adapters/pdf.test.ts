import { describe, expect, it } from 'vitest'
import { PDFDocument } from '@cantoo/pdf-lib'
import papeles from '../../../src/core/data/papeles.json'
import { mmAPuntos, puntosAMm } from '../../../src/core/unidades'
import { ErrorPdf, generarPdf, type PaginaPdf } from '../../../src/adapters/pdf'
import { contarImagenes, contenidoPagina, fixture, infoDict, matricesDeImagen } from './pdfAyuda'

const A4 = { ancho: 210, alto: 297 }
const jpeg = fixture('rojo-con-exif.jpg')
const png = fixture('azul.png')
const TOLERANCIA_MM = 0.01

/** Dos caras ID-1 a 100 %, apiladas y centradas en A4. */
function caraSobreCara(escala = 1): PaginaPdf {
  const ancho = 85.6 * escala
  const alto = 54 * escala
  const x = (A4.ancho - ancho) / 2
  return {
    papel: A4,
    imagenes: [
      { rect: { x, y: 30, ancho, alto }, datos: jpeg, tipo: 'image/jpeg' },
      { rect: { x, y: 30 + alto + 10, ancho, alto }, datos: png, tipo: 'image/png' },
    ],
  }
}

describe('generarPdf', () => {
  it('crea páginas del tamaño exacto de cada papel del catálogo', async () => {
    const bytes = await generarPdf(papeles.map((p) => ({ papel: p.medida, imagenes: [] })))
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(papeles.length)
    papeles.forEach((p, i) => {
      const { width, height } = doc.getPage(i).getSize()
      expect(puntosAMm(width)).toBeCloseTo(p.medida.ancho, 2)
      expect(puntosAMm(height)).toBeCloseTo(p.medida.alto, 2)
    })
  })

  it.each([1, 1.5, 2])('coloca cada cara en su rectángulo exacto al %s×', async (escala) => {
    const pagina = caraSobreCara(escala)
    const matrices = matricesDeImagen(await contenidoPagina(await generarPdf([pagina])))
    expect(matrices).toHaveLength(2)
    matrices.forEach(([a, b, c, d, e, f], i) => {
      const { rect } = pagina.imagenes[i]!
      // Sin giro ni sesgo.
      expect(b).toBe(0)
      expect(c).toBe(0)
      // Ancho, alto y posición (origen PDF abajo a la izquierda) en mm.
      expect(Math.abs(puntosAMm(a!) - rect.ancho)).toBeLessThan(TOLERANCIA_MM)
      expect(Math.abs(puntosAMm(d!) - rect.alto)).toBeLessThan(TOLERANCIA_MM)
      expect(Math.abs(puntosAMm(e!) - rect.x)).toBeLessThan(TOLERANCIA_MM)
      expect(Math.abs(puntosAMm(f!) - (A4.alto - rect.y - rect.alto))).toBeLessThan(TOLERANCIA_MM)
    })
  })

  it('una cara ID-1 a 100 % mide 242,65 × 153,07 puntos', async () => {
    const [m] = matricesDeImagen(await contenidoPagina(await generarPdf([caraSobreCara()])))
    expect(m![0]).toBeCloseTo(mmAPuntos(85.6), 2)
    expect(m![0]).toBeCloseTo(242.65, 2)
    expect(m![3]).toBeCloseTo(153.07, 2)
  })

  it('incrusta una sola vez la imagen que se repite', async () => {
    const rect = (y: number) => ({ x: 10, y, ancho: 85.6, alto: 54 })
    const bytes = await generarPdf([
      {
        papel: A4,
        imagenes: [10, 70, 130, 190].map((y) => ({
          rect: rect(y),
          datos: jpeg,
          tipo: 'image/jpeg' as const,
        })),
      },
    ])
    expect(await contarImagenes(bytes)).toBe(1)
    expect(matricesDeImagen(await contenidoPagina(bytes))).toHaveLength(4)
  })

  it('genera varias páginas', async () => {
    const bytes = await generarPdf([
      caraSobreCara(),
      caraSobreCara(1.5),
      { papel: A4, imagenes: [] },
    ])
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(3)
  })

  it('dibuja las líneas de corte discontinuas en su sitio', async () => {
    const bytes = await generarPdf([
      { papel: A4, imagenes: [], lineasCorte: [{ x1: 0, y1: 100, x2: 210, y2: 100 }] },
    ])
    const c = await contenidoPagina(bytes)
    expect(c).toMatch(/\[[\d. ]+\] 0 d/)
    const y = mmAPuntos(297 - 100)
    const m = c.match(/(-?[\d.]+) (-?[\d.]+) m\s+(-?[\d.]+) (-?[\d.]+) l/)
    expect(m).not.toBeNull()
    expect(Number(m![1])).toBeCloseTo(0, 3)
    expect(Number(m![2])).toBeCloseTo(y, 2)
    expect(Number(m![3])).toBeCloseTo(mmAPuntos(210), 2)
    expect(Number(m![4])).toBeCloseTo(y, 2)
  })

  it('no deja metadatos: ni EXIF de la foto ni productor ni fechas', async () => {
    const bytes = await generarPdf([caraSobreCara()])
    const texto = new TextDecoder('latin1').decode(bytes)
    expect(texto).not.toContain('CamaraEspia')
    expect(texto).not.toContain('ModeloSecreto')
    expect(texto).not.toContain('comentario privado')
    expect(texto).not.toMatch(/\/Producer|\/Creator|\/CreationDate|\/ModDate|pdf-lib/)
    const info = await infoDict(bytes)
    expect(info?.keys() ?? []).toHaveLength(0)
  })

  it('falla si no hay páginas', async () => {
    await expect(generarPdf([])).rejects.toMatchObject({ codigo: 'sin-paginas' })
  })

  it('falla si una imagen se sale de la hoja', async () => {
    const pagina: PaginaPdf = {
      papel: A4,
      imagenes: [{ rect: { x: 150, y: 10, ancho: 85.6, alto: 54 }, datos: png, tipo: 'image/png' }],
    }
    await expect(generarPdf([pagina])).rejects.toBeInstanceOf(ErrorPdf)
    await expect(generarPdf([pagina])).rejects.toMatchObject({ codigo: 'no-cabe' })
  })

  it('falla con un papel inválido', async () => {
    await expect(
      generarPdf([{ papel: { ancho: 0, alto: 297 }, imagenes: [] }]),
    ).rejects.toMatchObject({
      codigo: 'papel-invalido',
    })
  })
})
