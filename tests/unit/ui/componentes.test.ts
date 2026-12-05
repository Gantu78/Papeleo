// @vitest-environment jsdom
import { createRawSnippet, flushSync } from 'svelte'
import { describe, expect, it, vi } from 'vitest'
import Bandeja from '../../../src/ui/components/Bandeja.svelte'
import Boton from '../../../src/ui/components/Boton.svelte'
import Display from '../../../src/ui/components/Display.svelte'
import Interruptor from '../../../src/ui/components/Interruptor.svelte'
import Led from '../../../src/ui/components/Led.svelte'
import PantallaLCD from '../../../src/ui/components/PantallaLCD.svelte'
import { montar, pulsar } from './montar'

const texto = (t: string) => createRawSnippet(() => ({ render: () => `<span>${t}</span>` }))

describe('Boton', () => {
  it('es un button nativo de tipo button y llama a onclick', () => {
    const onclick = vi.fn()
    const raiz = montar(Boton, { children: texto('COPIAR'), variante: 'copiar', onclick })
    const boton = raiz.querySelector('button')!
    expect(boton.type).toBe('button')
    expect(boton.textContent).toContain('COPIAR')
    expect(boton.classList.contains('copiar')).toBe(true)
    expect(boton.hasAttribute('aria-pressed')).toBe(false)
    pulsar(boton)
    expect(onclick).toHaveBeenCalledOnce()
  })

  it('como tecla con enclavamiento expone aria-pressed y enciende el LED', () => {
    const raiz = montar(Boton, { children: texto('MAQUET.'), pulsado: true, led: true })
    const boton = raiz.querySelector('button')!
    expect(boton.getAttribute('aria-pressed')).toBe('true')
    const led = boton.querySelector('.led')!
    expect(led.classList.contains('encendido')).toBe(true)
    expect(led.getAttribute('aria-hidden')).toBe('true')
  })

  it('pasa aria-label y disabled al button', () => {
    const onclick = vi.fn()
    const raiz = montar(Boton, {
      children: texto('+'),
      'aria-label': 'Aumentar escala 10 %',
      disabled: true,
      onclick,
    })
    const boton = raiz.querySelector('button')!
    expect(boton.getAttribute('aria-label')).toBe('Aumentar escala 10 %')
    expect(boton.disabled).toBe(true)
    pulsar(boton)
    expect(onclick).not.toHaveBeenCalled()
  })
})

describe('Interruptor', () => {
  it('es un switch que alterna aria-checked y avisa el cambio', () => {
    const onchange = vi.fn()
    const raiz = montar(Interruptor, { etiqueta: 'CORTE', activo: true, onchange })
    const sw = raiz.querySelector('[role="switch"]')!
    expect(sw.tagName).toBe('BUTTON')
    expect(sw.getAttribute('aria-checked')).toBe('true')
    expect(sw.textContent).toContain('CORTE')
    pulsar(sw)
    expect(sw.getAttribute('aria-checked')).toBe('false')
    expect(sw.querySelector('.led')!.classList.contains('encendido')).toBe(false)
    expect(onchange).toHaveBeenLastCalledWith(false)
  })

  it('enlaza la descripción con aria-describedby', () => {
    const raiz = montar(Interruptor, { etiqueta: 'CORTE', descripcion: 'Líneas de corte' })
    const sw = raiz.querySelector('[role="switch"]')!
    const id = sw.getAttribute('aria-describedby')!
    expect(raiz.querySelector(`[id="${id}"]`)!.textContent).toBe('Líneas de corte')
  })
})

describe('Led', () => {
  it('es decorativo sin etiqueta y una imagen con nombre si la tiene', () => {
    const raiz = montar(Led, { encendido: true, color: 'verde', etiqueta: 'Listo' })
    const led = raiz.querySelector('.led')!
    expect(led.getAttribute('role')).toBe('img')
    expect(led.getAttribute('aria-label')).toBe('Listo')
    expect(led.hasAttribute('aria-hidden')).toBe(false)
    expect(led.classList.contains('verde')).toBe(true)
  })

  it('solo parpadea si está encendido', () => {
    const raiz = montar(Led, { encendido: false, parpadea: true })
    expect(raiz.querySelector('.led')!.classList.contains('parpadea')).toBe(false)
  })
})

