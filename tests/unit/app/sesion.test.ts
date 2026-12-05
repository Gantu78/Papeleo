// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Esquinas } from '../../../src/core/types'
import { esquinasParaRecorte } from '../../../src/ui/modos/ajustar/geometria'
import type { MotorImagen } from '../../../src/worker/cliente'
import {
  Sesion,
  ajustesParaColor,
  esquinasGiradas,
  type Giro,
} from '../../../src/app/sesion.svelte'

vi.mock('../../../src/adapters/hoja/pixeles', () => ({
  pixelesAJpeg: vi.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })),
}))

const cuadro: Esquinas = [
  { x: 10, y: 10 },
  { x: 90, y: 12 },
  { x: 88, y: 60 },
  { x: 12, y: 58 },
]

function motorFalso() {
  let n = 0
  const motor = {
    cargar: vi.fn(async () => ({ id: `img-${++n}`, ancho: 100, alto: 80 })),
    detectar: vi.fn(async () => ({ esquinas: cuadro, automatica: true, confianza: 0.9 })),
    detectarEnVivo: vi.fn(async () => null),
    recortar: vi.fn(async () => ({ id: `img-${++n}`, ancho: 856, alto: 540 })),
    vistaPrevia: vi.fn(async () => ({ ancho: 2, alto: 2, datos: new Uint8ClampedArray(16) })),
    exportar: vi.fn(async (_id: string, ajustes: { filtro: string }) => ({
      bytes: new Uint8Array([n++, 1, 2]),
      tipo: ajustes.filtro === 'byn' ? ('image/png' as const) : ('image/jpeg' as const),
      ancho: 856,
      alto: 540,
    })),
    liberar: vi.fn(async () => {}),
    cerrar: vi.fn(async () => {}),
  } satisfies MotorImagen
  return motor
}

