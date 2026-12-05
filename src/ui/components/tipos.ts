/** Tipos públicos de los componentes del panel. */

export type ColorLed = 'ambar' | 'verde' | 'rojo'

/** `tecla`: tecla beige; `copiar`: acción principal verde; `borrar`: acción destructiva roja. */
export type VarianteBoton = 'tecla' | 'copiar' | 'borrar'

export type TamanoBoton = 'chico' | 'normal' | 'grande'

/** `segmentos`: selector deslizante sobre placa oscura; `teclas`: teclas con LED. */
export type VarianteBandeja = 'segmentos' | 'teclas'

export interface OpcionBandeja<T extends string = string> {
  valor: T
  /** Texto visible (corto, en mayúsculas como la serigrafía del panel). */
  etiqueta: string
  /** Nombre completo para lectores de pantalla si la etiqueta va abreviada. */
  etiquetaAccesible?: string
  deshabilitada?: boolean
}