describe('Display', () => {
  it('muestra el valor en un output con nombre y segmentos apagados ocultos', () => {
    const raiz = montar(Display, { etiqueta: 'ESCALA', valor: 150, unidad: '%' })
    const output = raiz.querySelector('output')!
    const etiqueta = raiz.querySelector(`[id="${output.getAttribute('aria-labelledby')}"]`)!
    expect(etiqueta.textContent).toBe('ESCALA')
    expect(output.getAttribute('aria-live')).toBe('polite')
    expect(raiz.querySelector('.valor')!.textContent).toBe('150%')
    const fantasma = raiz.querySelector('.fantasma')!
    expect(fantasma.getAttribute('aria-hidden')).toBe('true')
    expect(fantasma.textContent).toBe('8888')
  })

  it('ofrece la unidad completa a lectores de pantalla', () => {
    const raiz = montar(Display, {
      etiqueta: 'ESCALA',
      valor: 100,
      unidad: '%',
      unidadAccesible: 'por ciento',
      anunciar: false,
    })
    expect(raiz.querySelector('.solo-lector')!.textContent).toBe('100 por ciento')
    expect(raiz.querySelector('.valor')!.getAttribute('aria-hidden')).toBe('true')
    expect(raiz.querySelector('output')!.getAttribute('aria-live')).toBe('off')
  })
})

describe('PantallaLCD', () => {
  it('es una región con nombre y pinta encabezado, contenido y pie', () => {
    const raiz = montar(PantallaLCD, {
      etiqueta: 'Vista previa',
      anunciar: true,
      encabezado: texto('HOJA A4'),
      children: texto('FRENTE'),
      pie: texto('CABE'),
    })
    const region = raiz.querySelector('section')!
    expect(region.getAttribute('aria-label')).toBe('Vista previa')
    expect(region.querySelector('[aria-live="polite"]')).not.toBeNull()
    expect(region.textContent).toMatch(/HOJA A4.*FRENTE.*CABE/s)
  })
})

describe('Bandeja', () => {
  const papeles = [
    { valor: 'a4', etiqueta: 'A4' },
    { valor: 'carta', etiqueta: 'CARTA' },
    { valor: 'oficio', etiqueta: 'OFICIO', etiquetaAccesible: 'Oficio 21,6 × 33 cm' },
  ] as const

  it('agrupa radios nativos en un fieldset con leyenda', () => {
    const raiz = montar(Bandeja, { etiqueta: 'BANDEJA DE PAPEL', opciones: papeles, valor: 'a4' })
    const fieldset = raiz.querySelector('fieldset')!
    expect(fieldset.querySelector('legend')!.textContent).toBe('BANDEJA DE PAPEL')
    const radios = [...fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios).toHaveLength(3)
    expect(new Set(radios.map((r) => r.name)).size).toBe(1)
    expect(radios.map((r) => r.checked)).toEqual([true, false, false])
    expect(radios[0]!.getAttribute('aria-label')).toBe('A4')
    expect(radios[2]!.getAttribute('aria-label')).toBe('Oficio 21,6 × 33 cm')
    // La cara visible no se lee dos veces.
    expect(fieldset.querySelector('.cara')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('cambia de opción y avisa con el valor', () => {
    const onchange = vi.fn()
    const raiz = montar(Bandeja, {
      etiqueta: 'MODO DE COLOR',
      variante: 'teclas',
      opciones: papeles,
      valor: 'a4',
      onchange,
    })
    const radios = raiz.querySelectorAll<HTMLInputElement>('input')
    pulsar(radios[1])
    expect(onchange).toHaveBeenCalledWith('carta')
    expect(radios[1]!.checked).toBe(true)
    const leds = raiz.querySelectorAll('.led')
    expect([...leds].map((l) => l.classList.contains('encendido'))).toEqual([false, true, false])
  })

  it('dos bandejas no comparten el nombre del grupo', () => {
    const a = montar(Bandeja, { etiqueta: 'A', opciones: papeles, valor: 'a4' })
    const b = montar(Bandeja, { etiqueta: 'B', opciones: papeles, valor: 'a4' })
    flushSync()
    expect(a.querySelector('input')!.name).not.toBe(b.querySelector('input')!.name)
  })

  it('puede ocultar la leyenda a la vista sin quitarla a lectores', () => {
    const raiz = montar(Bandeja, {
      etiqueta: 'MODO',
      ocultarEtiqueta: true,
      opciones: papeles,
    })
    expect(raiz.querySelector('legend')!.classList.contains('solo-lector')).toBe(true)
  })
})
