<!--
  Modo Maquetar (ADR 0004, 0005, 0006): las dos caras de un documento en una hoja,
  a una escala relativa a su tamaño real, con vista previa en vivo.

  Componente autónomo: recibe los catálogos y las imágenes por props, guarda lo
  elegido en `ajustes` (admite bind:ajustes) y avisa con eventos. La misma
  `Disposicion` que dibuja la vista previa sale en `oncambio` y `oncopiar` para
  generar el PDF.
-->
<script lang="ts">
  import type { Disposicion, Papel, TipoDocumento } from '../../../core/types'
  import { es } from '../../../i18n/es'
  import Bandeja from '../../components/Bandeja.svelte'
  import Boton from '../../components/Boton.svelte'
  import Display from '../../components/Display.svelte'
  import Interruptor from '../../components/Interruptor.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import type { OpcionBandeja } from '../../components/tipos'
  import {
    AJUSTES_POR_DEFECTO,
    copiasReducidas,
    disposicionDe,
    ESCALA_MAXIMA,
    ESCALA_MINIMA,
    ESCALAS_RAPIDAS,
    formatoCm,
    hojaDesdeDisposicion,
    ID_PERSONALIZADO,
    limitarPorcentaje,
    maximoQueCabe,
    MEDIDA_MAXIMA_MM,
    MEDIDA_MINIMA_MM,
    PAPELES_RAPIDOS,
    PASO_ESCALA,
    pasoEscala,
    porcentaje,
  } from './ajustes'
  import type {
    AjustesMaquetar,
    CopiasPorHoja,
    ModoColor,
    VistaHoja as TipoVistaHoja,
  } from './tipos'
  import VistaHoja from './VistaHoja.svelte'

  const t = es.maquetar

  interface Props {
    /** Catálogo de papeles (listarPapeles()). */
    papeles: readonly Papel[]
    /** Catálogo de documentos (listarDocumentos()). */
    documentos: readonly TipoDocumento[]
    /** Lo que eligió el usuario. Admite `bind:ajustes`. */
    ajustes?: AjustesMaquetar
    /** URL de la imagen recortada del frente (sin ella se dibuja el rótulo). */
    frente?: string
    /** URL de la imagen recortada del reverso. */
    reverso?: string
    /** Deshabilita COPIAR, por ejemplo mientras se genera el PDF. */
    ocupado?: boolean
    /** Cada cambio de ajustes, con la disposición resultante (null si están incompletos). */
    oncambio?: (ajustes: AjustesMaquetar, disposicion: Disposicion | null) => void
    /** Pulsó COPIAR: la hoja a generar y la geometría exacta para el PDF. */
    oncopiar?: (detalle: {
      ajustes: AjustesMaquetar
      disposicion: Disposicion
      hoja: TipoVistaHoja
    }) => void
    /** Si se pasa, aparece la tecla COMPARTIR junto a COPIAR. */
    oncompartir?: () => void
    /** Si se pasa, aparece la tecla BORRAR TODO junto a COPIAR. */
    onborrartodo?: () => void
  }

  let {
    papeles,
    documentos,
    ajustes = $bindable({ ...AJUSTES_POR_DEFECTO }),
    frente,
    reverso,
    ocupado = false,
    oncambio,
    oncopiar,
    oncompartir,
    onborrartodo,
  }: Props = $props()

  const id = $props.id()

  const disposicion = $derived(disposicionDe(ajustes, papeles, documentos))
  const papel = $derived(papeles.find((p) => p.id === ajustes.papelId))
  const documento = $derived(documentos.find((d) => d.id === ajustes.documentoId))
  const hoja = $derived(
    disposicion &&
      hojaDesdeDisposicion(disposicion, {
        frente,
        reverso,
        etiquetaFrente: t.frente,
        etiquetaReverso: t.reverso,
      }),
  )
  const escalaActual = $derived(
    disposicion
      ? porcentaje(disposicion.escala)
      : ajustes.escala === 'ajustar'
        ? 100
        : porcentaje(ajustes.escala),
  )
  const maximo = $derived(disposicion && maximoQueCabe(disposicion))
  const reducidas = $derived(disposicion && copiasReducidas(disposicion))
  const cabe = $derived(disposicion?.cabe ?? false)
  const personalizado = $derived(ajustes.documentoId === ID_PERSONALIZADO)

  // Texto de las medidas personalizadas mientras se escriben (admite coma decimal).
  let anchoTexto = $state(String(ajustes.medidaPersonalizada?.ancho ?? ''))
  let altoTexto = $state(String(ajustes.medidaPersonalizada?.alto ?? ''))

  function cambiar(parcial: Partial<AjustesMaquetar>) {
    ajustes = { ...ajustes, ...parcial }
    oncambio?.(ajustes, disposicion)
  }

  function fijarPorcentaje(valor: number) {
    if (Number.isFinite(valor)) cambiar({ escala: limitarPorcentaje(valor) / 100 })
  }

  function leerMm(texto: string): number {
    return Number(texto.trim().replace(',', '.'))
  }

  function cambiarMedida() {
    cambiar({ medidaPersonalizada: { ancho: leerMm(anchoTexto), alto: leerMm(altoTexto) } })
  }

  function cambiarDocumento(valor: string) {
    if (valor === ID_PERSONALIZADO && !ajustes.medidaPersonalizada) {
      // Parte de la medida del documento anterior para no dejar la vista vacía.
      const base = documento?.medida
      if (base) {
        anchoTexto = String(base.ancho)
        altoTexto = String(base.alto)
        cambiar({ documentoId: valor, medidaPersonalizada: { ...base } })
        return
      }
    }
    cambiar({ documentoId: valor })
  }

  function copiar() {
    if (!disposicion || !hoja || !cabe) return
    oncopiar?.({ ajustes, disposicion, hoja })
  }

  const opcionesEscala: OpcionBandeja[] = [
    ...ESCALAS_RAPIDAS.map((v) => ({ valor: String(v), etiqueta: `${v}%` })),
    { valor: 'ajustar', etiqueta: t.ajustarHoja, etiquetaAccesible: t.ajustarHojaAccesible },
  ]
  const valorEscala = $derived(
    ajustes.escala === 'ajustar'
      ? 'ajustar'
      : (ESCALAS_RAPIDAS as readonly number[]).includes(porcentaje(ajustes.escala))
        ? String(porcentaje(ajustes.escala))
        : undefined,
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

  const opcionesOrientacion: OpcionBandeja<AjustesMaquetar['orientacion']>[] = [
    { valor: 'vertical', etiqueta: t.vertical, etiquetaAccesible: t.verticalAccesible },
    { valor: 'horizontal', etiqueta: t.horizontal, etiquetaAccesible: t.horizontalAccesible },
  ]

  const opcionesCaras: OpcionBandeja<AjustesMaquetar['distribucion']>[] = [
    { valor: 'apiladas', etiqueta: t.apiladas, etiquetaAccesible: t.apiladasAccesible },
    { valor: 'lado-a-lado', etiqueta: t.ladoALado, etiquetaAccesible: t.ladoALadoAccesible },
  ]

  const opcionesCopias: OpcionBandeja[] = [
    { valor: '1', etiqueta: '1' },
    { valor: '2', etiqueta: '2' },
    { valor: 'llenar', etiqueta: t.llenar, etiquetaAccesible: t.llenarAccesible },
  ]

  const etiquetaVista = $derived(
    t.vistaPrevia(
      papel?.nombre ?? '',
      t.orientacionTexto[ajustes.orientacion],
      disposicion?.juegos.length ?? 0,
      escalaActual,
    ),
  )
</script>

<section class="maquetar" aria-label={t.region}>
  <PantallaLCD etiqueta={etiquetaVista} altoMinimo="13.5rem">
    {#snippet encabezado()}
      <span>{t.hoja} {papel?.nombre.toUpperCase() ?? ''}</span>
      <span>{t.copiasLcd(disposicion?.juegos.length ?? 0)}</span>
    {/snippet}
    <div class="vista">
      {#if hoja}
        <VistaHoja {hoja} etiqueta={etiquetaVista} modoColor={ajustes.modoColor} alerta={!cabe} />
      {/if}
    </div>
    {#snippet pie()}
      <span>
        {#if disposicion}
          {formatoCm(disposicion.cara.ancho)} × {formatoCm(disposicion.cara.alto)} {t.cm}
        {/if}
      </span>
      <span class:parpadeo={!cabe}>{cabe ? t.cabe : t.noCabe}</span>
    {/snippet}
  </PantallaLCD>

  {#if maximo !== null && maximo !== undefined}
    <div class="aviso" role="status" id="{id}-aviso">
      <span class="signo" aria-hidden="true">!</span>
      {#if maximo >= ESCALA_MINIMA}
        <p>{t.avisoNoCabe(maximo)}</p>
        <Boton tamano="chico" onclick={() => fijarPorcentaje(maximo)}>{t.usarMaximo(maximo)}</Boton>
      {:else}
        <p>{t.avisoNoCabeNunca}</p>
      {/if}
    </div>
  {:else if reducidas}
    <div class="aviso" role="status">
      <span class="signo" aria-hidden="true">!</span>
      <p>{t.avisoReducidas(reducidas)}</p>
    </div>
  {/if}

  <div class="fila-escala">
    <div class="display">
      <Display
        etiqueta={ajustes.escala === 'ajustar' ? `${t.escala} · ${t.ajustada}` : t.escala}
        valor={escalaActual}
        unidad="%"
        unidadAccesible={t.porCiento}
      />
    </div>
    <div class="mas-menos">
      <Boton
        simbolo
        aria-label={t.aumentar(PASO_ESCALA)}
        disabled={escalaActual >= ESCALA_MAXIMA}
        onclick={() => fijarPorcentaje(pasoEscala(escalaActual, 1))}
      >
        +
      </Boton>
      <Boton
        simbolo
        aria-label={t.reducir(PASO_ESCALA)}
        disabled={escalaActual <= ESCALA_MINIMA}
        onclick={() => fijarPorcentaje(pasoEscala(escalaActual, -1))}
      >
        −
      </Boton>
    </div>
  </div>

  <Bandeja
    etiqueta={t.presets}
    ocultarEtiqueta
    variante="teclas"
    opciones={opcionesEscala}
    valor={valorEscala}
    onchange={(v) =>
      v === 'ajustar' ? cambiar({ escala: 'ajustar' }) : fijarPorcentaje(Number(v))}
  />

  <Bandeja
    etiqueta={t.bandejaPapel}
    opciones={opcionesPapel}
    valor={ajustes.papelId}
    onchange={(v) => cambiar({ papelId: v })}
  />

  <div class="fila-color">
    <div class="color">
      <Bandeja
        etiqueta={t.modoColor}
        variante="teclas"
        opciones={opcionesColor}
        valor={ajustes.modoColor}
        onchange={(v) => cambiar({ modoColor: v })}
      />
    </div>
    <Interruptor
      etiqueta={t.corte}
      descripcion={t.corteDescripcion}
      activo={ajustes.lineasCorte}
      onchange={(v) => cambiar({ lineasCorte: v })}
    />
  </div>

  <details class="mas">
    <summary>{t.masOpciones}</summary>
    <div class="opciones">
      <label class="campo">
        <span>{t.documento}</span>
        <select
          value={ajustes.documentoId}
          onchange={(e) => cambiarDocumento(e.currentTarget.value)}
        >
          {#each documentos as d (d.id)}
            <option value={d.id}>{d.nombre}</option>
          {/each}
          <option value={ID_PERSONALIZADO}>{t.personalizado}</option>
        </select>
      </label>
      {#if documento && !documento.confirmado}
        <p class="nota">{t.sinConfirmar}</p>
      {/if}

      {#if personalizado}
        <div class="medidas">
          <label class="campo">
            <span>{t.ancho}</span>
            <input
              type="text"
              inputmode="decimal"
              bind:value={anchoTexto}
              onchange={cambiarMedida}
              aria-invalid={!disposicion}
              aria-describedby="{id}-medida"
            />
          </label>
          <label class="campo">
            <span>{t.alto}</span>
            <input
              type="text"
              inputmode="decimal"
              bind:value={altoTexto}
              onchange={cambiarMedida}
              aria-invalid={!disposicion}
              aria-describedby="{id}-medida"
            />
          </label>
        </div>
        <p class="nota" id="{id}-medida" class:error={!disposicion}>
          {t.medidaInvalida(MEDIDA_MINIMA_MM, MEDIDA_MAXIMA_MM)}
        </p>
      {/if}

      <label class="campo">
        <span>{t.otroPapel}</span>
        <select
          value={ajustes.papelId}
          onchange={(e) => cambiar({ papelId: e.currentTarget.value })}
        >
          {#each papeles as p (p.id)}
            <option value={p.id}>{p.nombre}</option>
          {/each}
        </select>
      </label>

      <label class="campo">
        <span>{t.escalaExacta}</span>
        <input
          type="number"
          inputmode="numeric"
          min={ESCALA_MINIMA}
          max={ESCALA_MAXIMA}
          step="1"
          value={escalaActual}
          onchange={(e) => fijarPorcentaje(e.currentTarget.valueAsNumber)}
        />
      </label>

      <Bandeja
        etiqueta={t.orientacion}
        opciones={opcionesOrientacion}
        valor={ajustes.orientacion}
        onchange={(v) => cambiar({ orientacion: v })}
      />
      <Bandeja
        etiqueta={t.caras}
        opciones={opcionesCaras}
        valor={ajustes.distribucion}
        onchange={(v) => cambiar({ distribucion: v })}
      />
      <Bandeja
        etiqueta={t.copiasPorHoja}
        variante="teclas"
        opciones={opcionesCopias}
        valor={String(ajustes.copias)}
        onchange={(v) => cambiar({ copias: (v === 'llenar' ? v : Number(v)) as CopiasPorHoja })}
      />
    </div>
  </details>

  <div class="acciones">
    <Boton
      variante="copiar"
      tamano="grande"
      ancho
      disabled={!cabe || ocupado}
      aria-describedby={maximo !== null && maximo !== undefined ? `${id}-aviso` : undefined}
      onclick={copiar}
    >
      {t.copiar}
    </Boton>
    {#if oncompartir || onborrartodo}
      <div class="secundarias">
        {#if oncompartir}
          <Boton tamano="chico" onclick={oncompartir}>{t.compartir}</Boton>
        {/if}
        {#if onborrartodo}
          <Boton variante="borrar" tamano="chico" onclick={onborrartodo}>{t.borrarTodo}</Boton>
        {/if}
      </div>
    {/if}
  </div>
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

  .aviso {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.625rem;
    border: 2px solid var(--tinta);
    border-radius: var(--radio-placa);
    background: #f4d48a;
    font-size: 0.75rem;
    line-height: 1.35;
    color: var(--tinta);
  }

  .aviso p {
    flex: 1;
    margin: 0;
  }

  .signo {
    font-size: 1.125rem;
    font-weight: 700;
  }

  .fila-escala,
  .fila-color,
  .acciones {
    display: flex;
    gap: 0.5rem;
    align-items: stretch;
  }

  .fila-color {
    align-items: flex-end;
  }

  .display,
  .color {
    flex: 1;
    min-width: 0;
  }

  .mas-menos,
  .secundarias {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .acciones {
    margin-top: 0.25rem;
  }

  .mas {
    border-radius: var(--radio-placa);
    background: var(--carcasa-oscuro);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.25);
  }

  summary {
    min-height: var(--tactil-minimo);
    display: flex;
    align-items: center;
    padding: 0 0.75rem;
    font-size: var(--texto-etiqueta);
    font-weight: 700;
    letter-spacing: 0.08em;
    cursor: pointer;
  }

  .opciones {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    padding: 0 0.75rem 0.75rem;
  }

  .campo {
    display: flex;
    flex-direction: column;
    gap: 0.1875rem;
    flex: 1;
    min-width: 0;
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.04em;
    color: var(--tinta-suave);
  }

  .medidas {
    display: flex;
    gap: 0.5rem;
  }

  select,
  input {
    min-height: var(--tactil-minimo);
    padding: 0 0.5rem;
    border: 2px solid var(--placa);
    border-radius: var(--radio-tecla);
    background: var(--tecla-claro);
    color: var(--tinta);
    font: inherit;
    font-size: 1rem; /* 16 px: evita el zoom automático de iOS al enfocar */
  }

  .nota {
    margin: 0;
    font-size: var(--texto-etiqueta);
    color: var(--tinta-suave);
  }

  .nota.error {
    color: #8a1f15;
    font-weight: 700;
  }

  @media (prefers-reduced-motion: no-preference) {
    .parpadeo {
      animation: parpadeo 1s steps(2, start) infinite;
    }
  }

  @keyframes parpadeo {
    to {
      visibility: hidden;
    }
  }
</style>
