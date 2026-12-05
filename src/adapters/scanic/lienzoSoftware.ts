/**
 * Lienzo 2D mínimo en software, solo con lo que scanic usa para *detectar*
 * bordes (putImageData, drawImage al mismo tamaño, getImageData, clearRect).
 * La imagen debe llegar ya reducida al lado de detección, así scanic no
 * necesita escalar.
 *
 * scanic siempre pasa por un canvas para reducir la imagen y leer sus píxeles.
 * En un worker sin `OffscreenCanvas` (Safari 16.0 a 16.3) no hay canvas, así
 * que se instala este respaldo. También permite probar la detección en Node.
 */
interface ImagenConDatos {
  width: number
  height: number
  data: Uint8ClampedArray
}

function crear(width: number, height: number): ImagenConDatos {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) }
}

class Contexto2DSoftware {
  imageSmoothingEnabled = true
  imageSmoothingQuality = 'medium'
  readonly canvas: LienzoSoftware

  constructor(canvas: LienzoSoftware) {
    this.canvas = canvas
  }

  clearRect(): void {
    this.canvas.imagen.data.fill(0)
  }

  putImageData(img: ImagenConDatos, dx: number, dy: number): void {
    if (
      dx !== 0 ||
      dy !== 0 ||
      img.width !== this.canvas.width ||
      img.height !== this.canvas.height
    ) {
      throw new Error('LienzoSoftware: solo admite putImageData a tamaño completo')
    }
    this.canvas.imagen.data.set(img.data)
  }

  /** drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) con la imagen completa. */
  drawImage(img: LienzoSoftware | ImagenConDatos, ...args: number[]): void {
    const origen = img instanceof LienzoSoftware ? img.imagen : img
    const [dw, dh] =
      args.length >= 8
        ? [args[6]!, args[7]!]
        : args.length >= 4
          ? [args[2]!, args[3]!]
          : [origen.width, origen.height]
    if (
      dw !== this.canvas.width ||
      dh !== this.canvas.height ||
      origen.width !== dw ||
      origen.height !== dh
    ) {
      throw new Error('LienzoSoftware: solo admite dibujar a tamaño completo, sin escalar')
    }
    this.canvas.imagen.data.set(origen.data)
  }

  getImageData(sx: number, sy: number, sw: number, sh: number): ImagenConDatos {
    if (sx !== 0 || sy !== 0 || sw !== this.canvas.width || sh !== this.canvas.height) {
      throw new Error('LienzoSoftware: solo admite getImageData a tamaño completo')
    }
    return { width: sw, height: sh, data: new Uint8ClampedArray(this.canvas.imagen.data) }
  }
}

export class LienzoSoftware {
  imagen: ImagenConDatos
  private contexto: Contexto2DSoftware | null = null

  constructor(width: number, height: number) {
    this.imagen = crear(width, height)
  }

  get width(): number {
    return this.imagen.width
  }
  set width(v: number) {
    this.imagen = crear(v, this.imagen.height)
  }
  get height(): number {
    return this.imagen.height
  }
  set height(v: number) {
    this.imagen = crear(this.imagen.width, v)
  }

  getContext(tipo: string): Contexto2DSoftware | null {
    if (tipo !== '2d') return null
    this.contexto ??= new Contexto2DSoftware(this)
    return this.contexto
  }
}

/**
 * Si el entorno no tiene `OffscreenCanvas` ni `document`, instala el lienzo en
 * software como `OffscreenCanvas` global. Devuelve true si lo instaló.
 */
export function asegurarLienzo(): boolean {
  const g = globalThis as Record<string, unknown>
  if (typeof g.OffscreenCanvas !== 'undefined') return false
  if (typeof g.document !== 'undefined') return false
  g.OffscreenCanvas = LienzoSoftware
  return true
}
