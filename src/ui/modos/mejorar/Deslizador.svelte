<!--
  Deslizador de brillo o contraste: un `input type="range"` nativo con forma
  de corredera de panel. El valor se ve con signo (+10, −25) y el lector de
  pantalla lo anuncia con aria-valuetext.
-->
<script lang="ts">
  import { AJUSTE_MAX, AJUSTE_MIN, AJUSTE_PASO, formatearAjuste } from './logica'

  interface Props {
    etiqueta: string
    valor: number
    deshabilitado?: boolean
    oncambio: (valor: number) => void
  }

  let { etiqueta, valor, deshabilitado = false, oncambio }: Props = $props()

  const id = $props.id()
  const texto = $derived(formatearAjuste(valor))
</script>

<div class="deslizador">
  <div class="rotulo">
    <label for="{id}-rango">{etiqueta}</label>
    <span class="valor" aria-hidden="true">{texto}</span>
  </div>
  <input
    id="{id}-rango"
    type="range"
    min={AJUSTE_MIN}
    max={AJUSTE_MAX}
    step={AJUSTE_PASO}
    value={valor}
    aria-valuetext={texto}
    disabled={deshabilitado}
    oninput={(e) => oncambio(Number(e.currentTarget.value))}
  />
</div>

<style>
  .deslizador {
    min-width: 0;
  }

  .rotulo {
    display: flex;
    justify-content: space-between;
    font-family: var(--fuente-panel);
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.08em;
    color: var(--tinta-suave);
  }

  .valor {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  /*
   * El input ocupa el alto táctil mínimo; la ranura y la perilla se dibujan
   * con los pseudoelementos de cada motor (WebKit/Blink y Gecko).
   */
  input {
    display: block;
    width: 100%;
    height: var(--tactil-minimo);
    margin: 0;
    background: transparent;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
    touch-action: pan-y;
  }

  input:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  input:focus {
    outline: none;
  }

  input:focus-visible {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
    border-radius: var(--radio-tecla);
  }

  input::-webkit-slider-runnable-track {
    height: 10px;
    border-radius: 5px;
    background:
      linear-gradient(
        90deg,
        transparent calc(50% - 1px),
        var(--placa-etiqueta) 0 calc(50% + 1px),
        transparent 0
      ),
      var(--placa);
    box-shadow: inset 0 2px 3px #000;
  }

  input::-moz-range-track {
    height: 10px;
    border-radius: 5px;
    background:
      linear-gradient(
        90deg,
        transparent calc(50% - 1px),
        var(--placa-etiqueta) 0 calc(50% + 1px),
        transparent 0
      ),
      var(--placa);
    box-shadow: inset 0 2px 3px #000;
  }

  input::-webkit-slider-thumb {
    width: 24px;
    height: 30px;
    margin-top: -10px;
    border: 0;
    border-radius: 4px;
    background: linear-gradient(var(--tecla-claro), #c8c0ae);
    box-shadow:
      0 2px 0 var(--tecla-sombra),
      inset 0 1px 0 #fff;
    -webkit-appearance: none;
    appearance: none;
  }

  input::-moz-range-thumb {
    width: 24px;
    height: 30px;
    border: 0;
    border-radius: 4px;
    background: linear-gradient(var(--tecla-claro), #c8c0ae);
    box-shadow:
      0 2px 0 var(--tecla-sombra),
      inset 0 1px 0 #fff;
  }
</style>
