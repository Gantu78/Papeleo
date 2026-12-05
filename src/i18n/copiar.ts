/**
 * Textos del modo Copiar. Archivo aparte de es.ts para que las pantallas de la
 * segunda oleada no choquen al editar el mismo objeto; la integración puede
 * fusionarlo en `es` (es.copiar).
 */
export const textosCopiar = {
  region: 'Copiar: descargar, imprimir o compartir',
  listo: 'LISTO PARA COPIAR',
  generando: 'GENERANDO…',
  hojas: (n: number) => (n === 1 ? '1 HOJA' : `${n} HOJAS`),
  hojaDe: (n: number, total: number) => `Hoja ${n} de ${total}`,
  anterior: 'Hoja anterior',
  siguiente: 'Hoja siguiente',
  avisoTamanoReal: 'Al imprimir, elige «Tamaño real» o «100\u00a0%», no «Ajustar a la página».',
  descargarPdf: 'DESCARGAR PDF',
  imprimir: 'IMPRIMIR',
  compartir: 'COMPARTIR',
  guardarJpg: 'GUARDAR JPG',
  sinCompartir: 'Este navegador no permite compartir archivos: se descargará el PDF.',
  privacidad: 'Nada salió de tu equipo. Al cerrar, todo se borra.',
  nuevaCopia: 'NUEVA COPIA',
  borrarTodo: 'BORRAR TODO',
  confirmarBorrar: '¿SEGURO? PULSA OTRA VEZ',
  confirmarBorrarAccesible: 'Pulsa otra vez para borrar todas las imágenes y el PDF.',
  error: {
    pdf: 'No se pudo crear el PDF. Inténtalo de nuevo.',
    imprimir: 'No se pudo abrir la impresión. Descarga el PDF e imprímelo.',
    compartir: 'No se pudo compartir. Descarga el PDF y envíalo.',
    jpg: 'No se pudo guardar la imagen. Inténtalo de nuevo.',
  },
  modoColor: { color: 'COLOR', gris: 'GRIS', byn: 'B/N' },
  porCiento: '%',
  separador: ' · ',
} as const
