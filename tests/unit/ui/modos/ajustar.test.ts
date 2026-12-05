// @vitest-environment jsdom
import { flushSync } from 'svelte'
import { describe, expect, it, vi } from 'vitest'
import type { Esquinas } from '../../../../src/core/types'
import Ajustar from '../../../../src/ui/modos/ajustar/Ajustar.svelte'
import { textosAjustar as t } from '../../../../src/ui/modos/ajustar/textos'
import type { ResultadoAjuste } from '../../../../src/ui/modos/ajustar/tipos'
import { montar, pulsar } from '../montar'

// jsdom no trae ResizeObserver (lo usa bind:clientWidth). Basta con uno que no hace nada.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const imagen = { url: 'blob:prueba', ancho: 400, alto: 300 }
const doc: Esquinas = [
  { x: 50, y: 40 },
  { x: 350, y: 60 },
  { x: 340, y: 260 },
  { x: 60, y: 250 },
]
const copia = (e: Esquinas) => e.map((p) => ({ ...p })) as Esquinas

const asas = (raiz: Element) => [...raiz.querySelectorAll<HTMLButtonElement>('button.asa')]
const boton = (raiz: Element, etiqueta: string) =>
  raiz.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`)!
const estado = (raiz: Element) => raiz.querySelector('[role="status"]')!.textContent

/** En pantalla el escenario mide 200 px de ancho: cada px vale 2 px de imagen. */
function medirEscenario(raiz: Element) {
  raiz.querySelector<HTMLElement>('.escenario')!.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 150, right: 200, bottom: 150 }) as DOMRect
}

function tecla(el: Element, key: string, shiftKey = false) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }))
  flushSync()
}

function puntero(el: Element, tipo: string, clientX: number, clientY: number) {
  // jsdom no trae PointerEvent: un MouseEvent con pointerId basta para los manejadores.
  const e = new MouseEvent(tipo, { clientX, clientY, bubbles: true, cancelable: true, button: 0 })
  Object.assign(e, { pointerId: 1, pointerType: 'touch' })
  el.dispatchEvent(e)
  flushSync()
}

describe('Ajustar', () => {
  it('sin foto avisa y deshabilita las acciones', () => {
    const raiz = montar(Ajustar, { imagen: null, onsiguiente: vi.fn() })
    expect(raiz.textContent).toContain(t.sinFoto)
    expect(asas(raiz)).toHaveLength(0)
    expect(boton(raiz, t.girarAccesible).disabled).toBe(true)
    expect(boton(raiz, t.siguienteAccesible).disabled).toBe(true)
  })

  it('dibuja la foto y cuatro esquinas con nombre accesible', () => {
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), automatica: true, cara: 'frente' })
    expect(raiz.querySelector('image')!.getAttribute('href')).toBe('blob:prueba')
    expect(asas(raiz).map((a) => a.getAttribute('aria-label'))).toEqual(
      t.posiciones.map((p) => t.esquina(p)),
    )
    expect(raiz.textContent).toContain(t.caras.frente)
    expect(raiz.textContent).toContain(t.bordesAuto)
    // Posición de la primera asa: 50/400 = 12,5 %, 40/300 ≈ 13,3 %.
    expect(asas(raiz)[0]!.style.left).toBe('12.5%')
  })

  it('sin esquinas usa el recuadro al 10 %', () => {
    const raiz = montar(Ajustar, { imagen })
    expect(asas(raiz)[0]!.style.left).toBe('10%')
    expect(asas(raiz)[0]!.style.top).toBe('10%')
  })

  it('las flechas mueven la esquina, pasan a manual y avisan el cambio', () => {
    const oncambio = vi.fn<(r: ResultadoAjuste) => void>()
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), automatica: true, oncambio })
    medirEscenario(raiz)
    const asa = asas(raiz)[0]!
    asa.focus()
    tecla(asa, 'ArrowRight')
    tecla(asa, 'ArrowDown', true)
    const ultimo = oncambio.mock.lastCall![0]
    expect(ultimo.esquinas[0]).toEqual({ x: 52, y: 50 })
    expect(ultimo.valido).toBe(true)
    expect(raiz.textContent).toContain(t.bordesManual)
    // Con el teclado se ve la lupa.
    expect(raiz.querySelector('[data-lupa]')).not.toBeNull()
  })

  it('arrastrar una esquina la mueve según la escala en pantalla y muestra la lupa', () => {
    const oncambio = vi.fn<(r: ResultadoAjuste) => void>()
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), oncambio })
    medirEscenario(raiz)
    const asa = asas(raiz)[2]!
    puntero(asa, 'pointerdown', 100, 100)
    expect(raiz.querySelector('[data-lupa]')).not.toBeNull()
    puntero(asa, 'pointermove', 90, 105)
    puntero(asa, 'pointerup', 90, 105)
    expect(raiz.querySelector('[data-lupa]')).toBeNull()
    expect(oncambio).toHaveBeenCalledOnce()
    expect(oncambio.mock.lastCall![0].esquinas[2]).toEqual({ x: 320, y: 270 })
  })

  it('GIRAR gira la vista, renombra las esquinas y reordena el recorte', () => {
    const oncambio = vi.fn<(r: ResultadoAjuste) => void>()
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), oncambio })
    pulsar(boton(raiz, t.girarAccesible))
    const r = oncambio.mock.lastCall![0]
    expect(r.rotacion).toBe(90)
    expect(r.esquinasRecorte[0]).toEqual(doc[3])
    expect(raiz.textContent).toContain(t.giro(90))
    // La esquina guardada 0 (arriba a la izquierda de la foto) ahora se ve arriba a la derecha.
    expect(asas(raiz)[0]!.getAttribute('aria-label')).toBe(t.esquina(t.posiciones[1]))
    expect(raiz.querySelector('svg.foto')!.getAttribute('viewBox')).toBe('0 0 300 400')
  })

  it('AUTO pide la detección y aplica las esquinas', async () => {
    const detectadas: Esquinas = [
      { x: 10, y: 10 },
      { x: 390, y: 10 },
      { x: 390, y: 290 },
      { x: 10, y: 290 },
    ]
    const ondetectar = vi.fn().mockResolvedValue({ esquinas: detectadas, automatica: true })
    const oncambio = vi.fn<(r: ResultadoAjuste) => void>()
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), ondetectar, oncambio })
    pulsar(boton(raiz, t.autoAccesible))
    expect(estado(raiz)).toBe(t.detectando)
    await vi.waitFor(() => expect(oncambio).toHaveBeenCalled())
    flushSync()
    expect(oncambio.mock.lastCall![0].esquinas).toEqual(detectadas)
    expect(estado(raiz)).toBe(t.detectado)
    expect(raiz.textContent).toContain(t.bordesAuto)
  })

  it('AUTO sin documento encontrado lo dice', async () => {
    const ondetectar = vi.fn().mockResolvedValue({ esquinas: copia(doc), automatica: false })
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), ondetectar })
    pulsar(boton(raiz, t.autoAccesible))
    await vi.waitFor(() => {
      flushSync()
      expect(estado(raiz)).toBe(t.noDetectado)
    })
  })

  it('con esquinas cruzadas avisa y no deja seguir', () => {
    const onsiguiente = vi.fn()
    const cruzadas: Esquinas = [doc[0], doc[2], doc[1], doc[3]]
    const raiz = montar(Ajustar, { imagen, esquinas: cruzadas, onsiguiente })
    expect(estado(raiz)).toBe(t.invalido)
    expect(boton(raiz, t.siguienteAccesible).disabled).toBe(true)
  })

  it('SIGUIENTE entrega el resultado y REPETIR avisa', () => {
    const onsiguiente = vi.fn<(r: ResultadoAjuste) => void>()
    const onrepetir = vi.fn()
    const raiz = montar(Ajustar, { imagen, esquinas: copia(doc), onsiguiente, onrepetir })
    pulsar(boton(raiz, t.siguienteAccesible))
    expect(onsiguiente).toHaveBeenCalledWith({
      esquinas: doc,
      rotacion: 0,
      esquinasRecorte: doc,
      valido: true,
    })
    pulsar(boton(raiz, t.repetirAccesible))
    expect(onrepetir).toHaveBeenCalledOnce()
  })

  it('el selector de cara marca las listas y avisa el cambio', () => {
    const oncara = vi.fn()
    const raiz = montar(Ajustar, {
      imagen,
      esquinas: copia(doc),
      cara: 'frente',
      carasListas: { frente: true, reverso: false },
      oncara,
    })
    const radios = [...raiz.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
      `${t.caras.frente} ${t.caraLista}`,
      t.caras.reverso,
    ])
    pulsar(radios[1])
    expect(oncara).toHaveBeenCalledWith('reverso')
  })

  it('ocupado deshabilita las esquinas y las teclas', () => {
    const raiz = montar(Ajustar, {
      imagen,
      esquinas: copia(doc),
      ocupado: true,
      onsiguiente: vi.fn(),
    })
    expect(asas(raiz).every((a) => a.disabled)).toBe(true)
    expect(boton(raiz, t.girarAccesible).disabled).toBe(true)
    expect(boton(raiz, t.siguienteAccesible).disabled).toBe(true)
  })
})
