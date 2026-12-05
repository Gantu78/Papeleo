/**
 * Adaptador PDF (hito 3). Importa este módulo de forma diferida desde src/app:
 * pdf-lib solo se descarga al generar un PDF.
 */
export { generarPdf, ErrorPdf, TRAZO_CORTE } from './generar'
export {
  generarHojaPrueba,
  disenarHojaPrueba,
  ID1,
  MARGEN_ESQUINAS_MM,
  type DisenoHojaPrueba,
  type OpcionesHojaPrueba,
  type TextosHojaPrueba,
} from './hojaPrueba'
export { quitarMetadatosJpeg } from './metadatos'
export { rectanguloAPdf, puntoAPdf, cabeEnHoja } from './geometria'
export type { ImagenColocada, PaginaPdf, RectanguloMm, SegmentoMm, TipoImagen } from './tipos'
