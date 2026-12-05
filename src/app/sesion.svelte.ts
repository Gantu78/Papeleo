/**
 * Estado del trabajo y casos de uso (ADR 0006 y 0007).
 *
 * El trabajo vive solo en memoria: las fotos y recortes en el worker, y en el
 * hilo principal solo URLs `blob:` locales que se revocan al borrar. No se
 * escribe nada en localStorage, IndexedDB ni caché.
 *
 * La edición no es destructiva: cada foto guarda su original, sus esquinas y
 * su giro; el recorte y las imágenes finales se recalculan si cambian.
 */
import type { Esquinas, Filtro, MedidaMm } from '../core/types'
import type { PaginaPdf } from '../adapters/pdf/tipos'
import { crearMotorImagen, type MotorImagen } from '../worker/cliente'
import type { AjustesFiltro, Deteccion, ImagenExportada, Pixeles } from '../worker/contrato'
import { AJUSTES_POR_DEFECTO } from '../worker/contrato'
import { pixelesAJpeg } from '../adapters/hoja/pixeles'

export type Cara = 'frente' | 'reverso'
export type TipoTrabajo = 'carne' | 'documento'
export type Giro = 0 | 90 | 180 | 270
/** Cómo se imprime la copia: color respeta el filtro de Mejorar. */
export type ColorCopia = 'color' | 'gris' | 'byn'

/** Lado de la imagen que muestra el editor de esquinas: nítida y liviana. */
export const LADO_VISTA_AJUSTE = 1280
/** Máximo sugerido de páginas por trabajo en móvil (ADR 0003). */
export const MAXIMO_PAGINAS = 30

export interface Recorte {
  id: string
  ancho: number
  alto: number
  /** Con qué se hizo, para saber si sigue vigente. */
  firma: string
}

/** Una foto del trabajo: una cara del carné o una página del documento. */
export interface Foto {
  clave: number
  /** Imagen de trabajo en el worker; las esquinas están en sus coordenadas. */
  original: { id: string; ancho: number; alto: number }
  /** JPEG reducido del original para el editor de esquinas (`blob:`). */
  vista: string
  esquinas: Esquinas
  rotacion: Giro
  automatica: boolean
  recorte?: Recorte
}

/** Imagen final (recortada y mejorada) lista para la vista previa y el PDF. */
export interface ImagenFinal {
  url: string
  datos: Uint8Array
  tipo: ImagenExportada['tipo']
  ancho: number
  alto: number
}

/** Hoja con URLs (la `VistaHoja` de la interfaz), igual que `PaginaPdf` sin bytes. */
export interface HojaConUrls {
  papel: MedidaMm
  imagenes: readonly { rect: PaginaPdf['imagenes'][number]['rect']; url?: string }[]
  lineasCorte: PaginaPdf['lineasCorte']
}

export type ErrorSesion = 'cargar' | 'recortar' | 'mejorar' | 'pdf'

/** Ajustes de filtro efectivos según el modo de color de la copia. */
export function ajustesParaColor(ajustes: AjustesFiltro, color: ColorCopia): AjustesFiltro {
  if (color === 'color') return ajustes
  const filtro: Filtro = color
  return { ...ajustes, filtro }
}

function firmaRecorte(foto: Foto, medida?: MedidaMm): string {
  return JSON.stringify([foto.original.id, foto.esquinas, foto.rotacion, medida ?? null])
}

function firmaAjustes(a: AjustesFiltro): string {
  return `${a.filtro}|${a.brillo}|${a.contraste}`
}

/** Esquinas en el orden que deja el recorte ya girado (como `esquinasParaRecorte` de Ajustar). */
export function esquinasGiradas(esquinas: Esquinas, rotacion: Giro): Esquinas {
  const n = rotacion / 90
  return [0, 1, 2, 3].map((i) => esquinas[(i + 4 - n) % 4]!) as Esquinas
}

export class Sesion {
  tipo = $state<TipoTrabajo>('carne')
  caras = $state<Record<Cara, Foto | null>>({ frente: null, reverso: null })
  paginas = $state<Foto[]>([])
  ajustesCaras = $state<Record<Cara, AjustesFiltro>>({
    frente: { ...AJUSTES_POR_DEFECTO },
    reverso: { ...AJUSTES_POR_DEFECTO },
  })
  ajustesDocumento = $state<AjustesFiltro>({ ...AJUSTES_POR_DEFECTO })
  /** Hay trabajo que se perdería al cerrar (para avisar antes de salir). */
  sinGuardar = $state(false)

