import { describe, expect, it } from 'vitest'
import { ultimoGana } from '../../../src/worker/ultimoGana'

function diferida<T>() {
  let resolver!: (v: T) => void
  const promesa = new Promise<T>((r) => (resolver = r))
  return { promesa, resolver }
}

describe('ultimoGana', () => {
  it('ejecuta solo la primera y la última de una ráfaga', async () => {
    const llamadas: number[] = []
    const espera = diferida<void>()
    const f = ultimoGana(async (n: number) => {
      llamadas.push(n)
      if (n === 1) await espera.promesa
      return n * 10
    })
    const a = f(1)
    const b = f(2)
    const c = f(3)
    espera.resolver()
    // La primera queda obsoleta porque llegó otra; la del medio nunca corre.
    expect(await a).toBeNull()
    expect(await b).toBeNull()
    expect(await c).toBe(30)
    expect(llamadas).toEqual([1, 3])
  })

  it('sin competencia devuelve el resultado', async () => {
    const f = ultimoGana(async (n: number) => n + 1)
    expect(await f(1)).toBe(2)
    expect(await f(5)).toBe(6)
  })

  it('propaga el error de la última petición', async () => {
    const f = ultimoGana(async () => {
      throw new Error('fallo')
    })
    await expect(f()).rejects.toThrow('fallo')
  })
})
