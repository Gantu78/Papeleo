/**
 * Textos de la pantalla Capturar. Viven aquí mientras otras pantallas se
 * construyen en paralelo; la integración los mueve a `src/i18n/es.ts`
 * (`es.capturar`) sin cambiar las claves.
 */
export const textosCapturar = {
  region: 'Cámara',
  lcdCamara: 'CÁMARA',
  bordesAuto: 'BORDES: AUTO',
  bordesNo: 'BORDES: —',
  detectado: 'DOCUMENTO DETECTADO',
  buscando: 'BUSCANDO DOCUMENTO…',
  encendiendo: 'ENCENDIENDO CÁMARA…',
  luzOk: 'LUZ OK',
  pocaLuz: 'POCA LUZ',
  errores: {
    'no-soportada': 'ESTE NAVEGADOR NO MUESTRA LA CÁMARA AQUÍ. USA FOTO O GALERÍA.',
    denegada: 'SIN PERMISO DE CÁMARA. ACTÍVALO EN EL NAVEGADOR O USA FOTO.',
    'sin-camara': 'NO SE ENCONTRÓ CÁMARA. USA GALERÍA O ARCHIVOS.',
    ocupada: 'OTRA APP ESTÁ USANDO LA CÁMARA. CIÉRRALA O USA FOTO.',
    desconocido: 'NO SE PUDO ABRIR LA CÁMARA. USA FOTO O GALERÍA.',
  },
  reintentar: 'REINTENTAR',
  reintentarAccesible: 'Volver a intentar abrir la cámara',
  caraFrente: 'FRENTE',
  caraReverso: 'REVERSO',
  /** Pie del LCD en modo carné: «CARA: FRENTE (1/2)». */
  caraActual: (cara: string, n: number) => `CARA: ${cara} (${n}/2)`,
  /** Pie del LCD en modo documento. */
  paginas: (n: number) => (n === 1 ? '1 PÁGINA' : `${n} PÁGINAS`),
  queEscaneas: 'QUÉ VAS A ESCANEAR',
  modoCarne: 'CARNÉ 2 CARAS',
  modoCarneAccesible: 'Carné de dos caras',
  modoDocumento: 'DOCUMENTO',
  modoDocumentoAccesible: 'Documento de una o varias páginas',
  tipoDocumento: 'TIPO DE DOCUMENTO',
  /** Medida corta para el display: «85,6×54». */
  medida: (ancho: number, alto: number) =>
    `${ancho.toLocaleString('es-CO')}×${alto.toLocaleString('es-CO')}`,
  selectorCara: 'CARA',
  capturada: '✓',
  caraCapturadaAccesible: 'capturada',
  galeria: 'GALERÍA',
  galeriaAccesible: 'Elegir foto de la galería',
  archivos: 'ARCHIVOS',
  archivosAccesible: 'Elegir archivo de imagen',
  foto: 'FOTO',
  fotoAccesible: (cara: string | null) => (cara ? `Tomar foto del ${cara}` : 'Tomar foto'),
  tomando: 'TOMANDO FOTO…',
  capturadaAviso: (cara: string | null) => (cara ? `${cara} CAPTURADO` : 'PÁGINA CAPTURADA'),
  archivoNoValido: 'ESE ARCHIVO NO ES UNA IMAGEN.',
} as const

/** Nombres de cara en minúsculas para lectores de pantalla. */
export const carasAccesibles = { frente: 'frente', reverso: 'reverso' } as const
