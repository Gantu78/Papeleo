/**
 * Filtros de mejora: Original, Documento, Gris y Blanco y negro, con brillo y
 * contraste. Funciones puras sobre píxeles RGBA; se prueban en Node.
 *
 * Memoria: cada filtro hace una sola copia de salida y, como mucho, buffers
 * auxiliares de un byte por píxel o una rejilla pequeña. Nada de imágenes
 * intermedias RGBA a tamaño completo.
 */
import type { AjustesFiltro, Pixeles } from './contrato'

/** Tabla de 256 valores para brillo y contraste. */
export function tablaBrilloContraste(brillo: number, contraste: number): Uint8ClampedArray {
  const b = limitar(brillo, -100, 100)
  const c = limitar(contraste, -100, 100)
  // Contraste: factor entre 1/3 y 3 alrededor del gris medio.
  const factor = Math.pow(3, c / 100)
  const desplazamiento = b * 1.28
  const tabla = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) {
    tabla[v] = (v - 127.5) * factor + 127.5 + desplazamiento
  }
  return tabla
}

/** Aplica los ajustes y devuelve una imagen nueva (el origen no se toca). */
export function aplicarFiltro(origen: Pixeles, ajustes: AjustesFiltro): Pixeles {
  const tabla = tablaBrilloContraste(ajustes.brillo, ajustes.contraste)
  switch (ajustes.filtro) {
    case 'original':
      return porCanal(origen, tabla)
    case 'gris':
      return gris(origen, tabla)
    case 'documento':
      return documento(origen, tabla)
    case 'byn':
      return blancoYNegro(origen, tabla)
  }
}

function porCanal(origen: Pixeles, tabla: Uint8ClampedArray): Pixeles {
  const src = origen.datos
  const dst = new Uint8ClampedArray(src.length)
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = tabla[src[i]!]!
    dst[i + 1] = tabla[src[i + 1]!]!
    dst[i + 2] = tabla[src[i + 2]!]!
    dst[i + 3] = 255
  }
  return { ancho: origen.ancho, alto: origen.alto, datos: dst }
}

/** Luminancia aproximada (Rec. 601) en enteros: rápida y suficiente. */
function luma(r: number, g: number, b: number): number {
  return (77 * r + 150 * g + 29 * b) >> 8
}

function gris(origen: Pixeles, tabla: Uint8ClampedArray): Pixeles {
  const src = origen.datos
  const dst = new Uint8ClampedArray(src.length)
  for (let i = 0; i < src.length; i += 4) {
    const v = tabla[luma(src[i]!, src[i + 1]!, src[i + 2]!)]!
    dst[i] = v
    dst[i + 1] = v
    dst[i + 2] = v
    dst[i + 3] = 255
  }
  return { ancho: origen.ancho, alto: origen.alto, datos: dst }
}

/**
 * Estima el color del papel en cada zona de la imagen (la iluminación).
 *
 * Divide la imagen en una rejilla de bloques, toma en cada uno un percentil
 * alto de la luminancia (el papel suele ser lo más claro), suaviza la rejilla y
 * la interpola de forma bilineal. Devuelve una función `fondo(x, y)` barata.
 */
