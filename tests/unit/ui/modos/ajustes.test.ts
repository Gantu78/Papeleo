import { describe, expect, it } from 'vitest'
import { listarDocumentos, listarPapeles } from '../../../../src/core'
import {
  AJUSTES_POR_DEFECTO,
  copiasReducidas,
  disposicionDe,
  formatoCm,
  hojaDesdeDisposicion,
  ID_PERSONALIZADO,
  limitarPorcentaje,
  maximoQueCabe,
  medidaDocumento,
  opcionesDisposicion,
  pasoEscala,
  porcentaje,
} from '../../../../src/ui/modos/maquetar/ajustes'
import type { AjustesMaquetar } from '../../../../src/ui/modos/maquetar/tipos'
import { encajar, formatoPeso, hojasDeDocumento } from '../../../../src/ui/modos/copiar/hojas'

const papeles = listarPapeles()
const documentos = listarDocumentos()
const con = (p: Partial<AjustesMaquetar>): AjustesMaquetar => ({ ...AJUSTES_POR_DEFECTO, ...p })

describe('escala', () => {
  it('porcentaje redondea hacia abajo y tolera la coma flotante', () => {
    expect(porcentaje(1.5)).toBe(150)
    expect(porcentaje(1.1)).toBe(110)
    expect(porcentaje(1.379)).toBe(137)
  })

  it('pasoEscala salta al múltiplo de 10 en la dirección pulsada', () => {
    expect(pasoEscala(150, 1)).toBe(160)
    expect(pasoEscala(150, -1)).toBe(140)
    expect(pasoEscala(137, 1)).toBe(140)
    expect(pasoEscala(137, -1)).toBe(130)
  })

  it('limita entre 25 % y 400 %', () => {
    expect(pasoEscala(400, 1)).toBe(400)
    expect(pasoEscala(30, -1)).toBe(25)
    expect(limitarPorcentaje(1000)).toBe(400)
    expect(limitarPorcentaje(149.6)).toBe(150)
  })
})

describe('opcionesDisposicion', () => {
  it('orienta el papel y pasa las opciones al núcleo', () => {
    const o = opcionesDisposicion(
      con({ papelId: 'a4', orientacion: 'horizontal', escala: 1.5, copias: 'llenar' }),
      papeles,
      documentos,
    )
    expect(o).toEqual({
      papel: { ancho: 297, alto: 210 },
      documento: { ancho: 85.6, alto: 54 },
      escala: 1.5,
      repeticiones: 'llenar',
      distribucion: 'apiladas',
      lineasCorte: true,
    })
  })

  it('devuelve null con un papel desconocido o una medida personalizada inválida', () => {
    expect(opcionesDisposicion(con({ papelId: 'nada' }), papeles, documentos)).toBeNull()
    const malo = con({ documentoId: ID_PERSONALIZADO, medidaPersonalizada: { ancho: 5, alto: 54 } })
    expect(medidaDocumento(malo, documentos)).toBeNull()
    expect(disposicionDe(malo, papeles, documentos)).toBeNull()
  })

  it('usa la medida personalizada válida', () => {
    const a = con({ documentoId: ID_PERSONALIZADO, medidaPersonalizada: { ancho: 100, alto: 70 } })
    expect(medidaDocumento(a, documentos)).toEqual({ ancho: 100, alto: 70 })
  })
})

describe('disposición para la vista', () => {
  it('a 100 % las caras miden lo mismo que la cédula (±1 mm)', () => {
    const d = disposicionDe(con({ escala: 1 }), papeles, documentos)!
    expect(d.cabe).toBe(true)
    expect(d.cara.ancho).toBeCloseTo(85.6, 6)
    expect(d.cara.alto).toBeCloseTo(54, 6)
    expect(maximoQueCabe(d)).toBeNull()
  })

  it('avisa la escala máxima cuando no cabe', () => {
    const d = disposicionDe(con({ escala: 4, papelId: 'a6' }), papeles, documentos)!
    expect(d.cabe).toBe(false)
    const max = maximoQueCabe(d)!
    expect(max).toBeGreaterThan(0)
    expect(max).toBeLessThan(400)
    // Con la escala sugerida sí cabe.
    expect(
      disposicionDe(con({ escala: max / 100, papelId: 'a6' }), papeles, documentos)!.cabe,
    ).toBe(true)
  })

  it('avisa cuando se piden más copias de las que caben', () => {
    const d = disposicionDe(con({ escala: 2, copias: 2 }), papeles, documentos)!
    expect(copiasReducidas(d)).toBe(1)
  })

  it('hojaDesdeDisposicion pone frente y reverso de cada juego con sus URLs', () => {
    const d = disposicionDe(con({ copias: 2 }), papeles, documentos)!
    const h = hojaDesdeDisposicion(d, {
      frente: 'blob:f',
      etiquetaFrente: 'FRENTE',
      etiquetaReverso: 'REVERSO',
    })
    expect(h.papel).toEqual(d.papel)
    expect(h.imagenes).toHaveLength(4)
    expect(h.imagenes[0]).toEqual({ rect: d.juegos[0]!.frente, etiqueta: 'FRENTE', url: 'blob:f' })
    expect(h.imagenes[1]).toEqual({
      rect: d.juegos[0]!.reverso,
      etiqueta: 'REVERSO',
      url: undefined,
    })
    expect(h.lineasCorte).toBe(d.lineasCorte)
  })

  it('formatoCm usa coma decimal', () => {
    expect(formatoCm(128.4)).toBe('12,84')
    expect(formatoCm(54)).toBe('5,40')
  })
})

describe('documento de varias páginas', () => {
  const carta = { ancho: 215.9, alto: 279.4 }

  it('encajar centra la página lo más grande posible sin deformarla', () => {
    const r = encajar({ ancho: 1000, alto: 2000 }, carta)
    expect(r.alto).toBeCloseTo(279.4 - 20, 6)
    expect(r.ancho / r.alto).toBeCloseTo(0.5, 6)
    expect(r.x).toBeCloseTo((215.9 - r.ancho) / 2, 6)
    expect(r.y).toBeCloseTo(10, 6)
    const ancha = encajar({ ancho: 3000, alto: 1000 }, carta)
    expect(ancha.ancho).toBeCloseTo(215.9 - 20, 6)
  })

  it('rechaza proporciones o márgenes imposibles', () => {
    expect(() => encajar({ ancho: 0, alto: 1 }, carta)).toThrow(RangeError)
    expect(() => encajar({ ancho: 1, alto: 1 }, carta, 120)).toThrow(RangeError)
  })

  it('hojasDeDocumento crea una hoja por página, en orden', () => {
    const hojas = hojasDeDocumento(
      [
        { url: 'blob:1', ancho: 3, alto: 4 },
        { url: 'blob:2', ancho: 4, alto: 3 },
      ],
      carta,
      (n) => `PÁGINA ${n}`,
    )
    expect(hojas).toHaveLength(2)
    expect(hojas[1]!.imagenes[0]!.etiqueta).toBe('PÁGINA 2')
    expect(hojas[1]!.imagenes[0]!.url).toBe('blob:2')
    expect(hojas[0]!.lineasCorte).toEqual([])
  })

  it('formatoPeso', () => {
    expect(formatoPeso(85_000)).toBe('83 KB')
    expect(formatoPeso(10)).toBe('1 KB')
    expect(formatoPeso(1_500_000)).toBe('1,4 MB')
  })
})
