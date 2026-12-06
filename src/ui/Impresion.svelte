<!--
  @component
  Hojas listas para imprimir con IMPRIMIR (ADR 0007). En pantalla no se ven;
  al imprimir, el panel se oculta y solo salen estas hojas, con cada imagen en
  milímetros exactos y `@page` al tamaño del papel sin márgenes. Así «Tamaño
  real / 100 %» en el diálogo de impresión da la medida real del documento.
-->
<script lang="ts" module>
  import type { MedidaMm, RectanguloMm, SegmentoMm } from '../core/types'

  export interface HojaImpresion {
    papel: MedidaMm
    imagenes: readonly { rect: RectanguloMm; url: string }[]
    lineasCorte?: readonly SegmentoMm[]
  }
</script>

<script lang="ts">
  interface Props {
    hojas: readonly HojaImpresion[]
  }

  let { hojas }: Props = $props()

  const papel = $derived(hojas[0]?.papel)

  // @page no admite variables CSS: se inyecta una regla con el tamaño exacto.
  $effect(() => {
    if (!papel) return
    const estilo = document.createElement('style')
    estilo.textContent = `@page { size: ${papel.ancho}mm ${papel.alto}mm; margin: 0; }`
    document.head.append(estilo)
    return () => estilo.remove()
  })
</script>

<div class="impresion" aria-hidden="true">
  {#each hojas as hoja, n (n)}
    <div class="hoja" style:width="{hoja.papel.ancho}mm" style:height="{hoja.papel.alto}mm">
      {#each hoja.imagenes as img, i (i)}
        <img
          src={img.url}
          alt=""
          style:left="{img.rect.x}mm"
          style:top="{img.rect.y}mm"
          style:width="{img.rect.ancho}mm"
          style:height="{img.rect.alto}mm"
        />
      {/each}
      {#if hoja.lineasCorte?.length}
        <svg viewBox="0 0 {hoja.papel.ancho} {hoja.papel.alto}">
          {#each hoja.lineasCorte as s, i (i)}
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} />
          {/each}
        </svg>
      {/if}
    </div>
  {/each}
</div>

<style>
  .impresion {
    display: none;
  }

  @media print {
    :global(body) {
      background: #fff !important;
    }

    :global(.carcasa) {
      display: none !important;
    }

    .impresion {
      display: block;
    }

    .hoja {
      position: relative;
      overflow: hidden;
      break-after: page;
      page-break-after: always;
    }

    .hoja:last-child {
      break-after: auto;
      page-break-after: auto;
    }

    img {
      position: absolute;
      display: block;
    }

    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    /* Mismo trazo que el PDF: 0,2 mm, gris medio, 2 mm de trazo y 1,5 de hueco. */
    line {
      stroke: #737373;
      stroke-width: 0.2;
      stroke-dasharray: 2 1.5;
    }
  }
</style>
