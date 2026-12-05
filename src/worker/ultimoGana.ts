/**
 * "El último gana": para vistas previas que se piden muchas veces seguidas
 * (por ejemplo, al mover el control de brillo).
 *
 * Mientras una tarea corre, las peticiones nuevas no se encolan: solo se
 * recuerda la más reciente y se ejecuta al terminar la actual. Las peticiones
 * que quedan obsoletas se resuelven con `null` para que la interfaz las ignore.
 * Así el worker nunca acumula trabajo viejo en equipos lentos.
 */
export function ultimoGana<A extends unknown[], R>(
  tarea: (...args: A) => Promise<R>,
): (...args: A) => Promise<R | null> {
  let corriendo = false
  let pendiente: {
    args: A
    resolver: (v: R | null) => void
    rechazar: (e: unknown) => void
  } | null = null

  const ejecutar = async (
    args: A,
    resolver: (v: R | null) => void,
    rechazar: (e: unknown) => void,
  ): Promise<void> => {
    corriendo = true
    try {
      const r = await tarea(...args)
      // Si llegó una petición más nueva mientras tanto, esta ya no interesa.
      resolver(pendiente ? null : r)
    } catch (e) {
      if (pendiente) resolver(null)
      else rechazar(e)
    } finally {
      corriendo = false
      const siguiente = pendiente
      pendiente = null
      if (siguiente) void ejecutar(siguiente.args, siguiente.resolver, siguiente.rechazar)
    }
  }

  return (...args: A) =>
    new Promise<R | null>((resolver, rechazar) => {
      if (corriendo) {
        pendiente?.resolver(null)
        pendiente = { args, resolver, rechazar }
      } else {
        void ejecutar(args, resolver, rechazar)
      }
    })
}