  #motor: MotorImagen | null = null
  #crearMotor: () => MotorImagen
  #siguiente = 1
  /** Imágenes finales por foto y ajustes. Cada una tiene su URL `blob:`. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- caché interna: no se dibuja
  #finales = new Map<string, ImagenFinal>()
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- caché interna: no se dibuja
  #porUrl = new Map<string, ImagenFinal>()

  constructor(crearMotor: () => MotorImagen = crearMotorImagen) {
    this.#crearMotor = crearMotor
  }

  get motor(): MotorImagen {
    this.#motor ??= this.#crearMotor()
    return this.#motor
  }

  /** Fotos del trabajo actual, en orden. */
  get fotos(): Foto[] {
    if (this.tipo === 'documento') return this.paginas
    return [this.caras.frente, this.caras.reverso].filter((f): f is Foto => !!f)
  }

  /** true si todas las fotos del trabajo tienen recorte. */
  get recortadas(): boolean {
    const fotos = this.fotos
    if (this.tipo === 'carne' && (!this.caras.frente || !this.caras.reverso)) return false
    return fotos.length > 0 && fotos.every((f) => f.recorte)
  }

  /** Detección para la cámara en vivo (Capturar). */
  detectarEnVivo = (cuadro: Pixeles): Promise<Deteccion | null> => this.motor.detectarEnVivo(cuadro)

  /** Vista previa para Mejorar (el motor es «último gana»). */
  vistaPrevia = (id: string, ajustes: AjustesFiltro, maxLado?: number) =>
    this.motor.vistaPrevia(id, $state.snapshot(ajustes), maxLado)

  /** Carga una foto en el motor y busca sus bordes. */
  async cargar(archivo: Blob): Promise<Foto> {
    const original = await this.motor.cargar(archivo)
    try {
      const [deteccion, vista] = await Promise.all([
        this.motor.detectar(original.id),
        this.#vistaOriginal(original.id),
      ])
      this.sinGuardar = true
      return {
        clave: this.#siguiente++,
        original,
        vista,
        esquinas: deteccion.esquinas,
        rotacion: 0,
        automatica: deteccion.automatica,
      }
    } catch (e) {
      await this.motor.liberar(original.id)
      throw e
    }
  }

  /** Pone una foto como cara del carné (reemplaza la anterior). */
  ponerCara(cara: Cara, foto: Foto): void {
    const anterior = this.caras[cara]
    this.caras[cara] = foto
    if (anterior) void this.#soltar(anterior)
  }

  agregarPagina(foto: Foto): void {
    this.paginas.push(foto)
  }

  quitarPagina(indice: number): void {
    const [foto] = this.paginas.splice(indice, 1)
    if (foto) void this.#soltar(foto)
  }

  /** Vuelve a buscar los bordes de una foto (tecla AUTO). */
  detectar(foto: Foto): Promise<Deteccion> {
    return this.motor.detectar(foto.original.id)
  }

  /** Guarda las esquinas y el giro que eligió la persona. */
  ajustar(foto: Foto, cambio: { esquinas: Esquinas; rotacion: Giro; automatica: boolean }): void {
    foto.esquinas = $state.snapshot(cambio.esquinas)
    foto.rotacion = cambio.rotacion
    foto.automatica = cambio.automatica
  }

  /**
   * Endereza la foto. Con `medida` (carné) el recorte toma la proporción
   * exacta del documento; sin ella (documento), la de la foto.
   */
  async recortar(foto: Foto, medida?: MedidaMm): Promise<Recorte> {
    const firma = firmaRecorte(foto, medida)
    if (foto.recorte?.firma === firma) return foto.recorte
    // Las listas de $state son proxies: al worker solo van copias planas.
    const r = await this.motor.recortar(
      foto.original.id,
      esquinasGiradas($state.snapshot(foto.esquinas), foto.rotacion),
      medida ? { medida: $state.snapshot(medida) } : {},
    )
    const anterior = foto.recorte
    foto.recorte = { ...r, firma }
    if (anterior) await this.#soltarRecorte(anterior)
    return foto.recorte
  }

  /** Ajustes de mejora que corresponden a una foto. */
  ajustesDe(foto: Foto): AjustesFiltro {
    if (this.tipo === 'documento') return this.ajustesDocumento
    return this.caras.reverso === foto ? this.ajustesCaras.reverso : this.ajustesCaras.frente
  }

  /** Imagen final de una foto ya recortada, con sus ajustes y el modo de color. */
  async final(foto: Foto, color: ColorCopia = 'color'): Promise<ImagenFinal> {
    const recorte = foto.recorte
    if (!recorte) throw new Error('La foto no tiene recorte')
    const ajustes = $state.snapshot(ajustesParaColor(this.ajustesDe(foto), color))
    const clave = `${recorte.id}|${firmaAjustes(ajustes)}`
    const guardada = this.#finales.get(clave)
    if (guardada) return guardada
    // JPEG al 85 %: el PDF de una cédula a 300 DPI queda en unos cientos de KB.
    const e = await this.motor.exportar(recorte.id, ajustes, 0.85)
    const datos = e.bytes
    const url = URL.createObjectURL(new Blob([datos as Uint8Array<ArrayBuffer>], { type: e.tipo }))
    const final: ImagenFinal = { url, datos, tipo: e.tipo, ancho: e.ancho, alto: e.alto }
    this.#finales.set(clave, final)
    this.#porUrl.set(url, final)
    return final
  }

