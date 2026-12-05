import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  AJUSTES_INICIALES,
  ajustesIniciales,
  cambiarAjustes,
  crearColaVistas,
  formatearAjuste,
  normalizarAjuste,
  vincularDesde,
} from '../../../../src/ui/modos/mejorar/logica'
import type {
  AjustesMejora,
  Cara,
  GeneradorVista,
  ImagenVista,
} from '../../../../src/ui/modos/mejorar/tipos'
import type { MotorImagen } from '../../../../src/worker/cliente'
import {
  AJUSTES_POR_DEFECTO,
  type AjustesFiltro,
  type Pixeles,
} from '../../../../src/worker/contrato'

const img = (n = 1): ImagenVista => ({ ancho: n, alto: n, datos: new Uint8ClampedArray(n * n * 4) })

/** Promesa que se resuelve a mano. */
function diferida<T>() {
  let resolver!: (v: T) => void
  let rechazar!: (e: unknown) => void
  const promesa = new Promise<T>((ok, mal) => {
    resolver = ok
    rechazar = mal
  })
  return { promesa, resolver, rechazar }
}

const esperar = () => new Promise((r) => setTimeout(r, 0))

describe('contrato con el motor', () => {
  it('los tipos de la pantalla encajan con los del worker', () => {
    expectTypeOf<AjustesMejora>().toEqualTypeOf<AjustesFiltro>()
    expectTypeOf<Pixeles>().toExtend<ImagenVista>()
    expectTypeOf<MotorImagen['vistaPrevia']>().toExtend<GeneradorVista>()
  })

  it('los ajustes iniciales son los del motor', () => {
    expect(AJUSTES_INICIALES).toEqual(AJUSTES_POR_DEFECTO)
  })
})

describe('ajustes', () => {
  it('normaliza al paso de 5 y al rango ±100', () => {
    expect(normalizarAjuste(12)).toBe(10)
    expect(normalizarAjuste(13)).toBe(15)
    expect(normalizarAjuste(140)).toBe(100)
    expect(normalizarAjuste(-140)).toBe(-100)
    expect(normalizarAjuste(Number.NaN)).toBe(0)
    expect(Object.is(normalizarAjuste(-1), 0)).toBe(true)
  })

  it('formatea con signo como el display', () => {
    expect(formatearAjuste(10)).toBe('+10')
    expect(formatearAjuste(-25)).toBe('−25')
    expect(formatearAjuste(0)).toBe('0')
  })

  it('cambia solo la cara activa si no están vinculadas', () => {
    const a = ajustesIniciales()
    const b = cambiarAjustes(a, 'reverso', { filtro: 'gris', brillo: 22 }, false)
    expect(b.reverso).toEqual({ filtro: 'gris', brillo: 20, contraste: 0 })
    expect(b.frente).toEqual(AJUSTES_INICIALES)
    expect(a.reverso).toEqual(AJUSTES_INICIALES)
  })

  it('cambia las dos caras si están vinculadas', () => {
    const a = cambiarAjustes(ajustesIniciales(), 'reverso', { contraste: -30 }, false)
    const b = cambiarAjustes(a, 'reverso', { filtro: 'byn' }, true)
    expect(b.frente).toEqual({ filtro: 'byn', brillo: 0, contraste: -30 })
    expect(b.reverso).toEqual(b.frente)
    expect(b.reverso).not.toBe(b.frente)
  })

  it('al vincular copia la cara activa a la otra', () => {
    const a = cambiarAjustes(
      ajustesIniciales(),
      'frente',
      { filtro: 'original', brillo: 40 },
      false,
    )
    expect(vincularDesde(a, 'frente').reverso).toEqual({
      filtro: 'original',
      brillo: 40,
      contraste: 0,
    })
    expect(vincularDesde(a, 'reverso').frente).toEqual(AJUSTES_INICIALES)
  })
})

