// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearCamaraNavegador } from '../../../src/adapters/camara'
import { clasificarErrorCamara } from '../../../src/ui/modos/capturar/analisis'

const error = (name: string) => Object.assign(new Error(name), { name })

function flujoFalso() {
  const pista = { stop: vi.fn() }
  return {
    pista,
    flujo: { getTracks: () => [pista], getVideoTracks: () => [pista] } as unknown as MediaStream,
  }
}

function videoFalso() {
  const video = document.createElement('video')
  const play = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(video, 'play', { value: play })
  return { video, play }
}

function ponerMediaDevices(getUserMedia: unknown) {
  Object.defineProperty(navigator, 'mediaDevices', {
    value: getUserMedia ? { getUserMedia } : undefined,
    configurable: true,
  })
}

afterEach(() => {
  ponerMediaDevices(undefined)
  vi.unstubAllGlobals()
})

describe('clasificarErrorCamara', () => {
  it.each([
    ['NotAllowedError', 'denegada'],
    ['SecurityError', 'denegada'],
    ['NotFoundError', 'sin-camara'],
    ['OverconstrainedError', 'sin-camara'],
    ['NotReadableError', 'ocupada'],
    ['TypeError', 'no-soportada'],
    ['Otro', 'desconocido'],
  ])('%s → %s', (nombre, motivo) => {
    expect(clasificarErrorCamara(error(nombre))).toBe(motivo)
  })

  it('tolera valores raros', () => {
    expect(clasificarErrorCamara(null)).toBe('desconocido')
    expect(clasificarErrorCamara('x')).toBe('desconocido')
  })
})

describe('crearCamaraNavegador', () => {
  it('no está disponible sin mediaDevices', () => {
    ponerMediaDevices(undefined)
    expect(crearCamaraNavegador().disponible()).toBe(false)
  })

  it('abre la cámara trasera, reproduce en línea y la apaga al cerrar', async () => {
    const { flujo, pista } = flujoFalso()
    const gum = vi.fn().mockResolvedValue(flujo)
    ponerMediaDevices(gum)
    const camara = crearCamaraNavegador()
    expect(camara.disponible()).toBe(true)
    const { video, play } = videoFalso()
    await camara.abrir(video)
    expect(gum).toHaveBeenCalledOnce()
    const pedido = gum.mock.calls[0]![0] as MediaStreamConstraints
    expect(pedido.audio).toBe(false)
    expect((pedido.video as MediaTrackConstraints).facingMode).toEqual({ ideal: 'environment' })
    expect(video.srcObject).toBe(flujo)
    expect(video.muted).toBe(true)
    expect(video.hasAttribute('playsinline')).toBe(true)
    expect(play).toHaveBeenCalled()
    camara.cerrar()
    expect(pista.stop).toHaveBeenCalled()
  })

  it('reintenta sin restricciones si el equipo las rechaza', async () => {
    const { flujo } = flujoFalso()
    const gum = vi
      .fn()
      .mockRejectedValueOnce(error('OverconstrainedError'))
      .mockResolvedValueOnce(flujo)
    ponerMediaDevices(gum)
    await crearCamaraNavegador().abrir(videoFalso().video)
    expect(gum).toHaveBeenCalledTimes(2)
    expect(gum.mock.calls[1]![0]).toEqual({ audio: false, video: true })
  })

  it('propaga el permiso denegado', async () => {
    ponerMediaDevices(vi.fn().mockRejectedValue(error('NotAllowedError')))
    await expect(crearCamaraNavegador().abrir(videoFalso().video)).rejects.toMatchObject({
      name: 'NotAllowedError',
    })
  })

  it('usa ImageCapture para la foto cuando existe', async () => {
    const { flujo } = flujoFalso()
    ponerMediaDevices(vi.fn().mockResolvedValue(flujo))
    const foto = new Blob(['x'], { type: 'image/jpeg' })
    const takePhoto = vi.fn().mockResolvedValue(foto)
    vi.stubGlobal(
      'ImageCapture',
      vi.fn(function () {
        return { takePhoto }
      }),
    )
    const camara = crearCamaraNavegador()
    const { video } = videoFalso()
    await camara.abrir(video)
    await expect(camara.tomarFoto(video)).resolves.toBe(foto)
  })

  it('leerCuadro devuelve null mientras el video no tiene imagen', () => {
    const camara = crearCamaraNavegador()
    expect(camara.leerCuadro(document.createElement('video'), 320)).toBeNull()
  })
})