export function estimarFondo(origen: Pixeles): {
  fondoFila: (y: number, fila: Float32Array) => void
} {
  const { ancho, alto, datos } = origen
  const lado = Math.max(8, Math.round(Math.max(ancho, alto) / 24))
  const cols = Math.ceil(ancho / lado)
  const filas = Math.ceil(alto / lado)
  const rejilla = new Float32Array(cols * filas)
  const hist = new Uint32Array(256)

  for (let by = 0; by < filas; by++) {
    for (let bx = 0; bx < cols; bx++) {
      hist.fill(0)
      const x0 = bx * lado
      const y0 = by * lado
      const x1 = Math.min(ancho, x0 + lado)
      const y1 = Math.min(alto, y0 + lado)
      // Muestrear uno de cada dos píxeles basta y ahorra tiempo.
      let n = 0
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const i = (y * ancho + x) * 4
          hist[luma(datos[i]!, datos[i + 1]!, datos[i + 2]!)]!++
          n++
        }
      }
      // Percentil 90.
      const objetivo = n * 0.9
      let acumulado = 0
      let v = 255
      for (let k = 0; k < 256; k++) {
        acumulado += hist[k]!
        if (acumulado >= objetivo) {
          v = k
          break
        }
      }
      rejilla[by * cols + bx] = v
    }
  }

  // Suavizado 3×3 de la rejilla para que no se noten los bloques.
  const suave = new Float32Array(rejilla.length)
  for (let by = 0; by < filas; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let s = 0
      let n = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = by + dy
          const xx = bx + dx
          if (yy < 0 || yy >= filas || xx < 0 || xx >= cols) continue
          s += rejilla[yy * cols + xx]!
          n++
        }
      }
      // Evitar dividir por casi cero en zonas muy oscuras.
      suave[by * cols + bx] = Math.max(48, s / n)
    }
  }

  const fondoFila = (y: number, fila: Float32Array): void => {
    const gy = Math.min(Math.max((y + 0.5) / lado - 0.5, 0), filas - 1)
    const fy0 = Math.floor(gy)
    const fy1 = Math.min(fy0 + 1, filas - 1)
    const ty = gy - fy0
    for (let x = 0; x < ancho; x++) {
      const gx = Math.min(Math.max((x + 0.5) / lado - 0.5, 0), cols - 1)
      const fx0 = Math.floor(gx)
      const fx1 = Math.min(fx0 + 1, cols - 1)
      const tx = gx - fx0
      const a = suave[fy0 * cols + fx0]!
      const b = suave[fy0 * cols + fx1]!
      const c = suave[fy1 * cols + fx0]!
      const d = suave[fy1 * cols + fx1]!
      const arriba = a + (b - a) * tx
      const abajo = c + (d - c) * tx
      fila[x] = arriba + (abajo - arriba) * ty
    }
  }
  return { fondoFila }
}

/**
 * Documento: blanquea el papel y empareja la iluminación (sombras, luz
 * amarilla), conservando el color de sellos y fotos. Luego sube un poco el
 * contraste.
 */
function documento(origen: Pixeles, tabla: Uint8ClampedArray): Pixeles {
  const { ancho, alto, datos: src } = origen
  const dst = new Uint8ClampedArray(src.length)
  const { fondoFila } = estimarFondo(origen)
  const [br, bg, bb] = balanceBlancos(origen)
  const fila = new Float32Array(ancho)
  // Curva suave que oscurece la tinta y deja el papel en blanco.
  const curva = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) {
    const t = v / 255
    curva[v] = tabla[Math.round(255 * Math.pow(t, 1.4))]!
  }
  for (let y = 0; y < alto; y++) {
    fondoFila(y, fila)
    let i = y * ancho * 4
    for (let x = 0; x < ancho; x++, i += 4) {
      // El fondo se lleva a ~255; un pequeño margen evita que el papel quede gris.
      const k = 262 / fila[x]!
      dst[i] = curva[Math.min(255, (src[i]! * k * br) | 0)]!
      dst[i + 1] = curva[Math.min(255, (src[i + 1]! * k * bg) | 0)]!
      dst[i + 2] = curva[Math.min(255, (src[i + 2]! * k * bb) | 0)]!
      dst[i + 3] = 255
    }
  }
  return { ancho, alto, datos: dst }
}

/**
 * Corrección global del tono del papel (luz amarilla o azulada). Compara el
 * percentil 95 de cada canal con el de la luminancia: si el papel sale
 * amarillo, el azul se queda corto y se compensa. Es global a propósito: una
 * corrección por zonas borraría los colores propios de la cédula.
 */
