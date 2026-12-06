<!--
  Vista previa de una cara dentro de la LCD. Pinta los píxeles en un canvas;
  mientras no hay imagen, muestra un marco con el nombre de la cara.
-->
<script lang="ts">
  import type { ImagenVista } from './tipos'
  import { es } from '../../../i18n/es'

  const t = es.mejorar

  interface Props {
    /** Rótulo corto (FRENTE, REVERSO). */
    rotulo: string
    /** Descripción para lectores de pantalla. */
    descripcion: string
    imagen: ImagenVista | null
    /** Resalta la cara que se está editando. */
    activa?: boolean
    error?: boolean
  }

  let { rotulo, descripcion, imagen, activa = false, error = false }: Props = $props()

  let lienzo: HTMLCanvasElement | undefined = $state()

  $effect(() => {
    if (!lienzo || !imagen) return
    pintar(lienzo, imagen)
  })

  function pintar(c: HTMLCanvasElement, img: ImagenVista) {
    if (typeof ImageData === 'undefined') return
    if (c.width !== img.ancho) c.width = img.ancho
    if (c.height !== img.alto) c.height = img.alto
    const ctx = c.getContext('2d')
    if (!ctx) return
    const datos = img.datos as Uint8ClampedArray<ArrayBuffer>
    ctx.putImageData(new ImageData(datos, img.ancho, img.alto), 0, 0)
  }
</script>

<figure class={['vista', { activa, error }]} role="img" aria-label={descripcion}>
  {#if imagen}
    <canvas bind:this={lienzo} aria-hidden="true"></canvas>
  {:else}
    <div class="vacia" aria-hidden="true">
      <span>{error ? t.estado.error : t.sinImagen}</span>
    </div>
  {/if}
  <figcaption aria-hidden="true">{rotulo}</figcaption>
</figure>

<style>
  .vista {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-width: 0;
    height: 100%;
    margin: 0;
  }

  canvas,
  .vacia {
    display: block;
    max-width: 100%;
    max-height: 100%;
    min-height: 0;
    border: 2px solid var(--lcd-tinta);
    border-radius: 4px;
    background: var(--lcd-hoja);
  }

  canvas {
    max-height: calc(100% - 1.25rem);
    width: auto;
    height: auto;
    object-fit: contain;
    flex: 0 1 auto;
  }

  .vacia {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    aspect-ratio: 85.6 / 54;
    font-size: 1rem;
  }

  .activa canvas,
  .activa .vacia {
    outline: 2px dashed var(--lcd-tinta);
    outline-offset: 3px;
  }

  figcaption {
    font-size: 1rem;
    line-height: 1;
  }

  .activa figcaption {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
