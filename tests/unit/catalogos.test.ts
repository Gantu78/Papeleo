import { describe, expect, it } from 'vitest'
import papeles from '../../src/core/data/papeles.json'
import documentos from '../../src/core/data/documentos.json'
import type { Papel, TipoDocumento } from '../../src/core/types'

describe('catálogos', () => {
  it('trae 10 tamaños de papel con ids únicos y medidas positivas', () => {
    const lista: Papel[] = papeles
    expect(lista).toHaveLength(10)
    expect(new Set(lista.map((p) => p.id)).size).toBe(lista.length)
    for (const p of lista) {
      expect(p.medida.ancho).toBeGreaterThan(0)
      expect(p.medida.alto).toBeGreaterThan(p.medida.ancho)
    }
  })

  it('las cédulas colombianas siguen marcadas como por confirmar', () => {
    const lista: TipoDocumento[] = documentos
    const cedulas = lista.filter((d) => d.id.startsWith('cedula-co'))
    expect(cedulas.length).toBeGreaterThan(0)
    expect(cedulas.every((d) => !d.confirmado)).toBe(true)
  })
})
