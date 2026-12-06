/**
 * Motor de imagen: lo que el worker expone por Comlink.
 *
 * Guarda en memoria del worker la foto de trabajo y los recortes, y devuelve
 * identificadores. Así las imágenes grandes no van y vienen entre hilos: solo
 * salen las vistas previas (pequeñas) y el resultado final.
 *
 * No depende del DOM: las piezas del navegador (scanic, OffscreenCanvas) se
 * inyectan, y en las pruebas se usan dobles.
 */
import type { Esquinas } from '../core/types'
import type {
  AjustesFiltro,
  Capacidades,
  Deteccion,
  ImagenCargada,
  ImagenExportada,
  ImagenRecortada,
  OpcionesRecorte,
  Pixeles,
} from './contrato'
import { LADO_TRABAJO, LADO_VISTA_PREVIA } from './contrato'
import { aplicarFiltro } from './filtros'
import {
  esConvexo,
  esquinasPorDefecto,
  escalarEsquinas,
  limitarEsquinas,
  tamanoRecorte,
} from './geometria'
import type { Lienzo } from './lienzo'
import { enderezar, reducir } from './pixeles'

export interface DependenciasMotor {
  /** Detector de bordes (adaptador de scanic). Recibe imágenes ≤ `ladoDeteccion`. */
  detectar: (img: { width: number; height: number; data: Uint8ClampedArray }) => Promise<{
    esquinas: Esquinas | null
    confianza: number
    valida: boolean
  }>
  ladoDeteccion: number
  /** null si el navegador no tiene OffscreenCanvas 2D en workers. */
  lienzo: Lienzo | null
}

interface Entrada {
  pixeles: Pixeles
  /** Vista previa reducida guardada para no recalcularla en cada ajuste. */
  previa?: { maxLado: number; pixeles: Pixeles }
}

export class Motor {
  private readonly imagenes = new Map<string, Entrada>()
  private siguiente = 1
  private readonly deps: DependenciasMotor

  constructor(deps: DependenciasMotor) {
    this.deps = deps
  }

  capacidades(): Capacidades {
    return { lienzoEnWorker: this.deps.lienzo !== null }
  }

  /** Carga una foto (archivo o cámara). Requiere `lienzoEnWorker`. */
  async cargarArchivo(archivo: Blob, maxLado = LADO_TRABAJO): Promise<ImagenCargada> {
    if (!this.deps.lienzo) throw new Error('Este navegador no decodifica imágenes en el worker')
    return this.guardar(await this.deps.lienzo.decodificar(archivo, maxLado))
  }

  /** Carga píxeles ya decodificados (respaldo sin OffscreenCanvas, y pruebas). */
  cargarPixeles(pixeles: Pixeles, maxLado = LADO_TRABAJO): ImagenCargada {
    return this.guardar(reducir(pixeles, maxLado))
  }

  /** Busca los bordes. Si no encuentra un documento, propone un recuadro para ajustar a mano. */
  async detectar(id: string): Promise<Deteccion> {
    const { pixeles } = this.entrada(id)
    const porDefecto: Deteccion = {
      esquinas: esquinasPorDefecto(pixeles.ancho, pixeles.alto),
      automatica: false,
      confianza: 0,
    }
    const pequena = reducir(pixeles, this.deps.ladoDeteccion)
    let r
    try {
      r = await this.deps.detectar({
        width: pequena.ancho,
        height: pequena.alto,
        data: pequena.datos,
      })
    } catch {
      return porDefecto
    }
    if (!r.esquinas) return { ...porDefecto, confianza: r.confianza }
    const esquinas = limitarEsquinas(
      escalarEsquinas(r.esquinas, pixeles.ancho / pequena.ancho),
      pixeles.ancho,
      pixeles.alto,
    )
    if (!esConvexo(esquinas)) return { ...porDefecto, confianza: r.confianza }
    return { esquinas, automatica: r.valida, confianza: r.confianza }
  }

  /**
   * Detección para la vista en vivo de la cámara: carga un cuadro pequeño,
   * busca los bordes y lo libera enseguida. Las esquinas vuelven en
   * coordenadas del cuadro.
   */
  async detectarPixeles(pixeles: Pixeles): Promise<Deteccion> {
    const { id } = this.cargarPixeles(pixeles, Math.max(pixeles.ancho, pixeles.alto))
    try {
      return await this.detectar(id)
    } finally {
      this.liberar(id)
    }
  }

