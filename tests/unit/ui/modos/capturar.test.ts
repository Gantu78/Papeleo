// @vitest-environment jsdom
import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Esquinas, TipoDocumento } from '../../../../src/core/types'
import Capturar from '../../../../src/ui/modos/capturar/Capturar.svelte'
import { textosCapturar as t } from '../../../../src/ui/modos/capturar/textos'
import type { Camara, Captura, CuadroVideo } from '../../../../src/ui/modos/capturar/tipos'
import { montar, pulsar } from '../montar'

const documentos: TipoDocumento[] = [
  {
    id: 'cedula-co-digital',
    nombre: 'Cédula digital',
    medida: { ancho: 85.6, alto: 54 },
    confirmado: true,
  },
  { id: 'id-2', nombre: 'Tarjeta ID-2', medida: { ancho: 105, alto: 74 }, confirmado: true },
]

const cuadro: CuadroVideo = {
  ancho: 320,
  alto: 180,
  datos: new Uint8ClampedArray(320 * 180 * 4).fill(200),
}
const esquinas: Esquinas = [
  { x: 40, y: 30 },
  { x: 280, y: 30 },
  { x: 280, y: 150 },
  { x: 40, y: 150 },
]

function camaraFalsa(opciones: { disponible?: boolean; error?: string } = {}) {
  const foto = new Blob(['foto'], { type: 'image/jpeg' })
  const camara = {
    disponible: vi.fn(() => opciones.disponible ?? true),
    abrir: vi.fn(async () => {
      if (opciones.error) throw Object.assign(new Error(), { name: opciones.error })
    }),
    tomarFoto: vi.fn(async () => foto),
    leerCuadro: vi.fn(() => cuadro),
    cerrar: vi.fn(),
  } satisfies Camara
  return { camara, foto }
}

