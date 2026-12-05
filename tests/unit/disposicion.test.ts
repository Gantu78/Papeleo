import { describe, expect, it } from 'vitest'
import {
  calcularDisposicion,
  escalaMaxima,
  MARGEN_MM,
  SEPARACION_MM,
} from '../../src/core/disposicion'
import { listarDocumentos, listarPapeles } from '../../src/core/catalogos'
import { orientarMedida } from '../../src/core/medidas'
import type { OpcionesDisposicion, RectanguloMm } from '../../src/core/types'

const ID1 = { ancho: 85.6, alto: 54 }
const A4 = { ancho: 210, alto: 297 }
const CARTA = { ancho: 215.9, alto: 279.4 }
const OFICIO = { ancho: 216, alto: 330 }
const A5 = { ancho: 148, alto: 210 }

/** Tolerancia de impresión exigida por AGENTS.md (±1 mm); en el cálculo exigimos mucho menos. */
const PRECISION = 6

function rectangulos(opciones: OpcionesDisposicion): RectanguloMm[] {
  return calcularDisposicion(opciones).juegos.flatMap((j) => [j.frente, j.reverso])
}

function seSolapan(a: RectanguloMm, b: RectanguloMm): boolean {
  const e = 1e-9
  return (
    a.x < b.x + b.ancho - e &&
    b.x < a.x + a.ancho - e &&
    a.y < b.y + b.alto - e &&
    b.y < a.y + a.alto - e
  )
}

describe('calcularDisposicion: un juego', () => {
  it('a 100 % en A4 cada cara mide lo mismo que la cédula y queda centrada', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1 })
    expect(d.cabe).toBe(true)
    expect(d.avisos).toEqual([])
    expect(d.escala).toBe(1)
    expect(d.cara).toEqual(ID1)
    expect(d.juegos).toHaveLength(1)
    const { frente, reverso } = d.juegos[0]!
    expect(frente.x).toBeCloseTo((210 - 85.6) / 2, PRECISION)
    expect(frente.y).toBeCloseTo((297 - (2 * 54 + SEPARACION_MM)) / 2, PRECISION)
    expect(reverso.x).toBeCloseTo(frente.x, PRECISION)
    expect(reverso.y).toBeCloseTo(frente.y + 54 + SEPARACION_MM, PRECISION)
    expect(frente.ancho).toBe(85.6)
    expect(frente.alto).toBe(54)
  })

  it('el frente va arriba y el reverso abajo por defecto', () => {
    const { frente, reverso } = calcularDisposicion({ papel: CARTA, documento: ID1, escala: 1 })
      .juegos[0]!
    expect(frente.y).toBeLessThan(reverso.y)
  })

  it('a 150 % cada lado de la cara mide 1,5 veces', () => {
    const d = calcularDisposicion({ papel: CARTA, documento: ID1, escala: 1.5 })
    expect(d.cabe).toBe(true)
    expect(d.cara.ancho).toBeCloseTo(128.4, PRECISION)
    expect(d.cara.alto).toBeCloseTo(81, PRECISION)
  })

  it('a 200 % cabe en Oficio y en Carta', () => {
    expect(calcularDisposicion({ papel: OFICIO, documento: ID1, escala: 2 }).cabe).toBe(true)
    expect(calcularDisposicion({ papel: CARTA, documento: ID1, escala: 2 }).cabe).toBe(true)
  })

  it('lado a lado pone el reverso a la derecha del frente', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 1,
      distribucion: 'lado-a-lado',
    })
    const { frente, reverso } = d.juegos[0]!
    expect(frente.x).toBeCloseTo((210 - (2 * 85.6 + SEPARACION_MM)) / 2, PRECISION)
    expect(reverso.x).toBeCloseTo(frente.x + 85.6 + SEPARACION_MM, PRECISION)
    expect(reverso.y).toBeCloseTo(frente.y, PRECISION)
    expect(frente.y).toBeCloseTo((297 - 54) / 2, PRECISION)
  })

  it('respeta margen y separación personalizados', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 1,
      margen: 0,
      separacion: 0,
    })
    const { frente, reverso } = d.juegos[0]!
    expect(reverso.y).toBeCloseTo(frente.y + 54, PRECISION)
    expect(frente.y).toBeCloseTo((297 - 108) / 2, PRECISION)
  })

  it('no muta el papel de entrada', () => {
    const papel = { ...A4 }
    const d = calcularDisposicion({ papel, documento: ID1, escala: 1 })
    expect(d.papel).toEqual(papel)
    expect(d.papel).not.toBe(papel)
  })
})

