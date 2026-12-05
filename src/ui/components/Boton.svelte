<!--
  @component
  Tecla física del panel. Siempre es un `<button>` nativo.
  - `variante="copiar"`: botón grande verde (acción principal).
  - `variante="borrar"`: acción destructiva roja.
  - `pulsado` lo convierte en tecla con enclavamiento (`aria-pressed`) y la
    dibuja hundida; con `led` muestra además una luz ámbar.
  Los botones solo con icono necesitan `aria-label`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import Led from './Led.svelte'
  import type { TamanoBoton, VarianteBoton } from './tipos'

  interface Props extends HTMLButtonAttributes {
    variante?: VarianteBoton
    tamano?: TamanoBoton
    /** Estado de tecla con enclavamiento. Sin definir: botón normal. */
    pulsado?: boolean
    /** Muestra un LED que refleja `pulsado`. */
    led?: boolean
    /** Apila el LED encima del texto (teclas de modo). */
    vertical?: boolean
    /** Ocupa todo el ancho disponible. */
    ancho?: boolean
    /** Texto de un solo signo grande (+, −). Requiere `aria-label`. */
    simbolo?: boolean
    children: Snippet
  }

  let {
    variante = 'tecla',
    tamano = 'normal',
    pulsado,
    led = false,
    vertical = false,
    ancho = false,
    simbolo = false,
    type = 'button',
    class: clase,
    children,
    ...resto
  }: Props = $props()
</script>

<button
  {type}
  class={['boton', variante, tamano, { hundido: pulsado, vertical, ancho, simbolo }, clase]}
  aria-pressed={pulsado}
  {...resto}
>
  {#if led}<Led encendido={pulsado ?? false} />{/if}
  <span class="texto">{@render children()}</span>
</button>

<style>
  .boton {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    min-width: var(--tactil-minimo);
    min-height: var(--tactil-minimo);
    margin: 0 0 var(--recorrido-tecla);
    padding: 0 0.625rem;
    border: 0;
    border-radius: var(--radio-tecla);
    font-family: var(--fuente-panel);
    font-size: var(--texto-tecla);
    font-weight: 700;
    letter-spacing: 0.03em;
    line-height: 1.1;
    text-align: center;
    color: var(--tinta);
    background: var(--tecla-fondo);
    box-shadow: var(--tecla-relieve);
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
    transition:
      transform var(--transicion-tecla),
      box-shadow var(--transicion-tecla);
  }

  .vertical {
    flex-direction: column;
    gap: 0.25rem;
    min-height: 48px;
    padding: 0 0.125rem;
  }

  .ancho {
    width: 100%;
  }

  .simbolo {
    font-size: 1.25rem;
  }

  .chico {
    min-height: 29px;
    padding: 0 0.5rem;
    border-radius: 6px;
    box-shadow: 0 2px 0 var(--tecla-sombra);
  }

  .grande {
    min-height: 64px;
    padding: 0 1.25rem;
    border-radius: var(--radio-accion);
    font-size: var(--texto-accion);
    letter-spacing: 0.18em;
  }

  .boton:active:not(:disabled),
  .hundido {
    transform: translateY(var(--recorrido-tecla));
    background: var(--tecla-hundida-fondo);
    box-shadow: var(--tecla-hundida-relieve);
  }

  .copiar {
    color: var(--copiar-texto);
    background: linear-gradient(var(--copiar-claro), var(--copiar-oscuro));
    box-shadow:
      0 5px 0 var(--copiar-sombra),
      inset 0 2px 0 var(--copiar-brillo);
  }

  .copiar:active:not(:disabled) {
    background: linear-gradient(var(--copiar-oscuro), var(--copiar-claro));
    box-shadow: inset 0 3px 6px rgba(0, 0, 0, 0.4);
    transform: translateY(4px);
  }

  .borrar {
    color: var(--borrar-texto);
    background: linear-gradient(var(--borrar-claro), var(--borrar-oscuro));
    box-shadow: 0 2px 0 var(--borrar-sombra);
  }

  .borrar:active:not(:disabled) {
    background: linear-gradient(var(--borrar-oscuro), var(--borrar-claro));
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.4);
  }

  .boton:focus-visible {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  .boton:disabled {
    cursor: not-allowed;
    opacity: 0.55;
    box-shadow: none;
    transform: translateY(var(--recorrido-tecla));
  }

  .texto {
    display: inline-flex;
    align-items: center;
    gap: 0.25em;
  }

  @media (forced-colors: active) {
    .boton {
      border: 2px solid ButtonText;
    }
    .hundido {
      border-style: inset;
    }
  }
</style>
