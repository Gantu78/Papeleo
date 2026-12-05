import { describe, expect, it } from 'vitest'
import papeles from '../../src/core/data/papeles.json'
import documentos from '../../src/core/data/documentos.json'
import type { Papel, TipoDocumento } from '../../src/core/types'
import {
  buscarDocumento,
  buscarPapel,
  DOCUMENTO_POR_DEFECTO,
  ID_PERSONALIZADO,
  listarDocumentos,
  listarPapeles,
  PAPEL_POR_DEFECTO,
  validarCatalogo,
} from '../../src/core/catalogos'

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

  it('la cédula digital está confirmada en 85,6 × 54 mm; la amarilla sigue por medir', () => {
    const lista: TipoDocumento[] = documentos
    const digital = lista.find((d) => d.id === 'cedula-co-digital')
    expect(digital).toMatchObject({ medida: { ancho: 85.6, alto: 54 }, confirmado: true })
    expect(lista.find((d) => d.id === 'cedula-co-amarilla')?.confirmado).toBe(false)
  })
})

describe('acceso a catálogos', () => {
  it('los catálogos del repositorio no tienen errores', () => {
    expect(validarCatalogo(listarPapeles())).toEqual([])
    expect(validarCatalogo(listarDocumentos())).toEqual([])
  })

  it('el papel y el documento por defecto existen', () => {
    expect(buscarPapel(PAPEL_POR_DEFECTO)?.nombre).toBe('Carta')
    expect(buscarDocumento(DOCUMENTO_POR_DEFECTO)?.medida).toEqual({ ancho: 85.6, alto: 54 })
  })

  it('Oficio colombiano mide 21,6 × 33 cm y Legal es otro papel', () => {
    expect(buscarPapel('oficio')?.medida).toEqual({ ancho: 216, alto: 330 })
    expect(buscarPapel('legal')?.medida).toEqual({ ancho: 215.9, alto: 355.6 })
  })

  it('incluye A4 y Carta con sus medidas ISO y ANSI', () => {
    expect(buscarPapel('a4')?.medida).toEqual({ ancho: 210, alto: 297 })
    expect(buscarPapel('carta')?.medida).toEqual({ ancho: 215.9, alto: 279.4 })
  })

  it('devuelve undefined para ids que no existen', () => {
    expect(buscarPapel('no-existe')).toBeUndefined()
    expect(buscarDocumento('no-existe')).toBeUndefined()
  })

  it('ningún elemento usa el id reservado de la medida personalizada', () => {
    expect(buscarDocumento(ID_PERSONALIZADO)).toBeUndefined()
  })

  it('validarCatalogo detecta ids repetidos, vacíos, reservados y medidas rotas', () => {
    const errores = validarCatalogo([
      { id: 'a', nombre: 'A', medida: { ancho: 1, alto: 1 } },
      { id: 'a', nombre: 'A2', medida: { ancho: 1, alto: 1 } },
      { id: '', nombre: 'Sin id', medida: { ancho: 1, alto: 1 } },
      { id: ID_PERSONALIZADO, nombre: 'P', medida: { ancho: 1, alto: 1 } },
      { id: 'b', nombre: 'B', medida: { ancho: 0, alto: 1 } },
    ])
    expect(errores).toHaveLength(4)
    expect(errores.join('\n')).toMatch(/repetido/)
    expect(errores.join('\n')).toMatch(/vacío/)
    expect(errores.join('\n')).toMatch(/reservado/)
    expect(errores.join('\n')).toMatch(/medida/)
  })
})
