/**
 * Geometría pura del modo Ajustar: rotación de la vista, validación del
 * cuadrilátero y orden de las esquinas para el recorte. Sin DOM.
 *
 * Coordenadas: las esquinas siempre se guardan en píxeles de la imagen de
 * trabajo del motor, sin rotar. La «vista» es la imagen girada `rotacion`
 * grados en sentido horario, tal como la ve la persona.
 */
import type { Esquinas, Punto } from '../../../core/types'

/** Giro de la vista en sentido horario, en grados. */
export type Rotacion = 0 | 90 | 180 | 270

export interface Tamano {
  ancho: number
  alto: number
}

/** Siguiente giro de 90° en sentido horario. */
export function girar(rotacion: Rotacion): Rotacion {
  return ((rotacion + 90) % 360) as Rotacion
}

const cuartos = (r: Rotacion) => r / 90

/** Tamaño de la vista: con 90° o 270° se intercambian ancho y alto. */
export function tamanoVista(imagen: Tamano, rotacion: Rotacion): Tamano {
  return cuartos(rotacion) % 2 === 0 ? { ...imagen } : { ancho: imagen.alto, alto: imagen.ancho }
}

/** Punto de la imagen → punto de la vista girada. */
export function aVista(p: Punto, imagen: Tamano, rotacion: Rotacion): Punto {
  const { ancho: w, alto: h } = imagen
  switch (rotacion) {
    case 90:
      return { x: h - p.y, y: p.x }
    case 180:
      return { x: w - p.x, y: h - p.y }
    case 270:
      return { x: p.y, y: w - p.x }
    default:
      return { x: p.x, y: p.y }
  }
}

/** Punto de la vista girada → punto de la imagen (inversa de `aVista`). */
export function deVista(p: Punto, imagen: Tamano, rotacion: Rotacion): Punto {
  const { ancho: w, alto: h } = imagen
  switch (rotacion) {
    case 90:
      return { x: p.y, y: h - p.x }
    case 180:
      return { x: w - p.x, y: h - p.y }
    case 270:
      return { x: w - p.y, y: p.x }
    default:
      return { x: p.x, y: p.y }
  }
}

/** Transformación SVG que dibuja la imagen girada dentro de la vista. */
export function transformacionSvg(imagen: Tamano, rotacion: Rotacion): string {
  const { ancho: w, alto: h } = imagen
  switch (rotacion) {
    case 90:
      return `translate(${h} 0) rotate(90)`
    case 180:
      return `translate(${w} ${h}) rotate(180)`
    case 270:
      return `translate(0 ${w}) rotate(270)`
    default:
      return ''
  }
}

/**
 * Esquinas en el orden que espera `motor.recortar` para que el recorte salga
 * ya girado: la primera es la que se ve arriba a la izquierda en la vista.
 */
export function esquinasParaRecorte(esquinas: Esquinas, rotacion: Rotacion): Esquinas {
  const k = cuartos(rotacion)
  return [0, 1, 2, 3].map((i) => esquinas[(i - k + 4) % 4]!) as Esquinas
}

/** Mantiene un punto dentro de la imagen. */
export function limitar(p: Punto, imagen: Tamano): Punto {
  return {
    x: Math.min(imagen.ancho, Math.max(0, p.x)),
    y: Math.min(imagen.alto, Math.max(0, p.y)),
  }
}

/** Copia de las esquinas con la esquina `indice` movida (y limitada a la imagen). */
export function moverEsquina(
  esquinas: Esquinas,
  indice: number,
  destino: Punto,
  imagen: Tamano,
): Esquinas {
  const copia = esquinas.map((p) => ({ ...p })) as Esquinas
  copia[indice] = limitar(destino, imagen)
  return copia
}

/** Área con signo (fórmula del cordón). Positiva en sentido horario con el eje y hacia abajo. */
export function areaConSigno(esquinas: Esquinas): number {
  let suma = 0
  for (let i = 0; i < 4; i++) {
    const a = esquinas[i]!
    const b = esquinas[(i + 1) % 4]!
    suma += a.x * b.y - b.x * a.y
  }
  return suma / 2
}

/** Fracción mínima del área de la imagen para aceptar un recorte (evita recortes de un punto). */
export const AREA_MINIMA = 0.01

/**
 * true si el cuadrilátero sirve para recortar: convexo, en sentido horario
 * (sin lados cruzados ni espejado) y con un área razonable.
 */
export function esCuadrilateroValido(esquinas: Esquinas, imagen: Tamano): boolean {
  for (let i = 0; i < 4; i++) {
    const a = esquinas[i]!
    const b = esquinas[(i + 1) % 4]!
    const c = esquinas[(i + 2) % 4]!
    const giro = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
    if (!(giro > 0)) return false
  }
  return areaConSigno(esquinas) >= AREA_MINIMA * imagen.ancho * imagen.alto
}

/** Recuadro con un margen del 10 %, igual al respaldo del motor cuando no detecta nada. */
export function recuadroPorDefecto(imagen: Tamano, margen = 0.1): Esquinas {
  const mx = imagen.ancho * margen
  const my = imagen.alto * margen
  return [
    { x: mx, y: my },
    { x: imagen.ancho - mx, y: my },
    { x: imagen.ancho - mx, y: imagen.alto - my },
    { x: mx, y: imagen.alto - my },
  ]
}

/** Paso de teclado en píxeles de imagen: 0,5 % del lado mayor (×5 con Mayús). */
export function pasoTeclado(imagen: Tamano, grande: boolean): number {
  const base = Math.max(imagen.ancho, imagen.alto) * 0.005
  return grande ? base * 5 : base
}

/** Desplazamiento de vista que corresponde a una flecha del teclado. */
export function deltaFlecha(tecla: string, paso: number): Punto | null {
  switch (tecla) {
    case 'ArrowLeft':
      return { x: -paso, y: 0 }
    case 'ArrowRight':
      return { x: paso, y: 0 }
    case 'ArrowUp':
      return { x: 0, y: -paso }
    case 'ArrowDown':
      return { x: 0, y: paso }
    default:
      return null
  }
}
