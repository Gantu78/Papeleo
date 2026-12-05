/**
 * Lógica pura de la pantalla Mejorar: valores por defecto, cambios de ajustes
 * y la cola de vistas previas. Sin DOM, se prueba en Node.
 */
import type { Filtro } from '../../../core/types'
import type { AjustesMejora, AjustesPorCara, Cara, GeneradorVista, ImagenVista } from './tipos'

/** Igual que `AJUSTES_POR_DEFECTO` del motor. */
export const AJUSTES_INICIALES: Readonly<AjustesMejora> = Object.freeze({
  filtro: 'documento',
  brillo: 0,
  contraste: 0,
})

export const FILTROS: readonly Filtro[] = ['original', 'documento', 'gris', 'byn']

export const AJUSTE_MIN = -100
export const AJUSTE_MAX = 100
export const AJUSTE_PASO = 5

/** Lado máximo de la vista previa de cada cara. Bajo a propósito: celulares de gama baja. */
export const LADO_VISTA = 640

export function ajustesIniciales(): AjustesPorCara {
  return { frente: { ...AJUSTES_INICIALES }, reverso: { ...AJUSTES_INICIALES } }
}

/** Redondea al paso y limita al rango permitido. */
export function normalizarAjuste(valor: number): number {
  if (!Number.isFinite(valor)) return 0
  const v = Math.round(valor / AJUSTE_PASO) * AJUSTE_PASO
  return Math.min(AJUSTE_MAX, Math.max(AJUSTE_MIN, v)) || 0
}

/** «+10», «−25», «0»: como en el display del panel. */
export function formatearAjuste(valor: number): string {
  if (valor > 0) return `+${valor}`
  if (valor < 0) return `−${-valor}`
  return '0'
}

/**
 * Aplica un cambio a la cara activa, o a las dos si están vinculadas.
 * Devuelve un objeto nuevo; no toca el original.
 */
export function cambiarAjustes(
  actuales: AjustesPorCara,
  cara: Cara,
  cambio: Partial<AjustesMejora>,
  vinculadas: boolean,
): AjustesPorCara {
  const limpio: Partial<AjustesMejora> = { ...cambio }
  if (limpio.brillo !== undefined) limpio.brillo = normalizarAjuste(limpio.brillo)
  if (limpio.contraste !== undefined) limpio.contraste = normalizarAjuste(limpio.contraste)
  const nueva = { ...actuales[cara], ...limpio }
  if (vinculadas) return { frente: { ...nueva }, reverso: { ...nueva } }
  return { ...actuales, [cara]: nueva }
}

/** Al vincular, la otra cara copia los ajustes de la cara activa. */
export function vincularDesde(actuales: AjustesPorCara, cara: Cara): AjustesPorCara {
  const base = actuales[cara]
  return { frente: { ...base }, reverso: { ...base } }
}

export function mismosAjustes(a: AjustesMejora, b: AjustesMejora): boolean {
  return a.filtro === b.filtro && a.brillo === b.brillo && a.contraste === b.contraste
}

export function clavePeticion(id: string, a: AjustesMejora): string {
  return `${id}|${a.filtro}|${a.brillo}|${a.contraste}`
}

export interface OpcionesCola {
  generar: GeneradorVista
  maxLado?: number
  /** Llega una vista previa nueva para una cara. */
  alListo: (cara: Cara, imagen: ImagenVista) => void
  /** Cambia si hay trabajo en curso. */
  alOcupado?: (ocupado: boolean) => void
  alError?: (cara: Cara, error: unknown) => void
}

export interface ColaVistas {
  /** Pide la vista de una cara. Si ya hay una pendiente para esa cara, la reemplaza. */
  pedir(cara: Cara, id: string, ajustes: AjustesMejora): void
  /** Olvida lo entregado: la siguiente petición se procesa aunque sea igual. */
  olvidar(cara: Cara): void
  /** Deja de entregar resultados (al desmontar la pantalla). */
  cerrar(): void
}

interface Pendiente {
  id: string
  ajustes: AjustesMejora
  clave: string
  reintentos: number
}

const MAX_REINTENTOS = 2

/**
 * Cola de vistas previas con una sola petición en vuelo.
 *
 * El motor responde «último gana» para todas las imágenes a la vez: si se
 * pidieran el frente y el reverso juntos, el primero volvería null. Aquí se
 * piden de una en una y, mientras el usuario arrastra un deslizador, solo se
 * guarda la última petición de cada cara. Así un celular lento nunca acumula
 * trabajo atrasado.
 */
export function crearColaVistas(opciones: OpcionesCola): ColaVistas {
  const { generar, maxLado = LADO_VISTA, alListo, alOcupado, alError } = opciones
  const pendientes = new Map<Cara, Pendiente>()
  /** Última clave pedida al motor (en vuelo o entregada) por cara. */
  const ultimas = new Map<Cara, string>()
  let enVuelo: { cara: Cara; clave: string } | null = null
  let cerrada = false

  function avisarOcupado(valor: boolean) {
    if (!cerrada) alOcupado?.(valor)
  }

  async function bombear() {
    if (enVuelo || cerrada) return
    const siguiente = pendientes.entries().next()
    if (siguiente.done) {
      avisarOcupado(false)
      return
    }
    const [cara, p] = siguiente.value
    pendientes.delete(cara)
    enVuelo = { cara, clave: p.clave }
    avisarOcupado(true)
    try {
      const imagen = await generar(p.id, { ...p.ajustes }, maxLado)
      if (cerrada) return
      // Aunque ya haya una más nueva en cola, se muestra: mientras se arrastra
      // un deslizador, ver pasos intermedios se siente más rápido.
      if (imagen) alListo(cara, imagen)
      else if (!pendientes.has(cara) && p.reintentos < MAX_REINTENTOS) {
        // Otra parte de la app usó el motor a la vez. Se reintenta.
        pendientes.set(cara, { ...p, reintentos: p.reintentos + 1 })
      }
    } catch (error) {
      if (cerrada) return
      ultimas.delete(cara)
      alError?.(cara, error)
    } finally {
      enVuelo = null
    }
    void bombear()
  }

  return {
    pedir(cara, id, ajustes) {
      if (cerrada) return
      const clave = clavePeticion(id, ajustes)
      const yaEnVuelo = enVuelo?.cara === cara && enVuelo.clave === clave
      if (ultimas.get(cara) === clave || yaEnVuelo) {
        // Ya está en pantalla o en camino: basta con descartar algo más viejo.
        ultimas.set(cara, clave)
        pendientes.delete(cara)
        return
      }
      ultimas.set(cara, clave)
      pendientes.delete(cara)
      pendientes.set(cara, { id, ajustes: { ...ajustes }, clave, reintentos: 0 })
      void bombear()
    },
    olvidar(cara) {
      ultimas.delete(cara)
    },
    cerrar() {
      cerrada = true
      pendientes.clear()
    },
  }
}
