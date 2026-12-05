// @vitest-environment jsdom
import { flushSync } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Mejorar from '../../../../src/ui/modos/mejorar/Mejorar.svelte'
import type {
  AjustesPorCara,
  GeneradorVista,
  ImagenVista,
} from '../../../../src/ui/modos/mejorar/tipos'
import { montar, pulsar } from '../montar'

const imagen = (): ImagenVista => ({ ancho: 4, alto: 3, datos: new Uint8ClampedArray(48) })
const esperar = () => new Promise((r) => setTimeout(r, 0))

/** Generador que responde al momento, como un motor rápido. */
function generadorInmediato() {
  return vi.fn<GeneradorVista>(async () => imagen())
}

function radio(raiz: Element, nombre: string): HTMLInputElement {
  const el = raiz.querySelector<HTMLInputElement>(`input[type="radio"][aria-label="${nombre}"]`)
  if (!el) throw new Error(`Sin radio ${nombre}`)
  return el
}

function elegir(el: HTMLInputElement) {
  el.checked = true
  el.dispatchEvent(new Event('change', { bubbles: true }))
  flushSync()
}

function deslizar(raiz: Element, rotulo: string, valor: number) {
  const etiqueta = [...raiz.querySelectorAll('label')].find((l) => l.textContent === rotulo)
  const input = raiz.querySelector<HTMLInputElement>(`#${CSS.escape(etiqueta!.htmlFor)}`)!
  input.value = String(valor)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  flushSync()
  return input
}

beforeEach(() => {
  // jsdom no pinta canvas: basta con que no falle.
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never
})

describe('Mejorar', () => {
  it('pide la vista previa de las dos caras con los ajustes iniciales', async () => {
    const generar = generadorInmediato()
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f', reverso: 'r' },
      generarVista: generar,
      maxLado: 300,
    })
    await esperar()
    flushSync()
    const pedidas = generar.mock.calls.map(([id]) => id)
    expect(pedidas).toEqual(['f', 'r'])
    expect(generar.mock.calls[0]).toEqual([
      'f',
      { filtro: 'documento', brillo: 0, contraste: 0 },
      300,
    ])
    expect(raiz.querySelectorAll('canvas')).toHaveLength(2)
    expect(raiz.querySelector('[role="status"]')!.textContent).toContain('LISTO')
    expect(radio(raiz, 'Documento').checked).toBe(true)
  })

  it('con las caras vinculadas, un filtro cambia las dos y avisa', async () => {
    const generar = generadorInmediato()
    const onchange = vi.fn()
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f', reverso: 'r' },
      generarVista: generar,
      onchange,
    })
    await esperar()
    elegir(radio(raiz, 'Blanco y negro'))
    const ultimo = onchange.mock.lastCall![0] as AjustesPorCara
    expect(ultimo.frente.filtro).toBe('byn')
    expect(ultimo.reverso.filtro).toBe('byn')
    await esperar()
    await esperar()
    const filtros = generar.mock.calls.map(([id, a]) => `${id}:${a.filtro}`)
    expect(filtros).toContain('f:byn')
    expect(filtros).toContain('r:byn')
    expect(raiz.textContent).toContain('FILTRO: B/N')
  })

  it('el brillo se muestra con signo y lo anuncia el deslizador', async () => {
    const onchange = vi.fn()
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f' },
      generarVista: generadorInmediato(),
      onchange,
    })
    const input = deslizar(raiz, 'BRILLO', 15)
    expect(input.getAttribute('aria-valuetext')).toBe('+15')
    expect(raiz.textContent).toContain('+15')
    expect((onchange.mock.lastCall![0] as AjustesPorCara).frente.brillo).toBe(15)
    deslizar(raiz, 'CONTRASTE', -20)
    expect((onchange.mock.lastCall![0] as AjustesPorCara).frente.contraste).toBe(-20)
  })

  it('desvinculadas, los controles editan solo la cara elegida', async () => {
    const onchange = vi.fn()
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f', reverso: 'r' },
      generarVista: generadorInmediato(),
      onchange,
    })
    const sw = raiz.querySelector('[role="switch"]')!
    expect(sw.getAttribute('aria-checked')).toBe('true')
    pulsar(sw)
    expect(sw.getAttribute('aria-checked')).toBe('false')
    elegir(radio(raiz, 'REVERSO'))
    elegir(radio(raiz, 'Gris'))
    const a = onchange.mock.lastCall![0] as AjustesPorCara
    expect(a.reverso.filtro).toBe('gris')
    expect(a.frente.filtro).toBe('documento')
    // Al volver a vincular, el frente copia el reverso (la cara activa).
    pulsar(sw)
    const b = onchange.mock.lastCall![0] as AjustesPorCara
    expect(b.frente.filtro).toBe('gris')
  })

  it('con una sola cara no muestra el vínculo ni el selector de cara', () => {
    const raiz = montar(Mejorar, { imagenes: { frente: 'f' }, generarVista: generadorInmediato() })
    expect(raiz.querySelector('[role="switch"]')).toBeNull()
    expect(raiz.querySelectorAll('figure')).toHaveLength(1)
  })

  it('RESTABLECER vuelve a los ajustes iniciales y SIGUIENTE entrega los ajustes', () => {
    const onsiguiente = vi.fn()
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f', reverso: 'r' },
      generarVista: generadorInmediato(),
      ajustes: {
        frente: { filtro: 'gris', brillo: 30, contraste: 10 },
        reverso: { filtro: 'gris', brillo: 30, contraste: 10 },
      },
      onsiguiente,
    })
    pulsar(raiz.querySelector('button[aria-label="Restablecer filtro, brillo y contraste"]'))
    const siguiente = [...raiz.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('SIGUIENTE'),
    )
    pulsar(siguiente)
    const a = onsiguiente.mock.lastCall![0] as AjustesPorCara
    expect(a.frente).toEqual({ filtro: 'documento', brillo: 0, contraste: 0 })
    expect(a.reverso).toEqual(a.frente)
  })

  it('sin imágenes deshabilita los controles', () => {
    const generar = generadorInmediato()
    const raiz = montar(Mejorar, { imagenes: {}, generarVista: generar })
    expect(raiz.textContent).toContain('SIN IMAGEN')
    expect(raiz.querySelector<HTMLFieldSetElement>('fieldset')!.disabled).toBe(true)
    const siguiente = [...raiz.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('SIGUIENTE'),
    )!
    expect(siguiente.disabled).toBe(true)
    expect(generar).not.toHaveBeenCalled()
  })

  it('si el motor falla, la LCD lo dice', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const raiz = montar(Mejorar, {
      imagenes: { frente: 'f' },
      generarVista: vi.fn(async () => {
        throw new Error('sin memoria')
      }),
    })
    await esperar()
    flushSync()
    expect(raiz.querySelector('[role="status"]')!.textContent).toContain('NO SE PUDO PROCESAR')
    error.mockRestore()
  })
})
