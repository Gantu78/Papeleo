<!--
  @component
  Pantalla LCD verde con marco oscuro. El contenido va en `children`; las líneas
  de estado opcionales arriba (`encabezado`) y abajo (`pie`).
  Con `anunciar`, los cambios del contenido se leen en voz alta (aria-live).
-->
<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    /** Nombre accesible de la región. */
    etiqueta: string
    encabezado?: Snippet
    pie?: Snippet
    children?: Snippet
    /** Anunciar los cambios del contenido (`aria-live="polite"`). */
    anunciar?: boolean
    /** Alto mínimo de la zona central (CSS). */
    altoMinimo?: string
  }

  let { etiqueta, encabezado, pie, children, anunciar = false, altoMinimo }: Props = $props()
</script>

<section class="marco" aria-label={etiqueta}>
  <div class="lcd" aria-live={anunciar ? 'polite' : undefined}>
    {#if encabezado}<div class="linea">{@render encabezado()}</div>{/if}
    {#if children}
      <div class="contenido" style:min-height={altoMinimo}>{@render children()}</div>
    {/if}
    {#if pie}<div class="linea">{@render pie()}</div>{/if}
  </div>
</section>

<style>
  /* En flex: si el panel estira la pantalla (escritorio), la LCD la llena. */
  .marco {
    display: flex;
    flex-direction: column;
    padding: 0.5rem;
    border-radius: 10px;
    background: var(--marco-lcd);
    box-shadow:
      inset 0 2px 6px #000,
      0 1px 0 var(--carcasa-brillo);
  }

  .lcd {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    padding: 0.5rem 0.625rem;
    border-radius: var(--radio-lcd);
    font-family: var(--fuente-lcd);
    font-size: var(--texto-lcd);
    line-height: 1;
    color: var(--lcd-tinta);
    /* Retícula de píxeles muy tenue: un solo degradado estático, barato de pintar. */
    background:
      repeating-linear-gradient(0deg, rgba(31, 45, 18, 0.05) 0 1px, transparent 1px 3px),
      linear-gradient(180deg, var(--lcd-claro), var(--lcd-oscuro));
    box-shadow: inset 0 0 18px rgba(30, 45, 15, 0.45);
  }

  .linea {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .contenido {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  @media (forced-colors: active) {
    .lcd {
      border: 1px solid CanvasText;
    }
  }
</style>
