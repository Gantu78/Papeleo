/**
 * Disposición de las dos caras de un documento sobre una hoja (ADR 0004 y 0005).
 * Dominio puro: recibe medidas en mm y devuelve rectángulos en mm, con origen en la
 * esquina superior izquierda de la hoja. La vista previa y el PDF usan este resultado.
 *
 * Modelo: las caras forman una cuadrícula uniforme (mismo espacio entre todas) centrada
 * en la hoja. Un juego ocupa dos celdas: una sobre otra ('apiladas') o una junto a otra
 * ('lado-a-lado'). Los juegos se colocan por filas, de izquierda a derecha.
 */
import { esMedidaPositiva, escalarMedida } from './medidas'
import type {
  AvisoDisposicion,
  Disposicion,
  Distribucion,
  Juego,
  MedidaMm,
  OpcionesDisposicion,
  RectanguloMm,
  SegmentoMm,
} from './types'

/** Margen por defecto en cada borde: la mayoría de impresoras no imprime los 5 mm del borde. */
export const MARGEN_MM = 10
/** Espacio por defecto entre caras, suficiente para cortar con tijera. */
export const SEPARACION_MM = 5

/** Tolerancia para comparar medidas en coma flotante (mm). */
const EPSILON = 1e-9

interface Area {
  ancho: number
  alto: number
}

/** Celdas (columnas, filas) que ocupa un juego según la distribución. */
function celdasPorJuego(distribucion: Distribucion): { columnas: number; filas: number } {
  return distribucion === 'apiladas' ? { columnas: 1, filas: 2 } : { columnas: 2, filas: 1 }
}

/** Cuántas celdas de `lado` mm caben en `disponible` mm con `separacion` entre ellas. */
function celdasQueCaben(disponible: number, lado: number, separacion: number): number {
  return Math.max(0, Math.floor((disponible + separacion) / (lado + separacion) + EPSILON))
}

/** Longitud de `n` celdas de `lado` mm con `separacion` entre ellas. */
function longitud(n: number, lado: number, separacion: number): number {
  return n * lado + (n - 1) * separacion
}

/** Mayor factor con el que caben `columnas` × `filas` juegos (0 si no cabe ninguno). */
function factorParaCuadricula(
  area: Area,
  documento: MedidaMm,
  separacion: number,
  distribucion: Distribucion,
  columnas: number,
  filas: number,
): number {
  const celdas = celdasPorJuego(distribucion)
  const c = columnas * celdas.columnas
  const f = filas * celdas.filas
  const porAncho = (area.ancho - (c - 1) * separacion) / (c * documento.ancho)
  const porAlto = (area.alto - (f - 1) * separacion) / (f * documento.alto)
  return Math.max(0, Math.min(porAncho, porAlto))
}

/** Mayor factor con el que caben `juegos` juegos en alguna cuadrícula (0 si no cabe). */
function factorMaximo(
  area: Area,
  documento: MedidaMm,
  separacion: number,
  distribucion: Distribucion,
  juegos: number,
): number {
  let mejor = 0
  for (let columnas = 1; columnas <= juegos; columnas++) {
    const filas = Math.ceil(juegos / columnas)
    mejor = Math.max(
      mejor,
      factorParaCuadricula(area, documento, separacion, distribucion, columnas, filas),
    )
  }
  return mejor
}

function validar(opciones: OpcionesDisposicion, margen: number, separacion: number): void {
  if (!esMedidaPositiva(opciones.papel)) throw new RangeError('papel no válido')
  if (!esMedidaPositiva(opciones.documento)) throw new RangeError('documento no válido')
  const { escala, repeticiones } = opciones
  if (escala !== 'ajustar' && !(Number.isFinite(escala) && escala > 0)) {
    throw new RangeError('escala no válida')
  }
  if (
    repeticiones !== undefined &&
    repeticiones !== 'llenar' &&
    !(Number.isInteger(repeticiones) && repeticiones >= 1)
  ) {
    throw new RangeError('repeticiones no válidas')
  }
  if (!(Number.isFinite(margen) && margen >= 0)) throw new RangeError('margen no válido')
  if (!(Number.isFinite(separacion) && separacion >= 0)) {
    throw new RangeError('separación no válida')
  }
  if (2 * margen >= Math.min(opciones.papel.ancho, opciones.papel.alto)) {
    throw new RangeError('el margen no deja área imprimible')
  }
}

/** Valores con los que trabaja el cálculo, con los valores por defecto resueltos. */
function normalizar(opciones: OpcionesDisposicion) {
  const margen = opciones.margen ?? MARGEN_MM
  const separacion = opciones.separacion ?? SEPARACION_MM
  validar(opciones, margen, separacion)
  return {
    separacion,
    distribucion: opciones.distribucion ?? 'apiladas',
    area: {
      ancho: opciones.papel.ancho - 2 * margen,
      alto: opciones.papel.alto - 2 * margen,
    },
  }
}

/**
 * Mayor factor de escala con el que cabe un juego (o `juegos` juegos) en la hoja.
 * Sirve para el modo "ajustar a la hoja" y para decir hasta cuánto se puede ampliar.
 */
export function escalaMaxima(
  opciones: Omit<OpcionesDisposicion, 'escala' | 'repeticiones'>,
  juegos = 1,
): number {
  if (!(Number.isInteger(juegos) && juegos >= 1)) throw new RangeError('juegos no válidos')
  const n = normalizar({ ...opciones, escala: 'ajustar' })
  return factorMaximo(n.area, opciones.documento, n.separacion, n.distribucion, juegos)
}

