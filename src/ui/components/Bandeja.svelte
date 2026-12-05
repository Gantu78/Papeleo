<!--
  @component
  Selector de una opción entre varias (BANDEJA DE PAPEL, MODO DE COLOR, modos
  del panel, escalas). Por dentro son `<input type="radio">` nativos dentro de
  un `<fieldset>`: se navega con Tab y las flechas, y el lector anuncia
  «2 de 3, seleccionado».
  - `variante="segmentos"`: selector deslizante sobre placa oscura.
  - `variante="teclas"`: teclas beige con LED, la elegida queda hundida.
-->
<script lang="ts" generics="T extends string">
  import Led from './Led.svelte'
  import type { OpcionBandeja, VarianteBandeja } from './tipos'

  interface Props {
    /** Rótulo del grupo (leyenda del `fieldset`). */
    etiqueta: string
    /** Oculta el rótulo a la vista; sigue disponible para lectores de pantalla. */
    ocultarEtiqueta?: boolean
    opciones: readonly OpcionBandeja<T>[]
    /** Opción elegida. Admite `bind:valor`. */
    valor?: T
    variante?: VarianteBandeja
    /** Columnas de la rejilla; por defecto, una por opción. */
    columnas?: number
    /** Teclas de modo: LED encima del texto. */
    vertical?: boolean
    /** Nombre del grupo de radios; por defecto se genera uno único. */
    nombre?: string
    deshabilitada?: boolean
    onchange?: (valor: T) => void
  }

  let {
    etiqueta,
    ocultarEtiqueta = false,
    opciones,
    valor = $bindable(),
    variante = 'segmentos',
    columnas,
    vertical = false,
    nombre,
    deshabilitada = false,
    onchange,
  }: Props = $props()

  const id = $props.id()
  const grupo = $derived(nombre ?? `bandeja-${id}`)

  function elegir(nuevo: T) {
    valor = nuevo
    onchange?.(nuevo)
  }
</script>

<fieldset class={['bandeja', variante, { vertical }]} disabled={deshabilitada}>
  <legend class={{ 'solo-lector': ocultarEtiqueta }}>{etiqueta}</legend>
  <div class="opciones" style:--columnas={columnas ?? opciones.length}>
    {#each opciones as opcion (opcion.valor)}
      <label class="opcion">
        <input
          type="radio"
          name={grupo}
          value={opcion.valor}
          checked={valor === opcion.valor}
          disabled={opcion.deshabilitada}
          aria-label={opcion.etiquetaAccesible ?? opcion.etiqueta}
          onchange={() => elegir(opcion.valor)}
        />
        <span class="cara" aria-hidden="true">
          {#if variante === 'teclas'}<Led encendido={valor === opcion.valor} />{/if}
          <span>{opcion.etiqueta}</span>
        </span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .bandeja {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 0.1875rem;
    padding: 0;
    font-family: var(--fuente-panel);
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.08em;
    color: var(--tinta-suave);
  }

  .opciones {
    display: grid;
    grid-template-columns: repeat(var(--columnas), minmax(0, 1fr));
    gap: 0.375rem;
  }

  .opcion {
    position: relative;
    display: flex;
    min-width: 0;
  }

  /* El radio queda encima de su cara, invisible pero tocable y enfocable. */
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
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-width: 0;
    min-height: var(--tactil-minimo);
    padding: 0 0.125rem;
    font-family: var(--fuente-panel);
    font-size: var(--texto-tecla);
    font-weight: 700;
    letter-spacing: 0.03em;
    text-align: center;
    overflow-wrap: anywhere;
    pointer-events: none;
    transition:
      transform var(--transicion-tecla),
      box-shadow var(--transicion-tecla),
      background-color var(--transicion-tecla);
  }

  input:disabled {
    cursor: not-allowed;
  }

  input:disabled + .cara {
    opacity: 0.5;
  }

  /* — Segmentos sobre placa oscura — */
  .segmentos .opciones {
    gap: 0;
    padding: 3px;
    border-radius: var(--radio-tecla);
    background: var(--placa);
    box-shadow: inset 0 1px 2px #000;
  }

  .segmentos .cara {
    border-radius: var(--radio-lcd);
    color: var(--segmento-inactivo);
  }

  .segmentos input:checked + .cara {
    color: var(--tinta);
    background: var(--segmento-activo);
    box-shadow: 0 1px 0 #000;
  }

  .segmentos input:focus-visible + .cara {
    outline: var(--foco-grosor) solid var(--foco-sobre-oscuro);
    outline-offset: -1px;
  }

  /* — Teclas con LED — */
  .teclas .opcion {
    padding-bottom: var(--recorrido-tecla);
  }

  .teclas .cara {
    border-radius: var(--radio-tecla);
    color: var(--tinta);
    background: var(--tecla-fondo);
    box-shadow: var(--tecla-relieve);
  }

  .teclas input:active:not(:disabled) + .cara,
  .teclas input:checked + .cara {
    transform: translateY(var(--recorrido-tecla));
    background: var(--tecla-hundida-fondo);
    box-shadow: var(--tecla-hundida-relieve);
  }

  .teclas input:focus-visible + .cara {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  .vertical .cara {
    flex-direction: column;
    min-height: 48px;
    font-size: 0.625rem;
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
    .cara {
      border: 2px solid ButtonText;
    }
    input:checked + .cara {
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
