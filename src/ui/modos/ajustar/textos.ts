/**
 * Textos de la pantalla Ajustar. Viven aquí mientras otras pantallas se
 * construyen en paralelo; la integración los mueve a `src/i18n/es.ts`
 * (`es.ajustar`) sin cambiar las claves.
 */
export const textosAjustar = {
  region: 'Ajuste de esquinas',
  titulo: 'AJUSTE DE ESQUINAS',
  caras: { frente: 'FRENTE', reverso: 'REVERSO' },
  pagina: (n: number) => `PÁGINA ${n}`,
  bordesAuto: 'BORDES: AUTO',
  bordesManual: 'BORDES: MANUAL',
  giro: (grados: number) => `GIRO ${grados}°`,
  ayuda: 'ARRASTRA LOS PUNTOS SI EL BORDE NO QUEDÓ BIEN',
  invalido: 'LAS ESQUINAS SE CRUZAN O ESTÁN MUY JUNTAS',
  sinFoto: 'NO HAY FOTO. VUELVE A CAPTURAR.',
  detectando: 'BUSCANDO BORDES…',
  detectado: 'BORDES ENCONTRADOS',
  noDetectado: 'NO SE ENCONTRÓ EL BORDE: AJÚSTALO A MANO',
  errorDeteccion: 'NO SE PUDO DETECTAR. AJUSTA A MANO.',
  girar: '↻ GIRAR',
  girarAccesible: 'Girar 90 grados a la derecha',
  auto: 'AUTO',
  autoAccesible: 'Detectar bordes automáticamente',
  repetir: 'REPETIR',
  repetirAccesible: 'Repetir la foto',
  siguiente: 'SIGUIENTE ▸',
  siguienteAccesible: 'Siguiente',
  selectorCara: 'CARA',
  caraLista: '✓',
  lupa: 'Lupa',
  /** Nombre de cada asa según dónde se ve en pantalla. */
  posiciones: [
    'arriba a la izquierda',
    'arriba a la derecha',
    'abajo a la derecha',
    'abajo a la izquierda',
  ],
  esquina: (posicion: string) => `Esquina ${posicion}`,
  instrucciones: 'Arrástrala o muévela con las flechas. Con Mayús, en pasos grandes.',
} as const
