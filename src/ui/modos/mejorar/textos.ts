/**
 * Textos de la pantalla Mejorar.
 *
 * Provisional: la regla es que todos los textos vivan en `src/i18n/es.ts`,
 * pero esta tarea solo es dueña de `src/ui/modos/mejorar/`. El hilo de
 * integración debe moverlos a `es.mejorar` y cambiar el import de los
 * componentes. Ningún componente de esta carpeta escribe texto visible
 * fuera de aquí.
 */
export const textosMejorar = {
  region: 'Mejorar imagen',
  vistaPrevia: 'VISTA PREVIA',
  filtroActual: 'FILTRO:',
  filtros: {
    titulo: 'FILTRO',
    original: 'ORIGINAL',
    documento: 'DOCUMENTO',
    gris: 'GRIS',
    byn: 'B/N',
  },
  filtrosAccesibles: {
    original: 'Original',
    documento: 'Documento',
    gris: 'Gris',
    byn: 'Blanco y negro',
  },
  caras: {
    titulo: 'CARA',
    frente: 'FRENTE',
    reverso: 'REVERSO',
    vincular: 'IGUAL EN AMBAS',
    vincularDescripcion: 'Aplica el mismo filtro, brillo y contraste al frente y al reverso.',
  },
  carasAccesibles: {
    frente: 'frente',
    reverso: 'reverso',
  },
  brillo: 'BRILLO',
  contraste: 'CONTRASTE',
  restablecer: 'RESTAB.',
  restablecerAccesible: 'Restablecer filtro, brillo y contraste',
  siguiente: 'SIGUIENTE ▸',
  siguienteAccesible: 'Siguiente',
  sinImagen: 'SIN IMAGEN',
  estado: {
    procesando: 'PROCESANDO…',
    listo: 'LISTO',
    error: 'NO SE PUDO PROCESAR',
  },
  descripcionVista: (cara: string, filtro: string) => `Vista previa del ${cara}, filtro ${filtro}`,
  editarCara: (cara: string) => `Editar el ${cara}`,
} as const
