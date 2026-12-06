<!--
  Teclas de filtro con una muestra de cómo queda el papel. Son radios nativos
  dentro de un fieldset: flechas para moverse, foco visible y nombre accesible.
-->
<script lang="ts">
  import type { Filtro } from '../../../core/types'
  import { FILTROS } from './logica'
  import { es } from '../../../i18n/es'

  const t = es.mejorar

  interface Props {
    valor: Filtro
    deshabilitada?: boolean
    onchange: (filtro: Filtro) => void
  }

  let { valor, deshabilitada = false, onchange }: Props = $props()

  const id = $props.id()
</script>

<fieldset class="teclas-filtro" disabled={deshabilitada}>
  <legend class="solo-lector">{t.filtros.titulo}</legend>
  {#each FILTROS as filtro (filtro)}
    <label class="opcion">
      <input
        type="radio"
        name="filtro-{id}"
        value={filtro}
        checked={valor === filtro}
        aria-label={t.filtrosAccesibles[filtro]}
        onchange={() => onchange(filtro)}
      />
      <span class="cara" aria-hidden="true">
        <span class="muestra {filtro}"></span>
        <span>{t.filtros[filtro]}</span>
      </span>
    </label>
  {/each}
</fieldset>

<style>
  .teclas-filtro {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.375rem;
    min-width: 0;
    margin: 0;
    padding: 0 0 var(--recorrido-tecla);
    border: 0;
  }

  .opcion {
    position: relative;
    display: flex;
    min-width: 0;
  }

  /* El radio cubre la tecla: invisible pero tocable y enfocable. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .cara {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.3125rem;
    min-width: 0;
    min-height: 4.25rem;
    padding: 0.375rem 0.125rem;
    border-radius: var(--radio-tecla);
    font-family: var(--fuente-panel);
    font-size: var(--texto-tecla);
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--tinta);
    background: var(--tecla-fondo);
    box-shadow: var(--tecla-relieve);
    pointer-events: none;
    overflow-wrap: anywhere;
    transition:
      transform var(--transicion-tecla),
      box-shadow var(--transicion-tecla);
  }

  input:checked + .cara,
  input:active:not(:disabled) + .cara {
    transform: translateY(var(--recorrido-tecla));
    background: var(--tecla-hundida-fondo);
    box-shadow: var(--tecla-hundida-relieve);
  }

  input:focus-visible + .cara {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  input:disabled {
    cursor: not-allowed;
  }

  input:disabled + .cara {
    opacity: 0.5;
  }

  /* Muestras dibujadas con CSS: sin imágenes. */
  .muestra {
    width: 2.75rem;
    max-width: 100%;
    height: 1.875rem;
    border: 2px solid var(--tinta);
    border-radius: 3px;
  }

  .original {
    background: linear-gradient(135deg, #d8c9a5 0 55%, #b9a77f 55%);
  }

  .documento {
    background: #f5f3ea;
  }

  .gris {
    background: linear-gradient(135deg, #d4d4d4 0 55%, #9a9a9a 55%);
  }

  .byn {
    background: repeating-linear-gradient(90deg, #000 0 3px, #fff 3px 6px);
  }

  .solo-lector {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .cara {
      transition: none;
    }
  }
</style>
