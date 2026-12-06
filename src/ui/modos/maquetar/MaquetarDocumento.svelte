<!--
  @component
  Maquetar del flujo «documento a PDF de varias páginas» (ADR 0003): cada
  página va centrada en su hoja, lo más grande posible dentro del margen.
  Se elige el papel, la orientación y el modo de color; COPIAR entrega las hojas.
-->
<script lang="ts">
  import type { Orientacion, Papel } from '../../../core/types'
  import { es } from '../../../i18n/es'
  import Bandeja from '../../components/Bandeja.svelte'
  import Boton from '../../components/Boton.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import type { OpcionBandeja } from '../../components/tipos'
  import { hojasDeDocumento } from '../copiar/hojas'
  import type { PaginaDocumento } from '../copiar/tipos'
  import { PAPELES_RAPIDOS } from './ajustes'
  import type { ModoColor, VistaHoja as TipoVistaHoja } from './tipos'
  import VistaHoja from './VistaHoja.svelte'

  const t = es.maquetar
  const td = es.maquetarDocumento

  interface Props {
    papeles: readonly Papel[]
    /** Páginas recortadas y mejoradas, en orden. */
    paginas: readonly PaginaDocumento[]
    /** Id del papel. Admite `bind:papelId`. */
    papelId: string
    /** Admite `bind:orientacion`. */
    orientacion?: Orientacion
    /** Admite `bind:modoColor`. */
    modoColor?: ModoColor
    ocupado?: boolean
    oncopiar?: (hojas: TipoVistaHoja[]) => void
  }

  let {
    papeles,
    paginas,
    papelId = $bindable(),
    orientacion = $bindable('vertical'),
    modoColor = $bindable('color'),
    ocupado = false,
    oncopiar,
  }: Props = $props()

  const id = $props.id()
  let indice = $state(0)

  const papel = $derived(papeles.find((p) => p.id === papelId))
  const medida = $derived(
    papel &&
      (orientacion === 'horizontal'
        ? { ancho: papel.medida.alto, alto: papel.medida.ancho }
        : papel.medida),
  )
  const hojas = $derived(medida ? hojasDeDocumento(paginas, medida, td.pagina) : [])
  const total = $derived(hojas.length)
  const actual = $derived(Math.min(indice, Math.max(0, total - 1)))
  const hoja = $derived(hojas[actual])
  const etiquetaVista = $derived(
    td.vistaPrevia(papel?.nombre ?? '', t.orientacionTexto[orientacion], actual + 1, total),
  )

  const opcionesPapel = $derived<OpcionBandeja[]>(
    PAPELES_RAPIDOS.flatMap((pid) => {
      const p = papeles.find((x) => x.id === pid)
      return p
        ? [{ valor: p.id, etiqueta: p.nombre.toUpperCase(), etiquetaAccesible: p.nombre }]
        : []
    }),
  )
  const opcionesColor: OpcionBandeja<ModoColor>[] = [
    { valor: 'color', etiqueta: t.color },
    { valor: 'gris', etiqueta: t.gris },
    { valor: 'byn', etiqueta: t.byn, etiquetaAccesible: t.bynAccesible },
  ]
  const opcionesOrientacion: OpcionBandeja<Orientacion>[] = [
    { valor: 'vertical', etiqueta: t.vertical, etiquetaAccesible: t.verticalAccesible },
    { valor: 'horizontal', etiqueta: t.horizontal, etiquetaAccesible: t.horizontalAccesible },
  ]
</script>

<section class="maquetar" aria-label={td.region}>
  <PantallaLCD etiqueta={etiquetaVista} altoMinimo="13.5rem">
    {#snippet encabezado()}
      <span>{t.hoja} {papel?.nombre.toUpperCase() ?? ''}</span>
      <span>{td.paginas(total)}</span>
    {/snippet}
    <div class="vista">
      {#if hoja}
        <VistaHoja {hoja} etiqueta={etiquetaVista} {modoColor} />
      {/if}
    </div>
    {#snippet pie()}
      <span>{total ? td.paginaDe(actual + 1, total) : ''}</span>
      <span>{td.ajustada}</span>
    {/snippet}
  </PantallaLCD>

  {#if total > 1}
    <div class="paginador">
      <Boton
        simbolo
        aria-label={td.anterior}
        disabled={actual === 0}
        onclick={() => (indice = actual - 1)}
      >
        ‹
      </Boton>
      <span aria-live="polite">{td.paginaDe(actual + 1, total)}</span>
      <Boton
        simbolo
        aria-label={td.siguiente}
        disabled={actual >= total - 1}
        onclick={() => (indice = actual + 1)}
      >
        ›
      </Boton>
    </div>
  {/if}

  <Bandeja etiqueta={t.bandejaPapel} opciones={opcionesPapel} bind:valor={papelId} />

  <label class="campo">
    <span>{t.otroPapel}</span>
    <select id="{id}-papel" bind:value={papelId}>
      {#each papeles as p (p.id)}
        <option value={p.id}>{p.nombre}</option>
      {/each}
    </select>
  </label>

  <Bandeja etiqueta={t.orientacion} opciones={opcionesOrientacion} bind:valor={orientacion} />
  <Bandeja
    etiqueta={t.modoColor}
    variante="teclas"
    opciones={opcionesColor}
    bind:valor={modoColor}
  />

  <Boton
    variante="copiar"
    tamano="grande"
    ancho
    disabled={!total || ocupado}
    onclick={() => oncopiar?.(hojas)}
  >
    {t.copiar}
  </Boton>
</section>

<style>
  .maquetar {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .vista {
    height: var(--alto-vista, 13.5rem);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .paginador {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    font-size: var(--texto-etiqueta);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .campo {
    display: flex;
    flex-direction: column;
    gap: 0.1875rem;
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.04em;
    color: var(--tinta-suave);
  }

  select {
    min-height: var(--tactil-minimo);
    padding: 0 0.5rem;
    border: 2px solid var(--placa);
    border-radius: var(--radio-tecla);
    background: var(--tecla-claro);
    color: var(--tinta);
    font: inherit;
    font-size: 1rem; /* 16 px: evita el zoom automático de iOS al enfocar */
  }
</style>
