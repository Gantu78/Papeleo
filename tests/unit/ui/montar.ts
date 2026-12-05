import { flushSync, mount, unmount, type Component, type ComponentProps } from 'svelte'
import { afterEach } from 'vitest'

const montados: Record<string, unknown>[] = []

afterEach(() => {
  for (const m of montados.splice(0)) unmount(m)
  document.body.innerHTML = ''
})

/** Monta un componente en el documento de jsdom y devuelve su contenedor. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function montar<C extends Component<any>>(componente: C, props: ComponentProps<C>) {
  const destino = document.createElement('div')
  document.body.append(destino)
  montados.push(mount(componente, { target: destino, props }))
  flushSync()
  return destino
}

export function pulsar(el: Element | null | undefined) {
  if (!(el instanceof HTMLElement)) throw new Error('Elemento no encontrado')
  el.click()
  flushSync()
}
