/**
 * Hoja de prueba de impresión (ADR 0004): reglas en mm y un rectángulo ID-1 a
 * tamaño real para comprobar que la impresora respeta la escala (±1 mm).
 *
 * `disenarHojaPrueba` es puro y devuelve la geometría en mm; `generarHojaPrueba`
 * la dibuja con pdf-lib. Así la geometría se prueba sin interpretar el PDF.
 */
import type { PDFFont } from '@cantoo/pdf-lib'
import type { MedidaMm, Papel } from '../../core/types'
import { mmAPuntos } from '../../core/unidades'
import {
  cargarPdfLib,
  crearDocumento,
  dibujarSegmento,
  guardar,
  rellenarRectangulo,
  type Trazo,
} from './documento'
import { puntoAPdf } from './geometria'
import type { RectanguloMm, SegmentoMm } from './tipos'

/** Textos de la hoja. Vienen de src/i18n/es.ts (`es.hojaPrueba`). */
export interface TextosHojaPrueba {
  titulo: string
  instrucciones: readonly string[]
  rectangulo: string
  unidadRegla: string
  papel: string
}

/** Tamaño ISO/IEC 7810 ID-1 (cédula digital, tarjetas). */
export const ID1: MedidaMm = { ancho: 85.6, alto: 54 }

/** Distancia de las marcas de esquina a cada borde. */
export const MARGEN_ESQUINAS_MM = 10
const LARGO_ESQUINA_MM = 6
const GROSOR_MM = 0.15

const TICK_MM = 2
const TICK_MEDIO_MM = 3.5
const TICK_CM_MM = 5

export interface LineaDiseno {
  segmento: SegmentoMm
  trazo: Trazo
}

export interface TextoDiseno {
  texto: string
  /** Posición de la línea base, en mm desde arriba a la izquierda. */
  x: number
  y: number
  tamanoPt: number
  alineacion: 'izquierda' | 'centro'
  /** Ancho máximo en mm: si el texto no cabe, se reduce la letra. */
  anchoMaxMm: number
}

export interface Regla {
  orientacion: 'horizontal' | 'vertical'
  /** Origen (marca del 0) en mm. */
  x: number
  y: number
  largoMm: number
}

export interface DisenoHojaPrueba {
  papel: MedidaMm
  rectanguloId1: RectanguloMm
  reglas: Regla[]
  lineas: LineaDiseno[]
  textos: TextoDiseno[]
}

function formatoMm(n: number): string {
  return String(Math.round(n * 10) / 10).replace('.', ',')
}

function marcasRegla(r: Regla): LineaDiseno[] {
  const lineas: LineaDiseno[] = []
  const trazo = { grosorMm: GROSOR_MM }
  const fin = (d: number) =>
    r.orientacion === 'horizontal' ? { x: r.x + d, y: r.y } : { x: r.x, y: r.y + d }
  // Línea base de la regla.
  const a = fin(0)
  const b = fin(r.largoMm)
  lineas.push({ segmento: { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, trazo })
  for (let mm = 0; mm <= r.largoMm; mm++) {
    const largo = mm % 10 === 0 ? TICK_CM_MM : mm % 5 === 0 ? TICK_MEDIO_MM : TICK_MM
    const p = fin(mm)
    const segmento =
      r.orientacion === 'horizontal'
        ? { x1: p.x, y1: p.y, x2: p.x, y2: p.y + largo }
        : { x1: p.x, y1: p.y, x2: p.x + largo, y2: p.y }
    lineas.push({ segmento, trazo })
  }
  return lineas
}

function marcasEsquinas(papel: MedidaMm): LineaDiseno[] {
  const m = MARGEN_ESQUINAS_MM
  const l = LARGO_ESQUINA_MM
  const trazo = { grosorMm: GROSOR_MM }
  const { ancho: w, alto: h } = papel
  const esquinas: [number, number, number, number][] = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ]
  return esquinas.flatMap(([x, y, dx, dy]) => [
    { segmento: { x1: x, y1: y, x2: x + dx * l, y2: y }, trazo },
    { segmento: { x1: x, y1: y, x2: x, y2: y + dy * l }, trazo },
  ])
}

