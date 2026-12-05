import { describe, expect, it } from 'vitest'
import { quitarMetadatosJpeg } from '../../../src/adapters/pdf'
import { fixture } from './pdfAyuda'

const latin1 = (b: Uint8Array) => new TextDecoder('latin1').decode(b)

describe('quitarMetadatosJpeg', () => {
  const original = fixture('rojo-con-exif.jpg')

  it('el fixture sí trae EXIF y comentario', () => {
    expect(latin1(original)).toContain('CamaraEspia')
    expect(latin1(original)).toContain('comentario privado')
  })

  it('quita EXIF y comentarios y conserva JFIF y los datos de imagen', () => {
    const limpio = quitarMetadatosJpeg(original)
    const t = latin1(limpio)
    expect(t).not.toContain('Exif')
    expect(t).not.toContain('CamaraEspia')
    expect(t).not.toContain('comentario privado')
    expect(t).toContain('JFIF')
    expect([limpio[0], limpio[1]]).toEqual([0xff, 0xd8])
    expect([limpio.at(-2), limpio.at(-1)]).toEqual([0xff, 0xd9])
    // Los datos comprimidos (desde SOS) quedan intactos.
    const sos = (b: Uint8Array) => b.findIndex((v, i) => v === 0xff && b[i + 1] === 0xda)
    expect(limpio.subarray(sos(limpio))).toEqual(original.subarray(sos(original)))
  })

  it('es idempotente', () => {
    const una = quitarMetadatosJpeg(original)
    expect(quitarMetadatosJpeg(una)).toEqual(una)
  })

  it('rechaza lo que no es JPEG', () => {
    expect(() => quitarMetadatosJpeg(fixture('azul.png'))).toThrow()
    expect(() =>
      quitarMetadatosJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])),
    ).toThrow()
  })
})