  /**
   * Convierte las hojas de la vista previa (con URLs de imágenes en color) en
   * páginas para el PDF, con el modo de color pedido.
   */
  async paginasPdf(hojas: readonly HojaConUrls[], color: ColorCopia): Promise<PaginaPdf[]> {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- caché interna: no se dibuja
    const variantes = new Map<string, ImagenFinal>()
    const resolver = async (url: string): Promise<ImagenFinal> => {
      const previa = variantes.get(url)
      if (previa) return previa
      const base = this.#porUrl.get(url)
      if (!base) throw new Error('Imagen desconocida en la hoja')
      let final = base
      if (color !== 'color') {
        const foto = this.fotos.find((f) => f.recorte && this.#esFinalDe(f, base))
        if (foto) final = await this.final(foto, color)
      }
      variantes.set(url, final)
      return final
    }
    const paginas: PaginaPdf[] = []
    for (const h of hojas) {
      const imagenes: PaginaPdf['imagenes'] = []
      for (const img of h.imagenes) {
        if (!img.url) continue
        const f = await resolver(img.url)
        imagenes.push({ rect: img.rect, datos: f.datos, tipo: f.tipo })
      }
      paginas.push({ papel: h.papel, imagenes, lineasCorte: h.lineasCorte })
    }
    return paginas
  }

  async generarPdf(hojas: readonly HojaConUrls[], color: ColorCopia): Promise<Blob> {
    const [{ generarPdf }, paginas] = await Promise.all([
      import('../adapters/pdf'),
      this.paginasPdf(hojas, color),
    ])
    const bytes = await generarPdf(paginas)
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
  }

  async generarJpeg(hojas: readonly HojaConUrls[], color: ColorCopia): Promise<Blob[]> {
    const [{ hojaAJpeg }, paginas] = await Promise.all([
      import('../adapters/hoja'),
      this.paginasPdf(hojas, color),
    ])
    const salida: Blob[] = []
    for (const p of paginas) salida.push(await hojaAJpeg(p))
    return salida
  }

  /** Cambia entre carné y documento sin perder lo que ya se capturó. */
  cambiarTipo(tipo: TipoTrabajo): void {
    this.tipo = tipo
  }

  /** Borra todo: fotos, recortes, imágenes finales y el worker (ADR 0007). */
  async borrarTodo(): Promise<void> {
    for (const f of this.#finales.values()) URL.revokeObjectURL(f.url)
    this.#finales.clear()
    this.#porUrl.clear()
    for (const f of [...this.paginas, this.caras.frente, this.caras.reverso]) {
      if (f) URL.revokeObjectURL(f.vista)
    }
    this.caras = { frente: null, reverso: null }
    this.paginas = []
    this.ajustesCaras = { frente: { ...AJUSTES_POR_DEFECTO }, reverso: { ...AJUSTES_POR_DEFECTO } }
    this.ajustesDocumento = { ...AJUSTES_POR_DEFECTO }
    this.sinGuardar = false
    const motor = this.#motor
    this.#motor = null
    await motor?.cerrar()
  }

  #esFinalDe(foto: Foto, final: ImagenFinal): boolean {
    const id = foto.recorte?.id
    if (!id) return false
    for (const [clave, f] of this.#finales) if (f === final) return clave.startsWith(`${id}|`)
    return false
  }

  async #vistaOriginal(id: string): Promise<string> {
    // La vista sale del mismo motor que las esquinas: así coinciden siempre,
    // también con la orientación EXIF de los iPhone.
    for (let intento = 0; intento < 3; intento++) {
      const p = await this.motor.vistaPrevia(id, undefined, LADO_VISTA_AJUSTE)
      if (p) return URL.createObjectURL(await pixelesAJpeg(p))
    }
    throw new Error('El motor está ocupado')
  }

  async #soltarRecorte(r: Recorte): Promise<void> {
    for (const [clave, f] of this.#finales) {
      if (clave.startsWith(`${r.id}|`)) {
        URL.revokeObjectURL(f.url)
        this.#finales.delete(clave)
        this.#porUrl.delete(f.url)
      }
    }
    await this.motor.liberar(r.id)
  }

  async #soltar(foto: Foto): Promise<void> {
    URL.revokeObjectURL(foto.vista)
    if (foto.recorte) await this.#soltarRecorte(foto.recorte)
    await this.motor.liberar(foto.original.id)
  }
}
