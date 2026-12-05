/** Textos de la interfaz en español. Ningún texto visible va escrito en los componentes. */
export const es = {
  app: {
    nombre: 'PAPELEO',
    modelo: 'MODELO PL-1',
    listo: 'LISTO',
    lema: 'Tus documentos no salen de este dispositivo.',
    enConstruccion: 'Panel en construcción (v0.1).',
  },
  hojaPrueba: {
    titulo: 'PAPELEO · Hoja de prueba de impresión',
    instrucciones: [
      'Imprime esta hoja al 100 % o "tamaño real". No uses "ajustar a la página".',
      'Mide las reglas con una regla de verdad: cada centímetro debe medir 10 mm.',
      'El rectángulo gris debe medir 85,6 × 54 mm, como una cédula o una tarjeta.',
      'Las marcas de las esquinas están a 10 mm de cada borde.',
      'Si algo se desvía más de 1 mm, revisa la escala en la configuración de impresión.',
    ],
    rectangulo: 'ID-1 · 85,6 × 54 mm',
    unidadRegla: 'cm',
    papel: 'Papel:',
  },
} as const
