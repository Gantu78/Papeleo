// @vitest-environment jsdom
import { flushSync } from 'svelte'
import { describe, expect, it, vi } from 'vitest'
import { listarDocumentos, listarPapeles } from '../../../../src/core'
import Maquetar from '../../../../src/ui/modos/maquetar/Maquetar.svelte'
import { AJUSTES_POR_DEFECTO } from '../../../../src/ui/modos/maquetar/ajustes'
import type { AjustesMaquetar } from '../../../../src/ui/modos/maquetar/tipos'
import { montar, pulsar } from '../montar'

const base = { papeles: listarPapeles(), documentos: listarDocumentos() }
const con = (p: Partial<AjustesMaquetar> = {}) => ({ ...AJUSTES_POR_DEFECTO, ...p })

const boton = (raiz: Element, texto: string) =>
  [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto)
const porEtiqueta = (raiz: Element, etiqueta: string) =>
  raiz.querySelector<HTMLElement>(`[aria-label="${etiqueta}"]`)
const radio = (raiz: Element, etiqueta: string) =>
  raiz.querySelector<HTMLInputElement>(`input[type="radio"][aria-label="${etiqueta}"]`)

function elegir(input: HTMLInputElement | null) {
  if (!input) throw new Error('radio no encontrado')
  input.checked = true
  input.dispatchEvent(new Event('change', { bubbles: true }))
  flushSync()
}

