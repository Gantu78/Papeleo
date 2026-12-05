/**
 * Hojas del flujo «documento a PDF de varias páginas» (ADR 0003): cada página
 * recortada va centrada en su hoja, lo más grande posible dentro del margen, sin
 * deformarse. El resultado sirve para la vista previa y para el PDF.
 */
import type { MedidaMm, RectanguloMm } from '../../../core/types'
import type { VistaHoja } from '../maquetar/tipos'
import type { PaginaDocumento } from './tipos'

/** Mismo margen por defecto que la disposición de la cédula (src/core, MARGEN_MM). */
export const MARGEN_DOCUMENTO_MM = 10

/** Rectángulo centrado más grande con la proporción ancho/alto dentro del área imprimible. */
export function encajar(
  proporcion: { ancho: number; alto: number },
  papel: MedidaMm,
  margen = MARGEN_DOCUMENTO_MM,
): RectanguloMm {
  if (!(proporcion.ancho > 0 && proporcion.alto > 0)) throw new RangeError('proporción no válida')
  const areaAncho = papel.ancho - 2 * margen
  const areaAlto = papel.alto - 2 * margen
  if (!(areaAncho > 0 && areaAlto > 0)) throw new RangeError('el margen no deja área imprimible')
  const factor = Math.min(areaAncho / proporcion.ancho, areaAlto / proporcion.alto)
  const ancho = proporcion.ancho * factor
  const alto = proporcion.alto * factor
  return { x: (papel.ancho - ancho) / 2, y: (papel.alto - alto) / 2, ancho, alto }
}

/** Una hoja por página, en el mismo orden. */
export function hojasDeDocumento(
  paginas: readonly PaginaDocumento[],
  papel: MedidaMm,
  etiqueta: (n: number) => string,
  margen = MARGEN_DOCUMENTO_MM,
): VistaHoja[] {
  return paginas.map((p, i) => ({
    papel,
    imagenes: [{ rect: encajar(p, papel, margen), etiqueta: etiqueta(i + 1), url: p.url }],
    lineasCorte: [],
  }))
}

/** Peso legible con coma decimal: 1 500 000 → «1,4 MB»; 85 000 → «83 KB». */
export function formatoPeso(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}
