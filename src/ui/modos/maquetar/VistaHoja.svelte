<!--
  Dibuja una hoja con sus imágenes en milímetros reales (viewBox en mm), así la
  vista previa usa exactamente la misma geometría que el PDF. SVG puro: liviano
  en celulares de gama baja.
-->
<script lang="ts">
  import type { ModoColor, VistaHoja } from './tipos'

  interface Props {
    hoja: VistaHoja
    /** Descripción para lectores de pantalla. */
    etiqueta: string
    modoColor?: ModoColor
    /** Pinta las caras en tono de alerta (no caben en la hoja). */
    alerta?: boolean
  }

  let { hoja, etiqueta, modoColor = 'color', alerta = false }: Props = $props()

  const id = $props.id()
  const filtro = $derived(modoColor === 'color' ? undefined : `url(#${id}-${modoColor})`)
  /** Grosor de trazo relativo a la hoja para que se vea igual en A6 y en A3. */
  const trazo = $derived(Math.max(hoja.papel.ancho, hoja.papel.alto) / 160)
  const letra = $derived(Math.min(hoja.papel.ancho, hoja.papel.alto) / 14)
</script>

<svg
  class="hoja"
  viewBox="0 0 {hoja.papel.ancho} {hoja.papel.alto}"
  style:aspect-ratio="{hoja.papel.ancho} / {hoja.papel.alto}"
  role="img"
  aria-label={etiqueta}
>
  <defs>
    <filter id="{id}-gris" color-interpolation-filters="sRGB">
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <filter id="{id}-byn" color-interpolation-filters="sRGB">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="discrete" tableValues="0 1" />
        <feFuncG type="discrete" tableValues="0 1" />
        <feFuncB type="discrete" tableValues="0 1" />
      </feComponentTransfer>
    </filter>
  </defs>

  <rect class="papel" x="0" y="0" width={hoja.papel.ancho} height={hoja.papel.alto} />

  {#each hoja.imagenes as imagen, i (i)}
    {@const r = imagen.rect}
    <g class={['cara', { alerta }]}>
      {#if imagen.url}
        <image
          href={imagen.url}
          x={r.x}
          y={r.y}
          width={r.ancho}
          height={r.alto}
          preserveAspectRatio="none"
          filter={filtro}
        />
      {:else}
        <rect class="fondo" x={r.x} y={r.y} width={r.ancho} height={r.alto} />
        <text
          x={r.x + r.ancho / 2}
          y={r.y + r.alto / 2}
          font-size={Math.min(letra, r.alto / 3)}
          text-anchor="middle"
          dominant-baseline="central"
        >
          {imagen.etiqueta}
        </text>
      {/if}
      <rect
        class="borde"
        x={r.x}
        y={r.y}
        width={r.ancho}
        height={r.alto}
        rx={trazo * 1.5}
        stroke-width={trazo}
      />
    </g>
  {/each}

  {#each hoja.lineasCorte as s, i (i)}
    <line
      class="corte"
      x1={s.x1}
      y1={s.y1}
      x2={s.x2}
      y2={s.y2}
      stroke-width={trazo * 0.8}
      stroke-dasharray="{trazo * 3} {trazo * 2}"
    />
  {/each}

  <!-- Contorno metido medio trazo hacia dentro para que no lo recorte el borde del SVG. -->
  <rect
    class="contorno"
    x={trazo * 0.75}
    y={trazo * 0.75}
    width={hoja.papel.ancho - trazo * 1.5}
    height={hoja.papel.alto - trazo * 1.5}
    stroke-width={trazo * 1.5}
  />
</svg>

<style>
  .hoja {
    /* Tonos de la vista previa sobre la LCD; la alerta es propia de esta vista. */
    --vista-cara: #b2c48f;
    --vista-alerta: #d9a08a;
    display: block;
    max-width: 100%;
    max-height: 100%;
    height: 100%;
    width: auto;
    overflow: hidden;
  }

  .papel {
    fill: var(--lcd-hoja);
  }

  .fondo {
    fill: var(--vista-cara);
  }

  .alerta .fondo {
    fill: var(--vista-alerta);
  }

  text {
    fill: var(--lcd-tinta);
    font-family: var(--fuente-lcd);
  }

  .borde,
  .contorno {
    fill: none;
    stroke: var(--lcd-tinta);
  }

  .corte {
    stroke: var(--lcd-tinta);
  }
</style>
