/**
 * Puertas a las APIs del dispositivo para la interfaz. La UI no importa
 * adaptadores (ADR 0012): los recibe de aquí.
 */
export { crearCamaraNavegador } from '../adapters/camara'
export { compartirArchivo, descargar, puedeCompartirArchivos } from '../adapters/compartir'
