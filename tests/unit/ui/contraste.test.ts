/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** Contraste WCAG 2.2 de los pares de color de los tokens (criterios 1.4.3 y 1.4.11). */
const css = readFileSync(new URL('../../../src/ui/styles/tokens.css', import.meta.url), 'utf8')

function token(nombre: string): string {
  const m = css.match(new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})\\b`))
  if (!m) throw new Error(`Token --${nombre} no encontrado o no es un color #rrggbb`)
  return m[1]!
}

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (claro! + 0.05) / (oscuro! + 0.05)
}

// [texto, fondo, mínimo, qué es]
const pares: [string, string, number, string][] = [
  ['lcd-tinta', 'lcd-oscuro', 4.5, 'texto de la LCD (parte oscura)'],
  ['lcd-tinta', 'lcd-claro', 4.5, 'texto de la LCD (parte clara)'],
  ['tinta-suave', 'carcasa-oscuro', 4.5, 'rótulos serigrafiados'],
  ['tinta', 'tecla-oscuro', 4.5, 'texto de tecla'],
  ['tinta', 'tecla-hundida-oscuro', 4.5, 'texto de tecla hundida'],
  ['placa-etiqueta', 'placa', 4.5, 'rótulo sobre placa'],
  ['placa-texto', 'placa', 4.5, 'marca sobre placa'],
  ['display-tinta', 'placa', 4.5, 'display ámbar'],
  ['segmento-inactivo', 'placa', 4.5, 'segmento no elegido'],
  ['tinta', 'segmento-activo', 4.5, 'segmento elegido'],
  ['copiar-texto', 'copiar-oscuro', 4.5, 'COPIAR (parte oscura)'],
  ['copiar-texto', 'copiar-claro', 3, 'COPIAR (parte clara, texto grande)'],
  ['borrar-texto', 'borrar-claro', 4.5, 'BORRAR (parte clara)'],
  ['borrar-texto', 'borrar-oscuro', 4.5, 'BORRAR (parte oscura)'],
  ['foco', 'carcasa-claro', 3, 'foco sobre carcasa'],
  ['foco', 'carcasa-oscuro', 3, 'foco sobre carcasa (parte oscura)'],
  ['foco', 'tecla-claro', 3, 'foco junto a tecla'],
  ['foco-sobre-oscuro', 'placa', 3, 'foco sobre placa'],
]

describe('contraste de los tokens', () => {
  it.each(pares)('%s sobre %s ≥ %s:1 (%s)', (texto, fondo, minimo) => {
    expect(contraste(token(texto), token(fondo))).toBeGreaterThanOrEqual(minimo)
  })
})
