/**
 * Punto de entrada del Web Worker. Expone el motor por Comlink y transfiere
 * (sin copiar) los píxeles y bytes que salen hacia el hilo principal.
 */
import * as Comlink from 'comlink'
import { detectarConScanic, LADO_DETECCION } from '../adapters/scanic'
import type { AjustesFiltro, Pixeles } from './contrato'
import { crearLienzo } from './lienzo'
import { Motor } from './motor'

class MotorWorker extends Motor {
  override vistaPrevia(id: string, ajustes?: AjustesFiltro, maxLado?: number): Pixeles {
    const p = super.vistaPrevia(id, ajustes, maxLado)
    return Comlink.transfer(p, [p.datos.buffer])
  }

  override procesar(id: string, ajustes: AjustesFiltro): Pixeles {
    const p = super.procesar(id, ajustes)
    return Comlink.transfer(p, [p.datos.buffer])
  }

  override async exportar(id: string, ajustes: AjustesFiltro, calidad?: number) {
    const r = await super.exportar(id, ajustes, calidad)
    return Comlink.transfer(r, [r.bytes.buffer])
  }
}

const motor = new MotorWorker({
  detectar: detectarConScanic,
  ladoDeteccion: LADO_DETECCION,
  lienzo: crearLienzo(),
})

Comlink.expose(motor)

export type ApiMotor = MotorWorker