const boton = (raiz: Element, etiqueta: string) =>
  raiz.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`)!
const radio = (raiz: Element, etiqueta: string) =>
  raiz.querySelector<HTMLInputElement>(`input[type="radio"][aria-label="${etiqueta}"]`)!
const estado = (raiz: Element) => raiz.querySelector('[role="status"]')!.textContent
const entradas = (raiz: Element) => [
  ...raiz.querySelectorAll<HTMLInputElement>('input[type="file"]'),
]

async function esperar() {
  await vi.advanceTimersByTimeAsync(0)
  flushSync()
}

function elegirArchivos(entrada: HTMLInputElement, archivos: File[]) {
  Object.defineProperty(entrada, 'files', { value: archivos, configurable: true })
  entrada.dispatchEvent(new Event('change', { bubbles: true }))
  flushSync()
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Capturar', () => {
  it('enciende la cámara al montar y la apaga al desmontar', async () => {
    const { camara } = camaraFalsa()
    const raiz = montar(Capturar, { camara, documentos })
    await esperar()
    expect(camara.abrir).toHaveBeenCalledWith(raiz.querySelector('video'))
    expect(raiz.querySelector('video')!.classList.contains('oculto')).toBe(false)
    // El desmontaje lo hace afterEach de montar.ts; aquí se comprueba con visibilidad.
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(camara.cerrar).toHaveBeenCalled()
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await esperar()
    expect(camara.abrir).toHaveBeenCalledTimes(2)
  })

  it('FOTO captura el frente y pasa al reverso', async () => {
    const { camara, foto } = camaraFalsa()
    const oncaptura = vi.fn<(c: Captura) => void>()
    const raiz = montar(Capturar, { camara, documentos, oncaptura })
    await esperar()
    expect(raiz.textContent).toContain(t.caraActual(t.caraFrente, 1))
    pulsar(boton(raiz, t.fotoAccesible('frente')))
    await esperar()
    expect(oncaptura).toHaveBeenCalledWith({
      archivo: foto,
      origen: 'camara',
      modo: 'carne',
      cara: 'frente',
    })
    expect(radio(raiz, t.caraReverso).checked).toBe(true)
    expect(raiz.textContent).toContain(t.caraActual(t.caraReverso, 2))
    expect(estado(raiz)).toBe(t.capturadaAviso(t.caraFrente))
  })

  it('sin cámara en vivo, FOTO abre la cámara del sistema', async () => {
    const { camara } = camaraFalsa({ disponible: false })
    const clic = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    const raiz = montar(Capturar, { camara, documentos })
    await esperar()
    expect(raiz.textContent).toContain(t.errores['no-soportada'])
    expect(camara.abrir).not.toHaveBeenCalled()
    pulsar(boton(raiz, t.fotoAccesible('frente')))
    const sistema = entradas(raiz).find((e) => e.getAttribute('capture') === 'environment')!
    expect(clic.mock.contexts).toContain(sistema)
    clic.mockRestore()
  })

  it('con permiso denegado explica y deja reintentar', async () => {
    const { camara } = camaraFalsa({ error: 'NotAllowedError' })
    const raiz = montar(Capturar, { camara, documentos })
    await esperar()
    expect(raiz.textContent).toContain(t.errores.denegada)
    pulsar(boton(raiz, t.reintentarAccesible))
    await esperar()
    expect(camara.abrir).toHaveBeenCalledTimes(2)
  })

  it('dibuja el borde en vivo y dice DOCUMENTO DETECTADO cuando se estabiliza', async () => {
    const { camara } = camaraFalsa()
    const detectarEnVivo = vi.fn(async () => ({ esquinas, automatica: true }))
    const raiz = montar(Capturar, { camara, documentos, detectarEnVivo, intervalo: 100 })
    await esperar()
    expect(estado(raiz)).toBe(t.buscando)
    await vi.advanceTimersByTimeAsync(100)
    flushSync()
    const svg = raiz.querySelector('svg.superpuesto')!
    expect(svg.getAttribute('viewBox')).toBe('0 0 320 180')
    expect(raiz.querySelector('polygon')!.getAttribute('points')).toBe(
      '40,30 280,30 280,150 40,150',
    )
    expect(raiz.querySelector('polygon')!.classList.contains('estable')).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    flushSync()
    expect(raiz.querySelector('polygon')!.classList.contains('estable')).toBe(true)
    expect(estado(raiz)).toBe(t.detectado)
    expect(raiz.textContent).toContain(t.luzOk)
    expect(detectarEnVivo).toHaveBeenCalledWith(cuadro)
  })

  it('avisa POCA LUZ con un cuadro oscuro', async () => {
    const { camara } = camaraFalsa()
    camara.leerCuadro.mockReturnValue({
      ...cuadro,
      datos: new Uint8ClampedArray(cuadro.datos.length),
    })
    const raiz = montar(Capturar, { camara, documentos, intervalo: 50 })
    await esperar()
    await vi.advanceTimersByTimeAsync(50)
    flushSync()
    expect(raiz.textContent).toContain(t.pocaLuz)
  })

  it('GALERÍA entrega la foto elegida para la cara actual', async () => {
    const { camara } = camaraFalsa()
    const oncaptura = vi.fn<(c: Captura) => void>()
    const raiz = montar(Capturar, { camara, documentos, cara: 'reverso', oncaptura })
    await esperar()
    const archivo = new File(['x'], 'reverso.jpg', { type: 'image/jpeg' })
    const galeria = entradas(raiz).find(
      (e) => e.accept === 'image/*' && !e.hasAttribute('capture'),
    )!
    elegirArchivos(galeria, [archivo])
    expect(oncaptura).toHaveBeenCalledWith({
      archivo,
      origen: 'galeria',
      modo: 'carne',
      cara: 'reverso',
    })
    expect(galeria.value).toBe('')
  })

  it('rechaza archivos que no son imágenes', async () => {
    const { camara } = camaraFalsa()
    const oncaptura = vi.fn()
    const raiz = montar(Capturar, { camara, documentos, oncaptura })
    await esperar()
    const archivos = entradas(raiz).at(-1)!
    elegirArchivos(archivos, [new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })])
    expect(oncaptura).not.toHaveBeenCalled()
    expect(estado(raiz)).toBe(t.archivoNoValido)
  })

  it('en modo documento oculta tipo y cara, y acepta varias páginas', async () => {
    const { camara } = camaraFalsa()
    const oncaptura = vi.fn<(c: Captura) => void>()
    const raiz = montar(Capturar, { camara, documentos, modo: 'documento', paginas: 2, oncaptura })
    await esperar()
    expect(raiz.querySelector('select')).toBeNull()
    expect(radio(raiz, t.caraFrente)).toBeNull()
    expect(raiz.textContent).toContain(t.paginas(2))
    const archivos = entradas(raiz).at(-1)!
    expect(archivos.multiple).toBe(true)
    elegirArchivos(archivos, [
      new File(['1'], 'p1.png', { type: 'image/png' }),
      new File(['2'], 'p2.png', { type: 'image/png' }),
    ])
    expect(oncaptura).toHaveBeenCalledTimes(2)
    expect(oncaptura.mock.calls[0]![0]).toMatchObject({ origen: 'archivos', modo: 'documento' })
    expect(oncaptura.mock.calls[0]![0].cara).toBeUndefined()
  })

  it('el selector de tipo muestra el catálogo y elige el primero por defecto', async () => {
    const { camara } = camaraFalsa()
    const raiz = montar(Capturar, { camara, documentos })
    await esperar()
    const select = raiz.querySelector('select')!
    expect(select.value).toBe('cedula-co-digital')
    expect(select.options[0]!.textContent).toBe('Cédula digital · 85,6×54')
    expect(raiz.querySelector(`label[for="${select.id}"]`)!.textContent).toBe(t.tipoDocumento)
  })

  it('cambiar a DOCUMENTO desde la bandeja', async () => {
    const { camara } = camaraFalsa()
    const raiz = montar(Capturar, { camara, documentos })
    await esperar()
    pulsar(radio(raiz, t.modoDocumentoAccesible))
    expect(raiz.querySelector('select')).toBeNull()
  })
})