describe('calcularDisposicion: no cabe', () => {
  it('avisa cuando el juego excede el ancho y devuelve la escala máxima', () => {
    const d = calcularDisposicion({ papel: A5, documento: ID1, escala: 2 })
    expect(d.cabe).toBe(false)
    expect(d.juegos).toHaveLength(1)
    const area = { ancho: 148 - 2 * MARGEN_MM, alto: 210 - 2 * MARGEN_MM }
    expect(d.avisos).toHaveLength(1)
    const aviso = d.avisos[0]!
    expect(aviso.tipo).toBe('no-cabe')
    if (aviso.tipo !== 'no-cabe') return
    expect(aviso.excesoAncho).toBeCloseTo(171.2 - area.ancho, PRECISION)
    expect(aviso.excesoAlto).toBeCloseTo(2 * 108 + SEPARACION_MM - area.alto, PRECISION)
    expect(aviso.escalaMaxima).toBeCloseTo(area.ancho / 85.6, PRECISION)
    // A la escala máxima sí cabe.
    expect(
      calcularDisposicion({ papel: A5, documento: ID1, escala: aviso.escalaMaxima }).cabe,
    ).toBe(true)
  })

  it('el juego que no cabe queda centrado (se sale por igual a cada lado)', () => {
    const { frente } = calcularDisposicion({ papel: A5, documento: ID1, escala: 2 }).juegos[0]!
    expect(frente.x).toBeCloseTo((148 - 171.2) / 2, PRECISION)
  })

  it('el exceso es 0 en el lado que sí cabe', () => {
    const a4h = orientarMedida(A4, 'horizontal')
    const d = calcularDisposicion({ papel: a4h, documento: ID1, escala: 2 })
    const aviso = d.avisos[0]!
    expect(aviso.tipo).toBe('no-cabe')
    if (aviso.tipo !== 'no-cabe') return
    expect(aviso.excesoAncho).toBeCloseTo(0, PRECISION)
    expect(aviso.excesoAlto).toBeGreaterThan(0)
  })

  it('no pone el aviso de repeticiones si ni un juego cabe', () => {
    const d = calcularDisposicion({ papel: A5, documento: ID1, escala: 2, repeticiones: 3 })
    expect(d.avisos.map((a) => a.tipo)).toEqual(['no-cabe'])
    expect(d.juegos).toHaveLength(1)
  })

  it('cabe justo en el borde sin falsos "no cabe" por coma flotante', () => {
    // Área imprimible de A4 a lo ancho: 190 mm. 190 / 85,6 no es exacto en binario.
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 190 / 85.6 })
    expect(d.cabe).toBe(true)
  })
})

describe('calcularDisposicion: repetir por hoja', () => {
  it("'llenar' en A4 a 100 % pone 4 juegos (2 columnas × 2 filas)", () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1, repeticiones: 'llenar' })
    expect(d.juegos).toHaveLength(4)
    expect(d.avisos).toEqual([])
    const xs = new Set(d.juegos.map((j) => j.frente.x.toFixed(6)))
    const ys = new Set(d.juegos.map((j) => j.frente.y.toFixed(6)))
    expect(xs.size).toBe(2)
    expect(ys.size).toBe(2)
  })

  it('reduce las repeticiones si no caben y avisa', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1, repeticiones: 10 })
    expect(d.juegos).toHaveLength(4)
    expect(d.cabe).toBe(true)
    expect(d.avisos).toEqual([{ tipo: 'repeticiones-reducidas', pedidas: 10, colocadas: 4 }])
  })

  it('dos juegos van en una columna (fotocopia clásica)', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1, repeticiones: 2 })
    expect(d.juegos).toHaveLength(2)
    expect(d.juegos[0]!.frente.x).toBeCloseTo(d.juegos[1]!.frente.x, PRECISION)
    expect(d.juegos[1]!.frente.y).toBeGreaterThan(d.juegos[0]!.reverso.y)
  })

  it('tres juegos usan una cuadrícula 2 × 2 y el último va a la izquierda', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1, repeticiones: 3 })
    const [a, b, c] = d.juegos
    expect(d.juegos).toHaveLength(3)
    expect(b!.frente.y).toBeCloseTo(a!.frente.y, PRECISION)
    expect(b!.frente.x).toBeGreaterThan(a!.frente.x)
    expect(c!.frente.x).toBeCloseTo(a!.frente.x, PRECISION)
    expect(c!.frente.y).toBeGreaterThan(a!.reverso.y)
  })

  it('lado a lado también repite', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 1,
      distribucion: 'lado-a-lado',
      repeticiones: 'llenar',
    })
    // 1 juego a lo ancho (2 caras) × 4 filas.
    expect(d.juegos).toHaveLength(4)
  })
})

