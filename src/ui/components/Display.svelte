<!--
  @component
  Lectura numérica ámbar de segmentos (por ejemplo, ESCALA 150 %). Detrás del
  valor se ven los segmentos apagados («888»), como en un display real.
  El valor es un `<output>`: los lectores de pantalla anuncian sus cambios.
-->
<script lang="ts">
  interface Props {
    /** Rótulo serigrafiado encima de la lectura. También es el nombre accesible. */
    etiqueta: string
    valor: string | number
    /** Unidad pegada al valor, por ejemplo «%». */
    unidad?: string
    /** Unidad para lectores de pantalla, por ejemplo «por ciento». */
    unidadAccesible?: string
    /** Número de caracteres del display (para los segmentos apagados). */
    digitos?: number
    /** Anunciar los cambios con `aria-live`. */
    anunciar?: boolean
  }

  let {
    etiqueta,
    valor,
    unidad = '',
    unidadAccesible,
    digitos = 4,
    anunciar = true,
  }: Props = $props()

  const id = $props.id()
  const texto = $derived(`${valor}${unidad}`)
  const fantasma = $derived('8'.repeat(Math.max(digitos, texto.length)))
</script>

<div class="display">
  <span class="etiqueta" id="{id}-etiqueta">{etiqueta}</span>
  <output class="lectura" aria-labelledby="{id}-etiqueta" aria-live={anunciar ? 'polite' : 'off'}>
    <span class="fantasma" aria-hidden="true">{fantasma}</span>
    <span class="valor" aria-hidden={unidadAccesible ? 'true' : undefined}>{texto}</span>
    {#if unidadAccesible}<span class="solo-lector">{valor} {unidadAccesible}</span>{/if}
  </output>
</div>

<style>
  .display {
    display: flex;
    flex-direction: column;
    padding: 0.375rem 0.625rem;
    border-radius: var(--radio-placa);
    background: var(--placa);
    box-shadow: inset 0 2px 5px #000;
  }

  .etiqueta {
    font-family: var(--fuente-panel);
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.08em;
    color: var(--placa-etiqueta);
  }

  .lectura {
    position: relative;
    display: block;
    font-family: var(--fuente-lcd);
    font-size: var(--texto-display);
    line-height: 1;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .fantasma {
    position: absolute;
    inset: 0;
    color: var(--display-fantasma);
  }

  .valor {
    position: relative;
    color: var(--display-tinta);
    text-shadow: 0 0 8px rgba(255, 154, 31, 0.5);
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
    .display {
      border: 1px solid CanvasText;
    }
    .valor {
      color: CanvasText;
      text-shadow: none;
    }
    .fantasma {
      display: none;
    }
  }
</style>
