/**
 * Lógica pura del modo Maquetar: de los ajustes del panel a la disposición.
 *
 * Es el único archivo de la UI que llama al núcleo (src/core). Cuando exista
 * src/app, puede moverse allí sin cambios.
 */
import {
  calcularDisposicion,
  esMedidaDocumentoValida,
  ID_PERSONALIZADO,
  MEDIDA_MAXIMA_MM,
  MEDIDA_MINIMA_MM,
  orientarMedida,
  PAPEL_POR_DEFECTO,
  DOCUMENTO_POR_DEFECTO,
} from '../../../core'
import type {
  Disposicion,
  MedidaMm,
  OpcionesDisposicion,
  Papel,
  TipoDocumento,
} from '../../../core/types'
import type { AjustesMaquetar, ImagenVista, VistaHoja } from './tipos'

export { ID_PERSONALIZADO, MEDIDA_MAXIMA_MM, MEDIDA_MINIMA_MM }

/** Límites y paso de la escala en porcentaje. */
export const ESCALA_MINIMA = 25
export const ESCALA_MAXIMA = 400
export const PASO_ESCALA = 10

/** Escalas de las teclas rápidas, en porcentaje. */
export const ESCALAS_RAPIDAS = [100, 150, 200] as const

/** Papeles con tecla propia en la bandeja; el resto va en «Otro papel». */
export const PAPELES_RAPIDOS = ['carta', 'oficio', 'a4'] as const

export const AJUSTES_POR_DEFECTO: AjustesMaquetar = {
  papelId: PAPEL_POR_DEFECTO,
  documentoId: DOCUMENTO_POR_DEFECTO,
  orientacion: 'vertical',
  distribucion: 'apiladas',
  escala: 1,
  copias: 1,
  lineasCorte: true,
  modoColor: 'color',
}

/** Porcentaje entero que se muestra (150), redondeado hacia abajo para no prometer de más. */
export function porcentaje(factor: number): number {
  return Math.floor(factor * 100 + 1e-6)
}

export function limitarPorcentaje(valor: number): number {
  return Math.min(ESCALA_MAXIMA, Math.max(ESCALA_MINIMA, Math.round(valor)))
}

/**
 * Siguiente porcentaje al pulsar + o −: salta al múltiplo de PASO_ESCALA más
 * cercano en esa dirección (137 → 140 con +, 137 → 130 con −).
 */
export function pasoEscala(actual: number, direccion: 1 | -1): number {
  const base = direccion > 0 ? Math.floor(actual / PASO_ESCALA) : Math.ceil(actual / PASO_ESCALA)
  return limitarPorcentaje((base + direccion) * PASO_ESCALA)
}

/** Medida física del documento elegido, o null si la personalizada no es válida. */
export function medidaDocumento(
  ajustes: AjustesMaquetar,
  documentos: readonly TipoDocumento[],
): MedidaMm | null {
  if (ajustes.documentoId === ID_PERSONALIZADO) {
    const m = ajustes.medidaPersonalizada
    return m && esMedidaDocumentoValida(m) ? m : null
  }
  return documentos.find((d) => d.id === ajustes.documentoId)?.medida ?? null
}

/** Entrada de calcularDisposicion, o null si falta el papel o el documento. */
export function opcionesDisposicion(
  ajustes: AjustesMaquetar,
  papeles: readonly Papel[],
  documentos: readonly TipoDocumento[],
): OpcionesDisposicion | null {
  const papel = papeles.find((p) => p.id === ajustes.papelId)
  const documento = medidaDocumento(ajustes, documentos)
  if (!papel || !documento) return null
  return {
    papel: orientarMedida(papel.medida, ajustes.orientacion),
    documento,
    escala: ajustes.escala,
    repeticiones: ajustes.copias,
    distribucion: ajustes.distribucion,
    lineasCorte: ajustes.lineasCorte,
  }
}

/** Disposición para la vista previa y el PDF, o null si los ajustes están incompletos. */
export function disposicionDe(
  ajustes: AjustesMaquetar,
  papeles: readonly Papel[],
  documentos: readonly TipoDocumento[],
): Disposicion | null {
  const opciones = opcionesDisposicion(ajustes, papeles, documentos)
  return opciones ? calcularDisposicion(opciones) : null
}

/** Escala máxima (en %) del aviso «no cabe», o null si la disposición cabe. */
export function maximoQueCabe(disposicion: Disposicion): number | null {
  const aviso = disposicion.avisos.find((a) => a.tipo === 'no-cabe')
  return aviso ? porcentaje(aviso.escalaMaxima) : null
}

/** Juegos colocados si se pidieron más de los que caben, o null. */
export function copiasReducidas(disposicion: Disposicion): number | null {
  const aviso = disposicion.avisos.find((a) => a.tipo === 'repeticiones-reducidas')
  return aviso ? aviso.colocadas : null
}

/** Convierte la disposición en una hoja para dibujar (y luego para el PDF). */
export function hojaDesdeDisposicion(
  disposicion: Disposicion,
  caras: { frente?: string; reverso?: string; etiquetaFrente: string; etiquetaReverso: string },
): VistaHoja {
  const imagenes: ImagenVista[] = disposicion.juegos.flatMap((j) => [
    { rect: j.frente, etiqueta: caras.etiquetaFrente, url: caras.frente },
    { rect: j.reverso, etiqueta: caras.etiquetaReverso, url: caras.reverso },
  ])
  return { papel: disposicion.papel, imagenes, lineasCorte: disposicion.lineasCorte }
}

/** Medida en centímetros con coma decimal: 128,4 mm → «12,84». */
export function formatoCm(mm: number): string {
  return (mm / 10).toFixed(2).replace('.', ',')
}