describe('crearColaVistas', () => {
  function montarCola() {
    const llamadas: {
      id: string
      ajustes: AjustesMejora
      d: ReturnType<typeof diferida<ImagenVista | null>>
    }[] = []
    const generar = vi.fn((id: string, ajustes: AjustesMejora) => {
      const d = diferida<ImagenVista | null>()
      llamadas.push({ id, ajustes, d })
      return d.promesa
    })
    const listos: [Cara, ImagenVista][] = []
    const ocupado: boolean[] = []
    const errores: Cara[] = []
    const cola = crearColaVistas({
      generar,
      maxLado: 320,
      alListo: (c, i) => listos.push([c, i]),
      alOcupado: (o) => ocupado.push(o),
      alError: (c) => errores.push(c),
    })
    return { cola, generar, llamadas, listos, ocupado, errores }
  }

  const doc = (brillo = 0): AjustesMejora => ({ filtro: 'documento', brillo, contraste: 0 })

  it('pide una cara a la vez, en orden, con el lado máximo', async () => {
    const { cola, generar, llamadas, listos, ocupado } = montarCola()
    cola.pedir('frente', 'a', doc())
    cola.pedir('reverso', 'b', doc())
    expect(generar).toHaveBeenCalledTimes(1)
    expect(generar).toHaveBeenLastCalledWith('a', doc(), 320)
    const i1 = img(1)
    llamadas[0]!.d.resolver(i1)
    await esperar()
    expect(listos).toEqual([['frente', i1]])
    expect(generar).toHaveBeenCalledTimes(2)
    expect(generar).toHaveBeenLastCalledWith('b', doc(), 320)
    llamadas[1]!.d.resolver(img(2))
    await esperar()
    expect(listos.map(([c]) => c)).toEqual(['frente', 'reverso'])
    expect(ocupado.at(0)).toBe(true)
    expect(ocupado.at(-1)).toBe(false)
  })

  it('mientras hay una en vuelo, solo guarda la última petición de cada cara', async () => {
    const { cola, generar, llamadas } = montarCola()
    cola.pedir('frente', 'a', doc(0))
    for (let b = 5; b <= 50; b += 5) cola.pedir('frente', 'a', doc(b))
    expect(generar).toHaveBeenCalledTimes(1)
    llamadas[0]!.d.resolver(img())
    await esperar()
    expect(generar).toHaveBeenCalledTimes(2)
    expect(llamadas[1]!.ajustes.brillo).toBe(50)
    llamadas[1]!.d.resolver(img())
    await esperar()
    expect(generar).toHaveBeenCalledTimes(2)
  })

  it('no repite una petición igual a la entregada o a la que está en vuelo', async () => {
    const { cola, generar, llamadas } = montarCola()
    cola.pedir('frente', 'a', doc())
    cola.pedir('frente', 'a', doc(10))
    cola.pedir('frente', 'a', doc()) // vuelve a la que ya está en vuelo
    llamadas[0]!.d.resolver(img())
    await esperar()
    expect(generar).toHaveBeenCalledTimes(1)
    cola.pedir('frente', 'a', doc())
    expect(generar).toHaveBeenCalledTimes(1)
    cola.olvidar('frente')
    cola.pedir('frente', 'a', doc())
    expect(generar).toHaveBeenCalledTimes(2)
  })

  it('una imagen nueva con los mismos ajustes se vuelve a pedir', async () => {
    const { cola, generar, llamadas } = montarCola()
    cola.pedir('frente', 'a', doc())
    llamadas[0]!.d.resolver(img())
    await esperar()
    cola.pedir('frente', 'a2', doc())
    expect(generar).toHaveBeenCalledTimes(2)
    expect(generar.mock.calls[1]![0]).toBe('a2')
  })

  it('si el motor devuelve null (otra petición ganó) reintenta, con tope', async () => {
    const { cola, generar, llamadas, listos } = montarCola()
    cola.pedir('frente', 'a', doc())
    for (let i = 0; i < 3; i++) {
      llamadas[i]!.d.resolver(null)
      await esperar()
    }
    expect(generar).toHaveBeenCalledTimes(3)
    expect(listos).toEqual([])
  })

  it('un error avisa y permite pedir lo mismo otra vez', async () => {
    const { cola, generar, llamadas, errores, ocupado } = montarCola()
    cola.pedir('reverso', 'b', doc())
    llamadas[0]!.d.rechazar(new Error('sin memoria'))
    await esperar()
    expect(errores).toEqual(['reverso'])
    expect(ocupado.at(-1)).toBe(false)
    cola.pedir('reverso', 'b', doc())
    expect(generar).toHaveBeenCalledTimes(2)
  })

  it('cerrada, no entrega ni pide más', async () => {
    const { cola, generar, llamadas, listos } = montarCola()
    cola.pedir('frente', 'a', doc())
    cola.pedir('reverso', 'b', doc())
    cola.cerrar()
    llamadas[0]!.d.resolver(img())
    await esperar()
    expect(listos).toEqual([])
    cola.pedir('frente', 'a', doc(20))
    expect(generar).toHaveBeenCalledTimes(1)
  })
})