  /** Endereza el documento según las esquinas (de la detección o puestas a mano). */
  recortar(id: string, esquinas: Esquinas, opciones: OpcionesRecorte = {}): ImagenRecortada {
    const { pixeles } = this.entrada(id)
    const e = limitarEsquinas(esquinas, pixeles.ancho, pixeles.alto)
    if (!esConvexo(e)) throw new Error('Las esquinas no forman un cuadrilátero válido')
    const { ancho, alto } = tamanoRecorte(e, opciones)
    // Si el recorte es mucho más pequeño que el área en la foto, reducir antes
    // para no muestrear con saltos (aliasing en texto fino).
    const lados = tamanoRecorte(e, { maxPixeles: Infinity })
    const proporcion = Math.min(lados.ancho / ancho, lados.alto / alto)
    let origen = pixeles
    let esquinasOrigen = e
    if (proporcion > 2) {
      const f = 2 / proporcion
      origen = reducir(pixeles, Math.round(Math.max(pixeles.ancho, pixeles.alto) * f))
      esquinasOrigen = escalarEsquinas(e, origen.ancho / pixeles.ancho)
    }
    return { ...this.guardar(enderezar(origen, esquinasOrigen, ancho, alto)) }
  }

  /**
   * Vista previa reducida, con o sin filtro. Sirve para el editor de esquinas
   * (foto) y para el modo Mejorar (recorte). Se devuelve para transferir.
   */
  vistaPrevia(id: string, ajustes?: AjustesFiltro, maxLado = LADO_VISTA_PREVIA): Pixeles {
    const entrada = this.entrada(id)
    if (!entrada.previa || entrada.previa.maxLado !== maxLado) {
      entrada.previa = { maxLado, pixeles: reducir(entrada.pixeles, maxLado) }
    }
    const base = entrada.previa.pixeles
    if (ajustes) return aplicarFiltro(base, ajustes)
    // Copia: el original se queda en el worker y lo que sale se transfiere.
    return { ancho: base.ancho, alto: base.alto, datos: new Uint8ClampedArray(base.datos) }
  }

  /** Imagen final a resolución completa, sin comprimir (respaldo sin OffscreenCanvas). */
  procesar(id: string, ajustes: AjustesFiltro): Pixeles {
    return aplicarFiltro(this.entrada(id).pixeles, ajustes)
  }

  /** Imagen final comprimida para el PDF: PNG en blanco y negro, JPEG en el resto. */
  async exportar(id: string, ajustes: AjustesFiltro, calidad = 0.9): Promise<ImagenExportada> {
    if (!this.deps.lienzo) throw new Error('Este navegador no codifica imágenes en el worker')
    const p = this.procesar(id, ajustes)
    const tipo = ajustes.filtro === 'byn' ? 'image/png' : 'image/jpeg'
    const bytes = await this.deps.lienzo.codificar(p, tipo, calidad)
    return { bytes, tipo, ancho: p.ancho, alto: p.alto }
  }

  /** Libera una imagen. Llamar en cuanto ya no se necesite. */
  liberar(id: string): void {
    this.imagenes.delete(id)
  }

  /** Borra todo (almacenamiento efímero: al cerrar o empezar de nuevo). */
  liberarTodo(): void {
    this.imagenes.clear()
  }

  /** Cuántas imágenes y bytes guarda el worker (diagnóstico y pruebas). */
  memoria(): { imagenes: number; bytes: number } {
    let bytes = 0
    for (const e of this.imagenes.values()) {
      bytes += e.pixeles.datos.byteLength + (e.previa?.pixeles.datos.byteLength ?? 0)
    }
    return { imagenes: this.imagenes.size, bytes }
  }

  private guardar(pixeles: Pixeles): ImagenCargada {
    const id = `img-${this.siguiente++}`
    this.imagenes.set(id, { pixeles })
    return { id, ancho: pixeles.ancho, alto: pixeles.alto }
  }

  private entrada(id: string): Entrada {
    const e = this.imagenes.get(id)
    if (!e) throw new Error(`Imagen desconocida: ${id}`)
    return e
  }
}
