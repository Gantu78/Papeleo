<!--
  @component
  Indicador luminoso del panel. Es decorativo por defecto (el estado lo comunica
  el control al que acompaña). Si se pasa `etiqueta`, se anuncia como imagen.
-->
<script lang="ts">
  import type { ColorLed } from './tipos'

  interface Props {
    /** Si la luz está encendida. */
    encendido?: boolean
    color?: ColorLed
    /** Parpadeo lento (se desactiva con `prefers-reduced-motion`). */
    parpadea?: boolean
    /** Texto para lectores de pantalla. Sin él, el LED es decorativo. */
    etiqueta?: string
    /** Diámetro CSS; por defecto el token `--led-tamano`. */
    tamano?: string
  }

  let { encendido = false, color = 'ambar', parpadea = false, etiqueta, tamano }: Props = $props()
</script>

<span
  class={['led', color, { encendido, parpadea: parpadea && encendido }]}
  style:--tamano={tamano}
  role={etiqueta ? 'img' : undefined}
  aria-label={etiqueta}
  aria-hidden={etiqueta ? undefined : 'true'}
></span>

<style>
  .led {
    --apagado: var(--led-ambar-apagado);
    --encendido: var(--led-ambar);
    display: inline-block;
    flex: none;
    width: var(--tamano, var(--led-tamano));
    height: var(--tamano, var(--led-tamano));
    border-radius: 50%;
    background: var(--apagado);
    box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.45);
    vertical-align: middle;
  }

  .verde {
    --apagado: var(--led-verde-apagado);
    --encendido: var(--led-verde);
  }

  .rojo {
    --apagado: var(--led-rojo-apagado);
    --encendido: var(--led-rojo);
  }

  .encendido {
    background: var(--encendido);
    box-shadow: 0 0 6px var(--encendido);
  }

  .parpadea {
    animation: parpadeo 1.2s steps(2, jump-none) infinite;
  }

  @keyframes parpadeo {
    to {
      background: var(--apagado);
      box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.45);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .parpadea {
      animation: none;
    }
  }

  /* Modo de alto contraste de Windows: que el LED no desaparezca. */
  @media (forced-colors: active) {
    .led {
      border: 1px solid CanvasText;
    }
    .encendido {
      background: Highlight;
    }
  }
</style>