export function balanceBlancos(origen: Pixeles): [number, number, number] {
  const { datos } = origen
  const hist = [
    new Uint32Array(256),
    new Uint32Array(256),
    new Uint32Array(256),
    new Uint32Array(256),
  ]
  // Una muestra de unos 65 000 píxeles basta.
  const paso = Math.max(1, Math.floor(datos.length / 4 / 65_536)) * 4
  let n = 0
  for (let i = 0; i < datos.length; i += paso, n++) {
    const r = datos[i]!
    const g = datos[i + 1]!
    const b = datos[i + 2]!
    hist[0]![r]!++
    hist[1]![g]!++
    hist[2]![b]!++
    hist[3]![luma(r, g, b)]!++
  }
  const p95 = (h: Uint32Array): number => {
    let acumulado = 0
    for (let k = 0; k < 256; k++) {
      acumulado += h[k]!
      if (acumulado >= n * 0.95) return Math.max(k, 1)
    }
    return 255
  }
  const l = p95(hist[3]!)
  const factor = (h: Uint32Array) => Math.min(1.5, Math.max(0.7, l / p95(h)))
  return [factor(hist[0]!), factor(hist[1]!), factor(hist[2]!)]
}

/** Umbral de Otsu sobre un histograma de 256 valores. */
export function umbralOtsu(hist: Uint32Array): number {
  let total = 0
  let suma = 0
  for (let k = 0; k < 256; k++) {
    total += hist[k]!
    suma += k * hist[k]!
  }
  let sumaFondo = 0
  let pesoFondo = 0
  let mejor = 0
  let umbral = 127
  for (let k = 0; k < 256; k++) {
    pesoFondo += hist[k]!
    if (pesoFondo === 0) continue
    const pesoFrente = total - pesoFondo
    if (pesoFrente === 0) break
    sumaFondo += k * hist[k]!
    const mediaFondo = sumaFondo / pesoFondo
    const mediaFrente = (suma - sumaFondo) / pesoFrente
    const varianza = pesoFondo * pesoFrente * (mediaFondo - mediaFrente) ** 2
    if (varianza > mejor) {
      mejor = varianza
      umbral = k
    }
  }
  return umbral
}

/**
 * Blanco y negro: primero empareja la iluminación (como Documento) y luego
 * aplica un umbral global de Otsu. Así las sombras no se vuelven manchas
 * negras, sin la memoria extra de un umbral adaptativo con imagen integral.
 * El brillo y el contraste se aplican antes del umbral.
 */
function blancoYNegro(origen: Pixeles, tabla: Uint8ClampedArray): Pixeles {
  const { ancho, alto, datos: src } = origen
  const { fondoFila } = estimarFondo(origen)
  const fila = new Float32Array(ancho)
  const normal = new Uint8ClampedArray(ancho * alto)
  const hist = new Uint32Array(256)
  for (let y = 0; y < alto; y++) {
    fondoFila(y, fila)
    let i = y * ancho * 4
    let j = y * ancho
    for (let x = 0; x < ancho; x++, i += 4, j++) {
      const l = luma(src[i]!, src[i + 1]!, src[i + 2]!)
      const v = tabla[Math.min(255, ((l * 255) / fila[x]!) | 0)]!
      normal[j] = v
      hist[v]!++
    }
  }
  // Con iluminación pareja, el papel queda cerca de 255; si casi todo es papel,
  // Otsu puede cortar dentro del ruido del papel. Se limita el umbral.
  const umbral = Math.min(umbralOtsu(hist), 200)
  const dst = new Uint8ClampedArray(src.length)
  for (let j = 0, i = 0; j < normal.length; j++, i += 4) {
    const v = normal[j]! > umbral ? 255 : 0
    dst[i] = v
    dst[i + 1] = v
    dst[i + 2] = v
    dst[i + 3] = 255
  }
  return { ancho, alto, datos: dst }
}

function limitar(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0))
}
