// @vitest-environment jsdom
import { flushSync } from 'svelte'
import { describe, expect, it, vi } from 'vitest'
import Copiar from '../../../../src/ui/modos/copiar/Copiar.svelte'
import type { VistaHoja } from '../../../../src/ui/modos/maquetar/tipos'
import { montar, pulsar } from '../montar'

const carta = { ancho: 215.9, alto: 279.4 }
const hoja = (etiqueta: string): VistaHoja => ({
  papel: carta,
  imagenes: [{ rect: { x: 10, y: 10, ancho: 80, alto: 50 }, etiqueta }],
  lineasCorte: [],
})
const base = {
  hojas: [hoja('FRENTE')],
  resumen: { papel: 'Carta', escala: 150, modoColor: 'gris' as const, bytes: 420_000 },
}
const boton = (raiz: Element, texto: string) =>
  [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto)

describe('Copiar', () => {
  it('muestra la hoja, el resumen y el aviso de tamaño real', () => {
    const raiz = montar(Copiar, base)
    expect(raiz.textContent).toContain('LISTO PARA COPIAR')
    expect(raiz.textContent).toContain('1 HOJA')
    expect(raiz.textContent).toContain('CARTA · 150\u00a0% · GRIS · 410 KB')
    expect(raiz.textContent).toContain('Tamaño real')
    expect(raiz.querySelector('svg[role="img"]')).not.toBeNull()
    expect(raiz.querySelector('[aria-label="Hoja anterior"]')).toBeNull()
  })

  it('cada salida llama a su evento', () => {
    const eventos = {
      ondescargarpdf: vi.fn(),
      onimprimir: vi.fn(),
      oncompartir: vi.fn(),
      ondescargarjpg: vi.fn(),
      onnuevacopia: vi.fn(),
    }
    const raiz = montar(Copiar, { ...base, ...eventos })
    pulsar(boton(raiz, 'DESCARGAR PDF'))
    pulsar(boton(raiz, 'IMPRIMIR'))
    pulsar(boton(raiz, 'COMPARTIR'))
    pulsar(boton(raiz, 'GUARDAR JPG'))
    pulsar(boton(raiz, 'NUEVA COPIA'))
    for (const f of Object.values(eventos)) expect(f).toHaveBeenCalledOnce()
  })

  it('ocupado deshabilita las salidas y muestra GENERANDO', () => {
    const raiz = montar(Copiar, { ...base, ocupado: 'pdf' })
    expect(raiz.textContent).toContain('GENERANDO')
    for (const t of ['DESCARGAR PDF', 'IMPRIMIR', 'COMPARTIR', 'GUARDAR JPG']) {
      expect(boton(raiz, t)!.disabled).toBe(true)
    }
  })

  it('muestra el error de la acción que falló', () => {
    const raiz = montar(Copiar, { ...base, error: 'compartir' })
    expect(raiz.querySelector('[role="alert"]')!.textContent).toContain('No se pudo compartir')
  })

  it('avisa si el navegador no comparte archivos', () => {
    const raiz = montar(Copiar, { ...base, compartirDisponible: false })
    const compartir = boton(raiz, 'COMPARTIR')!
    const nota = raiz.querySelector(`#${CSS.escape(compartir.getAttribute('aria-describedby')!)}`)
    expect(nota!.textContent).toContain('se descargará el PDF')
  })

  it('BORRAR TODO pide una segunda pulsación y la confirmación caduca', () => {
    vi.useFakeTimers()
    try {
      const onborrartodo = vi.fn()
      const raiz = montar(Copiar, { ...base, onborrartodo, esperaConfirmar: 1000 })
      pulsar(boton(raiz, 'BORRAR TODO'))
      expect(onborrartodo).not.toHaveBeenCalled()
      expect(boton(raiz, '¿SEGURO? PULSA OTRA VEZ')).toBeDefined()
      vi.advanceTimersByTime(1100)
      flushSync()
      pulsar(boton(raiz, 'BORRAR TODO'))
      expect(onborrartodo).not.toHaveBeenCalled()
      pulsar(boton(raiz, '¿SEGURO? PULSA OTRA VEZ'))
      expect(onborrartodo).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('varias hojas: pasa de una a otra', () => {
    const raiz = montar(Copiar, {
      ...base,
      hojas: [hoja('PÁGINA 1'), hoja('PÁGINA 2'), hoja('PÁGINA 3')],
      resumen: { papel: 'A4' },
      tamanoReal: false,
    })
    expect(raiz.textContent).toContain('3 HOJAS')
    expect(raiz.textContent).not.toContain('Tamaño real')
    const anterior = raiz.querySelector<HTMLButtonElement>('[aria-label="Hoja anterior"]')!
    const siguiente = raiz.querySelector<HTMLButtonElement>('[aria-label="Hoja siguiente"]')!
    expect(anterior.disabled).toBe(true)
    expect(raiz.querySelector('svg text')!.textContent).toBe('PÁGINA 1')
    pulsar(siguiente)
    pulsar(siguiente)
    expect(raiz.querySelector('svg text')!.textContent).toBe('PÁGINA 3')
    expect(raiz.textContent).toContain('Hoja 3 de 3')
    expect(siguiente.disabled).toBe(true)
  })
})