describe('calcularDisposicion: ajustar a la hoja', () => {
  it('usa la mayor escala con la que cabe un juego', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 'ajustar' })
    expect(d.escala).toBeCloseTo(190 / 85.6, PRECISION)
    expect(d.cara.ancho).toBeCloseTo(190, PRECISION)
    expect(d.cabe).toBe(true)
    expect(d.juegos).toHaveLength(1)
  })

  it('con repeticiones ajusta para que quepan todas', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 'ajustar', repeticiones: 2 })
    expect(d.juegos).toHaveLength(2)
    expect(d.cabe).toBe(true)
    expect(d.avisos).toEqual([])
    expect(d.escala).toBeCloseTo(escalaMaxima({ papel: A4, documento: ID1 }, 2), PRECISION)
  })

  it("con 'llenar' ajusta para un juego", () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 'ajustar',
      repeticiones: 'llenar',
    })
    expect(d.escala).toBeCloseTo(190 / 85.6, PRECISION)
    expect(d.juegos).toHaveLength(1)
  })

  it('si los juegos pedidos no caben ni a escala mínima, ajusta para uno y avisa', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 'ajustar',
      repeticiones: 2000,
    })
    expect(d.escala).toBeCloseTo(190 / 85.6, PRECISION)
    expect(d.juegos).toHaveLength(1)
    expect(d.avisos).toEqual([{ tipo: 'repeticiones-reducidas', pedidas: 2000, colocadas: 1 }])
  })
})

describe('escalaMaxima', () => {
  it('en Carta vertical la cédula se puede ampliar hasta ~229 %', () => {
    expect(escalaMaxima({ papel: CARTA, documento: ID1 })).toBeCloseTo(195.9 / 85.6, PRECISION)
  })

  it('en hoja horizontal manda el alto', () => {
    const a4h = orientarMedida(A4, 'horizontal')
    expect(escalaMaxima({ papel: a4h, documento: ID1 })).toBeCloseTo(
      (190 - SEPARACION_MM) / 108,
      PRECISION,
    )
  })

  it('es 0 si los juegos no caben ni a escala mínima', () => {
    expect(escalaMaxima({ papel: A4, documento: ID1 }, 2000)).toBe(0)
  })

  it('rechaza un número de juegos no válido', () => {
    expect(() => escalaMaxima({ papel: A4, documento: ID1 }, 0)).toThrow(RangeError)
    expect(() => escalaMaxima({ papel: A4, documento: ID1 }, 1.5)).toThrow(RangeError)
  })
})

