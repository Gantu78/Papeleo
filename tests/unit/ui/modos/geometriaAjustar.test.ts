import { describe, expect, it } from 'vitest'
import type { Esquinas } from '../../../../src/core/types'
import {
  aVista,
  deltaFlecha,
  deVista,
  esCuadrilateroValido,
  esquinasParaRecorte,
  girar,
  limitar,
  moverEsquina,
  pasoTeclado,
  recuadroPorDefecto,
  tamanoVista,
  transformacionSvg,
  type Rotacion,
} from '../../../../src/ui/modos/ajustar/geometria'

const imagen = { ancho: 400, alto: 300 }
const rotaciones: Rotacion[] = [0, 90, 180, 270]
// Documento algo torcido, en sentido horario desde arriba a la izquierda.
const doc: Esquinas = [
  { x: 50, y: 40 },
  { x: 350, y: 60 },
  { x: 340, y: 260 },
  { x: 60, y: 250 },
]

/** Aplica una transformación SVG «translate(a b) rotate(g)» a un punto. */
function aplicar(transform: string, p: { x: number; y: number }) {
  if (!transform) return p
  const m = /translate\((\S+) (\S+)\) rotate\((\d+)\)/.exec(transform)!
  const g = (Number(m[3]) * Math.PI) / 180
  const x = p.x * Math.cos(g) - p.y * Math.sin(g) + Number(m[1])
  const y = p.x * Math.sin(g) + p.y * Math.cos(g) + Number(m[2])
  return { x: Math.round(x * 1e9) / 1e9, y: Math.round(y * 1e9) / 1e9 }
}

describe('rotación de la vista', () => {
  it('girar recorre 0 → 90 → 180 → 270 → 0', () => {
    expect([0, 90, 180, 270].map((r) => girar(r as Rotacion))).toEqual([90, 180, 270, 0])
  })

  it('intercambia ancho y alto a 90° y 270°', () => {
    expect(tamanoVista(imagen, 0)).toEqual(imagen)
    expect(tamanoVista(imagen, 90)).toEqual({ ancho: 300, alto: 400 })
    expect(tamanoVista(imagen, 180)).toEqual(imagen)
    expect(tamanoVista(imagen, 270)).toEqual({ ancho: 300, alto: 400 })
  })

  it.each(rotaciones)('deVista deshace aVista a %i°', (r) => {
    for (const p of doc) expect(deVista(aVista(p, imagen, r), imagen, r)).toEqual(p)
  })

  it.each(rotaciones)('la vista queda dentro de su tamaño a %i°', (r) => {
    const v = tamanoVista(imagen, r)
    for (const p of recuadroPorDefecto(imagen, 0)) {
      const q = aVista(p, imagen, r)
      expect(q.x).toBeGreaterThanOrEqual(0)
      expect(q.y).toBeGreaterThanOrEqual(0)
      expect(q.x).toBeLessThanOrEqual(v.ancho)
      expect(q.y).toBeLessThanOrEqual(v.alto)
    }
  })

  it('a 90° la esquina de abajo a la izquierda pasa arriba a la izquierda', () => {
    expect(aVista({ x: 0, y: 300 }, imagen, 90)).toEqual({ x: 0, y: 0 })
  })

  it.each(rotaciones)('la transformación SVG dibuja la imagen donde dice aVista (%i°)', (r) => {
    const tr = transformacionSvg(imagen, r)
    for (const p of doc) expect(aplicar(tr, p)).toEqual(aVista(p, imagen, r))
  })
})

describe('esquinasParaRecorte', () => {
  it.each(rotaciones)('la primera esquina es la que se ve arriba a la izquierda (%i°)', (r) => {
    const orden = esquinasParaRecorte(doc, r).map((p) => aVista(p, imagen, r))
    // En la vista, el orden sigue siendo horario desde arriba a la izquierda.
    const [a, b, c, d] = orden as Esquinas
    expect(a.x + a.y).toBeLessThan(c.x + c.y)
    expect(b.x).toBeGreaterThan(d.x)
    expect(b.y).toBeLessThan(d.y)
    expect(esCuadrilateroValido(orden as Esquinas, tamanoVista(imagen, r))).toBe(true)
  })

  it('sin giro devuelve el mismo orden', () => {
    expect(esquinasParaRecorte(doc, 0)).toEqual(doc)
  })
})

describe('validación del cuadrilátero', () => {
  it('acepta un documento convexo en sentido horario', () => {
    expect(esCuadrilateroValido(doc, imagen)).toBe(true)
  })

  it('rechaza lados cruzados', () => {
    const cruzado: Esquinas = [doc[0], doc[2], doc[1], doc[3]]
    expect(esCuadrilateroValido(cruzado, imagen)).toBe(false)
  })

  it('rechaza el orden antihorario (saldría espejado)', () => {
    const anti = [...doc].reverse() as Esquinas
    expect(esCuadrilateroValido(anti, imagen)).toBe(false)
  })

  it('rechaza un cuadrilátero cóncavo', () => {
    const concavo: Esquinas = [doc[0], doc[1], { x: 200, y: 80 }, doc[3]]
    expect(esCuadrilateroValido(concavo, imagen)).toBe(false)
  })

  it('rechaza un área diminuta', () => {
    const chico: Esquinas = [
      { x: 10, y: 10 },
      { x: 20, y: 10 },
      { x: 20, y: 20 },
      { x: 10, y: 20 },
    ]
    expect(esCuadrilateroValido(chico, imagen)).toBe(false)
  })
})

describe('movimiento de esquinas', () => {
  it('limita los puntos a la imagen', () => {
    expect(limitar({ x: -5, y: 999 }, imagen)).toEqual({ x: 0, y: 300 })
  })

  it('moverEsquina no muta el original', () => {
    const movido = moverEsquina(doc, 1, { x: 500, y: 10 }, imagen)
    expect(movido[1]).toEqual({ x: 400, y: 10 })
    expect(doc[1]).toEqual({ x: 350, y: 60 })
    expect(movido[0]).not.toBe(doc[0])
  })

  it('recuadro por defecto al 10 %', () => {
    expect(recuadroPorDefecto(imagen)).toEqual([
      { x: 40, y: 30 },
      { x: 360, y: 30 },
      { x: 360, y: 270 },
      { x: 40, y: 270 },
    ])
  })

  it('paso de teclado: 0,5 % del lado mayor, ×5 con Mayús', () => {
    expect(pasoTeclado(imagen, false)).toBe(2)
    expect(pasoTeclado(imagen, true)).toBe(10)
  })

  it('traduce las flechas', () => {
    expect(deltaFlecha('ArrowLeft', 2)).toEqual({ x: -2, y: 0 })
    expect(deltaFlecha('ArrowDown', 2)).toEqual({ x: 0, y: 2 })
    expect(deltaFlecha('Enter', 2)).toBeNull()
  })
})