let urls = 0
beforeEach(() => {
  urls = 0
  URL.createObjectURL = vi.fn(() => `blob:prueba/${++urls}`)
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.clearAllMocks())

describe('esquinasGiradas', () => {
  it('ordena las esquinas igual que la pantalla Ajustar', () => {
    for (const giro of [0, 90, 180, 270] as Giro[]) {
      expect(esquinasGiradas(cuadro, giro)).toEqual(esquinasParaRecorte(cuadro, giro))
    }
  })
})

describe('ajustesParaColor', () => {
  const a = { filtro: 'documento' as const, brillo: 10, contraste: -5 }
  it('COLOR respeta el filtro de Mejorar; GRIS y B/N lo cambian y conservan brillo y contraste', () => {
    expect(ajustesParaColor(a, 'color')).toBe(a)
    expect(ajustesParaColor(a, 'gris')).toEqual({ ...a, filtro: 'gris' })
    expect(ajustesParaColor(a, 'byn')).toEqual({ ...a, filtro: 'byn' })
  })
})

describe('Sesion', () => {
  it('carga una foto con sus bordes detectados y una vista para el editor', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    const foto = await s.cargar(new Blob(['x']))
    expect(foto.esquinas).toEqual(cuadro)
    expect(foto.automatica).toBe(true)
    expect(foto.vista).toMatch(/^blob:/)
    expect(motor.vistaPrevia).toHaveBeenCalledWith('img-1', undefined, 1280)
    expect(s.sinGuardar).toBe(true)
  })

  it('el carné está recortado solo cuando las dos caras lo están', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.ponerCara('frente', await s.cargar(new Blob(['a'])))
    expect(s.recortadas).toBe(false)
    await s.recortar(s.caras.frente!, { ancho: 85.6, alto: 54 })
    expect(s.recortadas).toBe(false)
    s.ponerCara('reverso', await s.cargar(new Blob(['b'])))
    await s.recortar(s.caras.reverso!, { ancho: 85.6, alto: 54 })
    expect(s.recortadas).toBe(true)
  })

  it('no recorta dos veces con lo mismo y vuelve a recortar si cambian esquinas, giro o medida', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.ponerCara('frente', await s.cargar(new Blob(['a'])))
    const foto = s.caras.frente!
    const medida = { ancho: 85.6, alto: 54 }
    const r1 = await s.recortar(foto, medida)
    expect(await s.recortar(foto, medida)).toEqual(r1)
    expect(motor.recortar).toHaveBeenCalledTimes(1)
    expect(motor.recortar).toHaveBeenLastCalledWith('img-1', cuadro, { medida })

    s.ajustar(foto, { esquinas: cuadro, rotacion: 90, automatica: false })
    await s.recortar(foto, medida)
    expect(motor.recortar).toHaveBeenCalledTimes(2)
    expect(motor.recortar).toHaveBeenLastCalledWith('img-1', esquinasParaRecorte(cuadro, 90), {
      medida,
    })
    // El recorte anterior se libera.
    expect(motor.liberar).toHaveBeenCalledWith(r1.id)

    await s.recortar(foto, { ancho: 88, alto: 125 })
    expect(motor.recortar).toHaveBeenCalledTimes(3)
  })

  it('la imagen final se guarda por ajustes, y GRIS/B·N piden otra exportación', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.ponerCara('frente', await s.cargar(new Blob(['a'])))
    const foto = s.caras.frente!
    await s.recortar(foto)
    const a = await s.final(foto)
    expect(await s.final(foto)).toBe(a)
    expect(motor.exportar).toHaveBeenCalledTimes(1)
    const byn = await s.final(foto, 'byn')
    expect(byn.tipo).toBe('image/png')
    expect(motor.exportar).toHaveBeenLastCalledWith(
      foto.recorte!.id,
      { filtro: 'byn', brillo: 0, contraste: 0 },
      0.85,
    )
    s.ajustesCaras.frente = { filtro: 'gris', brillo: 20, contraste: 0 }
    await s.final(foto)
    expect(motor.exportar).toHaveBeenCalledTimes(3)
  })

  it('convierte las hojas con URLs en páginas del PDF, con el modo de color', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.ponerCara('frente', await s.cargar(new Blob(['a'])))
    s.ponerCara('reverso', await s.cargar(new Blob(['b'])))
    for (const f of s.fotos) await s.recortar(f)
    const frente = await s.final(s.caras.frente!)
    const reverso = await s.final(s.caras.reverso!)
    const rect = { x: 10, y: 10, ancho: 85.6, alto: 54 }
    const hoja = {
      papel: { ancho: 215.9, alto: 279.4 },
      imagenes: [
        { rect, url: frente.url },
        { rect: { ...rect, y: 70 }, url: reverso.url },
        { rect: { ...rect, y: 130 } }, // sin imagen: no va al PDF
      ],
      lineasCorte: [{ x1: 0, y1: 5, x2: 215.9, y2: 5 }],
    }
    const [color] = await s.paginasPdf([hoja], 'color')
    expect(color!.imagenes.map((i) => i.datos)).toEqual([frente.datos, reverso.datos])
    expect(color!.lineasCorte).toEqual(hoja.lineasCorte)

    const [gris] = await s.paginasPdf([hoja], 'gris')
    expect(gris!.imagenes[0]!.datos).not.toBe(frente.datos)
    expect(motor.exportar).toHaveBeenLastCalledWith(
      s.caras.reverso!.recorte!.id,
      { filtro: 'gris', brillo: 0, contraste: 0 },
      0.85,
    )
  })

  it('en modo documento todas las páginas usan los mismos ajustes', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.cambiarTipo('documento')
    s.agregarPagina(await s.cargar(new Blob(['1'])))
    s.agregarPagina(await s.cargar(new Blob(['2'])))
    s.ajustesDocumento = { filtro: 'byn', brillo: 0, contraste: 30 }
    expect(s.ajustesDe(s.paginas[1]!)).toEqual(s.ajustesDocumento)
    s.quitarPagina(0)
    expect(s.paginas).toHaveLength(1)
    expect(motor.liberar).toHaveBeenCalledWith('img-1')
  })

  it('borrar todo suelta las URLs, vacía el trabajo y apaga el worker', async () => {
    const motor = motorFalso()
    const s = new Sesion(() => motor)
    s.ponerCara('frente', await s.cargar(new Blob(['a'])))
    await s.recortar(s.caras.frente!)
    await s.final(s.caras.frente!)
    await s.borrarTodo()
    expect(s.fotos).toEqual([])
    expect(s.sinGuardar).toBe(false)
    expect(motor.cerrar).toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})