describe('Maquetar', () => {
  it('muestra la vista previa con frente y reverso, la escala y «cabe»', () => {
    const raiz = montar(Maquetar, { ...base, ajustes: con({ escala: 1.5 }) })
    const svg = raiz.querySelector('svg[role="img"]')!
    expect(svg.getAttribute('viewBox')).toBe('0 0 215.9 279.4')
    expect(svg.getAttribute('aria-label')).toContain('150\u00a0%')
    expect([...svg.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      'FRENTE',
      'REVERSO',
    ])
    expect(raiz.querySelectorAll('line.corte').length).toBeGreaterThan(0)
    expect(raiz.querySelector('output')!.textContent).toContain('150 por ciento')
    expect(raiz.textContent).toContain('12,84 × 8,10 CM')
    expect(raiz.textContent).toContain('CABE ✓')
    expect(boton(raiz, 'COPIAR')!.disabled).toBe(false)
  })

  it('dibuja las imágenes recibidas en lugar de los rótulos', () => {
    const raiz = montar(Maquetar, { ...base, frente: 'data:f', reverso: 'data:r' })
    const imagenes = raiz.querySelectorAll('image')
    expect([...imagenes].map((i) => i.getAttribute('href'))).toEqual(['data:f', 'data:r'])
    expect(raiz.querySelector('svg text')).toBeNull()
  })

  it('+ y − cambian la escala de 10 en 10 y avisan con la disposición', () => {
    const oncambio = vi.fn()
    const raiz = montar(Maquetar, { ...base, ajustes: con({ escala: 1.5 }), oncambio })
    pulsar(porEtiqueta(raiz, 'Aumentar escala 10\u00a0%'))
    const [ajustes, disposicion] = oncambio.mock.lastCall!
    expect(ajustes.escala).toBeCloseTo(1.6)
    expect(disposicion.escala).toBeCloseTo(1.6)
    pulsar(porEtiqueta(raiz, 'Reducir escala 10\u00a0%'))
    pulsar(porEtiqueta(raiz, 'Reducir escala 10\u00a0%'))
    expect(oncambio.mock.lastCall![0].escala).toBeCloseTo(1.4)
    expect(raiz.querySelector('output')!.textContent).toContain('140')
  })

  it('las teclas rápidas fijan 100 % o ajustan a la hoja', () => {
    const oncambio = vi.fn()
    const raiz = montar(Maquetar, { ...base, ajustes: con({ escala: 1.5 }), oncambio })
    elegir(radio(raiz, '100%'))
    expect(oncambio.mock.lastCall![0].escala).toBe(1)
    elegir(radio(raiz, 'Ajustar a la hoja'))
    const [ajustes, disposicion] = oncambio.mock.lastCall!
    expect(ajustes.escala).toBe('ajustar')
    expect(disposicion.escala).toBeGreaterThan(1)
    expect(raiz.textContent).toContain('AJUST.')
  })

  it('cambia el papel desde la bandeja', () => {
    const raiz = montar(Maquetar, { ...base })
    elegir(radio(raiz, 'Oficio'))
    expect(raiz.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 216 330')
    expect(raiz.textContent).toContain('HOJA OFICIO')
  })

  it('el modo de color aplica un filtro a las imágenes', () => {
    const raiz = montar(Maquetar, { ...base, frente: 'data:f' })
    expect(raiz.querySelector('image')!.getAttribute('filter')).toBeNull()
    elegir(radio(raiz, 'Blanco y negro'))
    expect(raiz.querySelector('image')!.getAttribute('filter')).toMatch(/^url\(#.+-byn\)$/)
  })

  it('el interruptor CORTE quita las líneas de corte', () => {
    const raiz = montar(Maquetar, { ...base })
    pulsar(raiz.querySelector('[role="switch"]'))
    expect(raiz.querySelectorAll('line.corte')).toHaveLength(0)
  })

  it('si no cabe, avisa, ofrece la escala máxima y deshabilita COPIAR', () => {
    const oncopiar = vi.fn()
    const raiz = montar(Maquetar, { ...base, ajustes: con({ escala: 4 }), oncopiar })
    expect(raiz.textContent).toContain('NO CABE')
    const aviso = raiz.querySelector('[role="status"]')!
    expect(aviso.textContent).toContain('no cabe en la hoja')
    const copiar = boton(raiz, 'COPIAR')!
    expect(copiar.disabled).toBe(true)
    expect(copiar.getAttribute('aria-describedby')).toBe(aviso.id)
    const usar = [...aviso.querySelectorAll('button')].find((b) =>
      b.textContent?.trim().startsWith('USAR'),
    )!
    pulsar(usar)
    expect(raiz.textContent).toContain('CABE ✓')
    pulsar(boton(raiz, 'COPIAR'))
    expect(oncopiar).toHaveBeenCalledOnce()
  })

  it('COPIAR entrega ajustes, disposición y la hoja con las URLs', () => {
    const oncopiar = vi.fn()
    const raiz = montar(Maquetar, { ...base, frente: 'blob:f', reverso: 'blob:r', oncopiar })
    pulsar(boton(raiz, 'COPIAR'))
    const { ajustes, disposicion, hoja } = oncopiar.mock.lastCall![0]
    expect(ajustes.papelId).toBe('carta')
    expect(disposicion.juegos).toHaveLength(1)
    expect(hoja.imagenes.map((i: { url: string }) => i.url)).toEqual(['blob:f', 'blob:r'])
  })

  it('ocupado deshabilita COPIAR', () => {
    const raiz = montar(Maquetar, { ...base, ocupado: true })
    expect(boton(raiz, 'COPIAR')!.disabled).toBe(true)
  })

  it('medida personalizada: parte del documento actual y valida el rango', () => {
    const oncambio = vi.fn()
    const raiz = montar(Maquetar, { ...base, oncambio })
    const select = raiz.querySelector<HTMLSelectElement>('select')!
    select.value = 'personalizado'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    flushSync()
    expect(oncambio.mock.lastCall![0].medidaPersonalizada).toEqual({ ancho: 85.6, alto: 54 })
    const [ancho] = raiz.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]')
    ancho!.value = '5'
    ancho!.dispatchEvent(new Event('input', { bubbles: true }))
    ancho!.dispatchEvent(new Event('change', { bubbles: true }))
    flushSync()
    expect(oncambio.mock.lastCall![1]).toBeNull()
    expect(ancho!.getAttribute('aria-invalid')).toBe('true')
    expect(boton(raiz, 'COPIAR')!.disabled).toBe(true)
    ancho!.value = '100,5'
    ancho!.dispatchEvent(new Event('input', { bubbles: true }))
    ancho!.dispatchEvent(new Event('change', { bubbles: true }))
    flushSync()
    expect(oncambio.mock.lastCall![0].medidaPersonalizada).toEqual({ ancho: 100.5, alto: 54 })
  })

  it('COMPARTIR y BORRAR TODO solo aparecen si hay manejador', () => {
    expect(boton(montar(Maquetar, { ...base }), 'BORRAR TODO')).toBeUndefined()
    const onborrartodo = vi.fn()
    const raiz = montar(Maquetar, { ...base, onborrartodo })
    pulsar(boton(raiz, 'BORRAR TODO'))
    expect(onborrartodo).toHaveBeenCalledOnce()
  })
})