/** Calcula la geometría de la hoja de prueba para un papel. Todo en mm. */
export function disenarHojaPrueba(papel: Papel, textos: TextosHojaPrueba): DisenoHojaPrueba {
  const { ancho, alto } = papel.medida
  const margen = ancho >= 148 ? 20 : 14
  const anchoUtil = ancho - 2 * margen
  const textosDiseno: TextoDiseno[] = []

  textosDiseno.push({
    texto: textos.titulo,
    x: margen,
    y: margen + 4,
    tamanoPt: 14,
    alineacion: 'izquierda',
    anchoMaxMm: anchoUtil,
  })
  let y = margen + 12
  for (const linea of textos.instrucciones) {
    textosDiseno.push({
      texto: linea,
      x: margen,
      y,
      tamanoPt: 9.5,
      alineacion: 'izquierda',
      anchoMaxMm: anchoUtil,
    })
    y += 5
  }

  // Regla horizontal: en centímetros enteros, hasta 18 cm.
  const reglas: Regla[] = []
  const yRegla = y + 6
  const largoH = Math.min(180, Math.floor(anchoUtil / 10) * 10)
  reglas.push({ orientacion: 'horizontal', x: margen, y: yRegla, largoMm: largoH })
  for (let cm = 0; cm <= largoH / 10; cm++) {
    textosDiseno.push({
      texto: String(cm),
      x: margen + cm * 10,
      y: yRegla + TICK_CM_MM + 3.5,
      tamanoPt: 7,
      alineacion: 'centro',
      anchoMaxMm: 8,
    })
  }
  textosDiseno.push({
    texto: textos.unidadRegla,
    x: margen + largoH + 3,
    y: yRegla + TICK_CM_MM - 1,
    tamanoPt: 7,
    alineacion: 'izquierda',
    anchoMaxMm: 10,
  })

  // Rectángulo ID-1 centrado.
  const rectanguloId1: RectanguloMm = {
    x: (ancho - ID1.ancho) / 2,
    y: yRegla + 18,
    ancho: ID1.ancho,
    alto: ID1.alto,
  }
  textosDiseno.push({
    texto: textos.rectangulo,
    x: ancho / 2,
    y: rectanguloId1.y + ID1.alto / 2 + 1.5,
    tamanoPt: 10,
    alineacion: 'centro',
    anchoMaxMm: ID1.ancho - 6,
  })

  // Regla vertical debajo del rectángulo, si hay sitio (mínimo 3 cm).
  const yPie = alto - MARGEN_ESQUINAS_MM - 4
  const yVertical = rectanguloId1.y + ID1.alto + 10
  const largoV = Math.min(100, Math.floor((yPie - 8 - yVertical) / 10) * 10)
  if (largoV >= 30) {
    reglas.push({ orientacion: 'vertical', x: margen, y: yVertical, largoMm: largoV })
    for (let cm = 0; cm <= largoV / 10; cm++) {
      textosDiseno.push({
        texto: String(cm),
        x: margen + TICK_CM_MM + 2,
        y: yVertical + cm * 10 + 1.2,
        tamanoPt: 7,
        alineacion: 'izquierda',
        anchoMaxMm: 8,
      })
    }
  }

  textosDiseno.push({
    texto: `${textos.papel} ${papel.nombre} (${formatoMm(ancho)} × ${formatoMm(alto)} mm)`,
    x: ancho / 2,
    y: yPie,
    tamanoPt: 8,
    alineacion: 'centro',
    anchoMaxMm: ancho - 2 * (MARGEN_ESQUINAS_MM + LARGO_ESQUINA_MM + 2),
  })

  return {
    papel: papel.medida,
    rectanguloId1,
    reglas,
    lineas: [...reglas.flatMap(marcasRegla), ...marcasEsquinas(papel.medida)],
    textos: textosDiseno,
  }
}

/** Tamaño de letra que hace caber el texto en `anchoMaxMm`. */
export function tamanoQueCabe(fuente: PDFFont, t: TextoDiseno): number {
  const anchoPt = fuente.widthOfTextAtSize(t.texto, t.tamanoPt)
  const maxPt = mmAPuntos(t.anchoMaxMm)
  return anchoPt <= maxPt ? t.tamanoPt : t.tamanoPt * (maxPt / anchoPt)
}

export interface OpcionesHojaPrueba {
  papel: Papel
  textos: TextosHojaPrueba
}

/** Genera el PDF de la hoja de prueba (una página). */
export async function generarHojaPrueba({
  papel,
  textos,
}: OpcionesHojaPrueba): Promise<Uint8Array> {
  const diseno = disenarHojaPrueba(papel, textos)
  const { ancho, alto } = diseno.papel
  const lib = await cargarPdfLib()
  const doc = await crearDocumento(lib)
  // Fuente estándar (Helvetica): no se incrusta ni se descarga nada.
  const fuente = await doc.embedFont(lib.StandardFonts.Helvetica)
  const pagina = doc.addPage([mmAPuntos(ancho), mmAPuntos(alto)])

  rellenarRectangulo(lib, pagina, alto, diseno.rectanguloId1, 0.82)
  for (const l of diseno.lineas) dibujarSegmento(lib, pagina, alto, l.segmento, l.trazo)

  for (const t of diseno.textos) {
    const size = tamanoQueCabe(fuente, t)
    const anchoPt = fuente.widthOfTextAtSize(t.texto, size)
    const p = puntoAPdf(t.x, t.y, alto)
    const x = t.alineacion === 'centro' ? p.x - anchoPt / 2 : p.x
    pagina.drawText(t.texto, { x, y: p.y, size, font: fuente, color: lib.grayscale(0) })
  }

  return guardar(doc)
}
