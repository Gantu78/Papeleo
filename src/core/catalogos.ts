/**
 * Acceso tipado a los catálogos de papeles y documentos (src/core/data/).
 */
import papelesJson from './data/papeles.json'
import documentosJson from './data/documentos.json'
import { esMedidaPositiva } from './medidas'
import type { MedidaMm, Papel, TipoDocumento } from './types'

/** Papel por defecto: Carta, el más usado en Colombia. */
export const PAPEL_POR_DEFECTO = 'carta'

/**
 * Documento por defecto: cédula digital colombiana. Su medida (ID-1, 85,6 × 54 mm)
 * está por confirmar con regla (ADR 0004).
 */
export const DOCUMENTO_POR_DEFECTO = 'cedula-co-digital'

/** Id reservado para la medida que escribe el usuario. */
export const ID_PERSONALIZADO = 'personalizado'

const papeles: readonly Papel[] = papelesJson
const documentos: readonly TipoDocumento[] = documentosJson

/** Todos los papeles, en el orden del catálogo. */
export function listarPapeles(): readonly Papel[] {
  return papeles
}

/** Todos los tipos de documento, en el orden del catálogo. */
export function listarDocumentos(): readonly TipoDocumento[] {
  return documentos
}

/** Papel por id, o undefined si no existe. */
export function buscarPapel(id: string): Papel | undefined {
  return papeles.find((p) => p.id === id)
}

/** Tipo de documento por id, o undefined si no existe. */
export function buscarDocumento(id: string): TipoDocumento | undefined {
  return documentos.find((d) => d.id === id)
}

/** Problemas de un catálogo: ids repetidos, vacíos o reservados, y medidas no positivas. */
export function validarCatalogo(
  elementos: readonly { id: string; nombre: string; medida: MedidaMm }[],
): string[] {
  const errores: string[] = []
  const vistos = new Set<string>()
  for (const e of elementos) {
    if (!e.id || !e.nombre) errores.push(`id o nombre vacío: "${e.id}"`)
    if (e.id === ID_PERSONALIZADO) errores.push(`id reservado: "${e.id}"`)
    if (vistos.has(e.id)) errores.push(`id repetido: "${e.id}"`)
    if (!esMedidaPositiva(e.medida)) errores.push(`medida no válida: "${e.id}"`)
    vistos.add(e.id)
  }
  return errores
}