/** Elige la cuadrícula más compacta para `juegos` juegos sin pasar de `maxColumnas` × `maxFilas`. */
function elegirCuadricula(
  juegos: number,
  maxColumnas: number,
  maxFilas: number,
): { columnas: number; filas: number } {
  let mejor = { columnas: maxColumnas, filas: maxFilas }
  for (let columnas = Math.min(maxColumnas, juegos); columnas >= 1; columnas--) {
    const filas = Math.ceil(juegos / columnas)
    // A igual número de celdas se prefieren menos columnas (aspecto de fotocopia clásica).
    if (filas <= maxFilas && columnas * filas <= mejor.columnas * mejor.filas) {
      mejor = { columnas, filas }
    }
  }
  return mejor
}

/** Líneas de corte en cada borde de cara, de lado a lado de la hoja, sin repetir. */
function calcularLineasCorte(juegos: Juego[], papel: MedidaMm): SegmentoMm[] {
  const xs = new Map<string, number>()
  const ys = new Map<string, number>()
  for (const juego of juegos) {
    for (const r of [juego.frente, juego.reverso]) {
      for (const x of [r.x, r.x + r.ancho]) xs.set(x.toFixed(6), x)
      for (const y of [r.y, r.y + r.alto]) ys.set(y.toFixed(6), y)
    }
  }
  const verticales = [...xs.values()]
    .sort((a, b) => a - b)
    .map((x) => ({ x1: x, y1: 0, x2: x, y2: papel.alto }))
  const horizontales = [...ys.values()]
    .sort((a, b) => a - b)
    .map((y) => ({ x1: 0, y1: y, x2: papel.ancho, y2: y }))
  return [...verticales, ...horizontales]
}

/**
 * Calcula dónde va cada cara en la hoja.
 *
 * - A escala 1 cada cara mide lo mismo que el documento real.
 * - 'ajustar' usa la mayor escala con la que caben los juegos pedidos.
 * - Si no cabe ni un juego, devuelve uno centrado que se sale de la hoja, `cabe: false`
 *   y el aviso 'no-cabe' con la escala máxima posible.
 * - Si se piden más juegos de los que caben, coloca los que caben y avisa.
 *
 * Lanza RangeError si alguna entrada no es válida.
 */
export function calcularDisposicion(opciones: OpcionesDisposicion): Disposicion {
  const { separacion, distribucion, area } = normalizar(opciones)
  const { papel, documento } = opciones
  const pedidas = opciones.repeticiones ?? 1
  const avisos: AvisoDisposicion[] = []

  let escala: number
  if (opciones.escala === 'ajustar') {
    const juegos = pedidas === 'llenar' ? 1 : pedidas
    escala = factorMaximo(area, documento, separacion, distribucion, juegos)
    // Si los juegos pedidos no caben ni a escala mínima, se ajusta para uno solo.
    if (escala === 0) escala = factorMaximo(area, documento, separacion, distribucion, 1)
  } else {
    escala = opciones.escala
  }

  const cara = escalarMedida(documento, escala)
  const celdas = celdasPorJuego(distribucion)
  const maxColumnas = Math.floor(
    celdasQueCaben(area.ancho, cara.ancho, separacion) / celdas.columnas,
  )
  const maxFilas = Math.floor(celdasQueCaben(area.alto, cara.alto, separacion) / celdas.filas)
  const capacidad = maxColumnas * maxFilas

  let colocadas: number
  let cuadricula: { columnas: number; filas: number }
  if (capacidad === 0) {
    colocadas = 1
    cuadricula = { columnas: 1, filas: 1 }
    const anchoJuego = longitud(celdas.columnas, cara.ancho, separacion)
    const altoJuego = longitud(celdas.filas, cara.alto, separacion)
    avisos.push({
      tipo: 'no-cabe',
      excesoAncho: Math.max(0, anchoJuego - area.ancho),
      excesoAlto: Math.max(0, altoJuego - area.alto),
      escalaMaxima: factorMaximo(area, documento, separacion, distribucion, 1),
    })
  } else {
    colocadas = pedidas === 'llenar' ? capacidad : Math.min(pedidas, capacidad)
    if (pedidas !== 'llenar' && pedidas > capacidad) {
      avisos.push({ tipo: 'repeticiones-reducidas', pedidas, colocadas })
    }
    cuadricula = elegirCuadricula(colocadas, maxColumnas, maxFilas)
  }

  const columnasCeldas = cuadricula.columnas * celdas.columnas
  const filasCeldas = cuadricula.filas * celdas.filas
  const x0 = (papel.ancho - longitud(columnasCeldas, cara.ancho, separacion)) / 2
  const y0 = (papel.alto - longitud(filasCeldas, cara.alto, separacion)) / 2
  const celda = (columna: number, fila: number): RectanguloMm => ({
    x: x0 + columna * (cara.ancho + separacion),
    y: y0 + fila * (cara.alto + separacion),
    ancho: cara.ancho,
    alto: cara.alto,
  })

  const juegos: Juego[] = []
  for (let i = 0; i < colocadas; i++) {
    const columna = (i % cuadricula.columnas) * celdas.columnas
    const fila = Math.floor(i / cuadricula.columnas) * celdas.filas
    juegos.push(
      distribucion === 'apiladas'
        ? { frente: celda(columna, fila), reverso: celda(columna, fila + 1) }
        : { frente: celda(columna, fila), reverso: celda(columna + 1, fila) },
    )
  }

  return {
    papel: { ...papel },
    escala,
    cara,
    juegos,
    lineasCorte: opciones.lineasCorte ? calcularLineasCorte(juegos, papel) : [],
    cabe: capacidad > 0,
    avisos,
  }
}