describe('calcularDisposicion: líneas de corte', () => {
  it('por defecto no hay líneas', () => {
    expect(calcularDisposicion({ papel: A4, documento: ID1, escala: 1 }).lineasCorte).toEqual([])
  })

  it('un juego apilado tiene 2 verticales y 4 horizontales de lado a lado de la hoja', () => {
    const d = calcularDisposicion({ papel: A4, documento: ID1, escala: 1, lineasCorte: true })
    const verticales = d.lineasCorte.filter((l) => l.x1 === l.x2)
    const horizontales = d.lineasCorte.filter((l) => l.y1 === l.y2)
    expect(verticales).toHaveLength(2)
    expect(horizontales).toHaveLength(4)
    for (const l of verticales) {
      expect(l.y1).toBe(0)
      expect(l.y2).toBe(297)
    }
    for (const l of horizontales) {
      expect(l.x1).toBe(0)
      expect(l.x2).toBe(210)
    }
    const { frente, reverso } = d.juegos[0]!
    expect(verticales.map((l) => l.x1)).toEqual([frente.x, frente.x + frente.ancho])
    expect(horizontales.map((l) => l.y1)).toEqual([
      frente.y,
      frente.y + frente.alto,
      reverso.y,
      reverso.y + reverso.alto,
    ])
  })

  it('sin separación no repite la línea compartida', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 1,
      separacion: 0,
      lineasCorte: true,
    })
    expect(d.lineasCorte.filter((l) => l.y1 === l.y2)).toHaveLength(3)
  })

  it('con 4 juegos hay 4 verticales y 8 horizontales', () => {
    const d = calcularDisposicion({
      papel: A4,
      documento: ID1,
      escala: 1,
      repeticiones: 'llenar',
      lineasCorte: true,
    })
    expect(d.lineasCorte.filter((l) => l.x1 === l.x2)).toHaveLength(4)
    expect(d.lineasCorte.filter((l) => l.y1 === l.y2)).toHaveLength(8)
  })
})

describe('calcularDisposicion: validación', () => {
  const base: OpcionesDisposicion = { papel: A4, documento: ID1, escala: 1 }
  it.each<[string, Partial<OpcionesDisposicion>]>([
    ['papel', { papel: { ancho: 0, alto: 297 } }],
    ['documento', { documento: { ancho: 85.6, alto: Number.NaN } }],
    ['escala 0', { escala: 0 }],
    ['escala negativa', { escala: -1 }],
    ['escala infinita', { escala: Number.POSITIVE_INFINITY }],
    ['repeticiones 0', { repeticiones: 0 }],
    ['repeticiones decimales', { repeticiones: 1.5 }],
    ['margen negativo', { margen: -1 }],
    ['margen NaN', { margen: Number.NaN }],
    ['separación negativa', { separacion: -1 }],
    ['margen que se come la hoja', { margen: 105 }],
  ])('rechaza %s', (_, cambio) => {
    expect(() => calcularDisposicion({ ...base, ...cambio })).toThrow(RangeError)
  })
})

describe('calcularDisposicion: invariantes en todo el catálogo', () => {
  const escalas = [0.5, 1, 1.5, 2, 'ajustar'] as const
  for (const papel of listarPapeles()) {
    for (const orientacion of ['vertical', 'horizontal'] as const) {
      for (const doc of listarDocumentos()) {
        for (const escala of escalas) {
          it(`${papel.id} ${orientacion}, ${doc.id}, escala ${escala}`, () => {
            const hoja = orientarMedida(papel.medida, orientacion)
            const opciones: OpcionesDisposicion = {
              papel: hoja,
              documento: doc.medida,
              escala,
              repeticiones: 'llenar',
            }
            const d = calcularDisposicion(opciones)
            const caras = rectangulos(opciones)
            if (escala !== 'ajustar') {
              // Exactitud de impresión: la cara mide el documento × escala.
              expect(Math.abs(d.cara.ancho - doc.medida.ancho * escala)).toBeLessThan(1e-9)
              expect(Math.abs(d.cara.alto - doc.medida.alto * escala)).toBeLessThan(1e-9)
            }
            if (!d.cabe) {
              expect(d.avisos[0]?.tipo).toBe('no-cabe')
              return
            }
            for (const r of caras) {
              expect(r.x).toBeGreaterThanOrEqual(MARGEN_MM - 1e-9)
              expect(r.y).toBeGreaterThanOrEqual(MARGEN_MM - 1e-9)
              expect(r.x + r.ancho).toBeLessThanOrEqual(hoja.ancho - MARGEN_MM + 1e-9)
              expect(r.y + r.alto).toBeLessThanOrEqual(hoja.alto - MARGEN_MM + 1e-9)
            }
            for (let i = 0; i < caras.length; i++) {
              for (let j = i + 1; j < caras.length; j++) {
                expect(seSolapan(caras[i]!, caras[j]!)).toBe(false)
              }
            }
          })
        }
      }
    }
  }
})
