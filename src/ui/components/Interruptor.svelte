<!--
  @component
  Interruptor de encendido/apagado con LED (por ejemplo, CORTE). Es un
  `<button role="switch">`: los lectores de pantalla anuncian «activado» o
  «desactivado» y se acciona con Espacio o Intro.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import Led from './Led.svelte'
  import type { ColorLed } from './tipos'

  interface Props {
    /** Estado actual. Admite `bind:activo`. */
    activo?: boolean
    /** Texto visible y nombre accesible. */
    etiqueta: string
    /** Descripción adicional para lectores de pantalla. */
    descripcion?: string
    colorLed?: ColorLed
    deshabilitado?: boolean
    ancho?: boolean
    onchange?: (activo: boolean) => void
    /** Contenido visible alternativo (por ejemplo, un icono); `etiqueta` sigue siendo el nombre. */
    children?: Snippet
  }

  let {
    activo = $bindable(false),
    etiqueta,
    descripcion,
    colorLed = 'ambar',
    deshabilitado = false,
    ancho = false,
    onchange,
    children,
  }: Props = $props()

  const id = $props.id()

  function alternar() {
    activo = !activo
    onchange?.(activo)
  }
</script>

<button
  type="button"
  role="switch"
  class={['interruptor', { activo, ancho }]}
  aria-checked={activo}
  aria-label={children ? etiqueta : undefined}
  aria-describedby={descripcion ? `${id}-desc` : undefined}
  disabled={deshabilitado}
  onclick={alternar}
>
  <Led encendido={activo} color={colorLed} />
  {#if children}{@render children()}{:else}<span>{etiqueta}</span>{/if}
</button>
{#if descripcion}<span id="{id}-desc" class="solo-lector">{descripcion}</span>{/if}

<style>
  .interruptor {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    min-width: var(--tactil-minimo);
    min-height: var(--tactil-minimo);
    margin: 0 0 var(--recorrido-tecla);
    padding: 0 0.75rem;
    border: 0;
    border-radius: var(--radio-tecla);
    font-family: var(--fuente-panel);
    font-size: var(--texto-tecla);
    font-weight: 700;
    letter-spacing: 0.03em;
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

  .ancho {
    width: 100%;
  }

  .activo {
    transform: translateY(var(--recorrido-tecla));
    background: var(--tecla-hundida-fondo);
    box-shadow: var(--tecla-hundida-relieve);
  }

  .interruptor:focus-visible {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  .interruptor:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .solo-lector {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (forced-colors: active) {
    .interruptor {
      border: 2px solid ButtonText;
    }
    .activo {
      border-style: inset;
    }
  }
</style>
