<!--
  @component
  Modo Ajustar: la foto con sus cuatro esquinas arrastrables, una lupa ×3
  mientras se mueve una esquina y las teclas GIRAR, AUTO y REPETIR.

  Entradas: `imagen` (url + tamaño de trabajo del motor), `esquinas` y
  `rotacion` (ambas admiten `bind:`), `automatica` y, en modo carné, `cara` y
  `carasListas`.
  Salidas: `oncambio` tras cada ajuste, `onsiguiente` al confirmar (ambas con
  `ResultadoAjuste`, que trae `esquinasRecorte` para `motor.recortar`),
  `ondetectar` para AUTO (la integración llama a `motor.detectar`),
  `onrepetir` y `oncara`.
  Las esquinas son botones nativos: se enfocan con Tab y se mueven con las flechas.
-->
<script lang="ts">
  import type { Esquinas, Punto } from '../../../core/types'
  import Bandeja from '../../components/Bandeja.svelte'
  import Boton from '../../components/Boton.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import {
    aVista,
    deltaFlecha,
    deVista,
    esCuadrilateroValido,
    esquinasParaRecorte,
    girar,
    moverEsquina,
    pasoTeclado,
    recuadroPorDefecto,
    tamanoVista,
    transformacionSvg,
    type Rotacion,
  } from './geometria'
  import { es } from '../../../i18n/es'
  import type {
    Cara,
    CarasCapturadas,
    DeteccionAjuste,
    ImagenAjuste,
    ResultadoAjuste,
  } from './tipos'

  const t = es.ajustar

  interface Props {
    /** Foto a ajustar. null muestra un aviso para volver a capturar. */
    imagen: ImagenAjuste | null
    /** Esquinas en píxeles de la imagen de trabajo. Sin valor: recuadro al 10 %. */
    esquinas?: Esquinas
    rotacion?: Rotacion
    /** true si las esquinas vienen de la detección automática. */
    automatica?: boolean
    /** Modo carné: cara que se ajusta. */
    cara?: Cara
    /** Modo carné: muestra el selector de cara con las ya capturadas. */
    carasListas?: CarasCapturadas
    /** Modo documento: número de página (desde 1). */
    pagina?: number
    /** Deshabilita las teclas mientras la app trabaja. */
    ocupado?: boolean
    /** Tamaño de la lupa en píxeles CSS. */
    tamanoLupa?: number
    ondetectar?: () => Promise<DeteccionAjuste>
    onrepetir?: () => void
    oncambio?: (resultado: ResultadoAjuste) => void
    onsiguiente?: (resultado: ResultadoAjuste) => void
    oncara?: (cara: Cara) => void
  }

  let {
    imagen,
    esquinas = $bindable(),
    rotacion = $bindable(0),
    automatica = $bindable(false),
    cara,
    carasListas,
    pagina,
    ocupado = false,
    tamanoLupa = 96,
    ondetectar,
    onrepetir,
    oncambio,
    onsiguiente,
    oncara,
  }: Props = $props()

  const ZOOM = 3
  const id = $props.id()

  type Estado = 'listo' | 'detectando' | 'detectado' | 'no-detectado' | 'error'
  let estado = $state<Estado>('listo')
  let escenario = $state<HTMLDivElement>()
  let anchoEscenario = $state(0)
  /** Esquina que se arrastra o que tiene el foco por teclado (muestra la lupa). */
  let activa = $state<number | null>(null)
  let teclado = $state(false)
  let arrastrando = $state(false)
  let arrastre: {
    indice: number
    puntero: number
    origen: Punto
    cx: number
    cy: number
    escala: number
  } | null = null

  // Recuadro por defecto si llega una imagen sin esquinas.
  $effect.pre(() => {
    if (imagen && !esquinas) esquinas = recuadroPorDefecto(imagen)
  })

  const vista = $derived(imagen ? tamanoVista(imagen, rotacion) : { ancho: 1, alto: 1 })
  const puntos = $derived(
    imagen && esquinas ? esquinas.map((p) => aVista(p, imagen, rotacion)) : [],
  )
  const valido = $derived(!!imagen && !!esquinas && esCuadrilateroValido(esquinas, imagen))
  const poligono = $derived(puntos.map((p) => `${p.x},${p.y}`).join(' '))
  /** Sombra fuera del recorte: rectángulo completo menos el polígono (evenodd). */
  const sombra = $derived(
    puntos.length === 4
      ? `M0 0H${vista.ancho}V${vista.alto}H0Z M${puntos.map((p) => `${p.x} ${p.y}`).join('L')}Z`
      : '',
  )
  /** Índice de posición en pantalla de la esquina guardada `i` (cambia al girar). */
  const posicion = (i: number) => (i + rotacion / 90) % 4

  const mostrarLupa = $derived(activa !== null && (arrastrando || teclado))
  const lupa = $derived.by(() => {
    const p = activa === null ? undefined : puntos[activa]
    if (!p || anchoEscenario <= 0) return null
    const radio = (tamanoLupa / 2 / ZOOM) * (vista.ancho / anchoEscenario)
    // La lupa va en la esquina opuesta (en diagonal) al punto, para que el dedo no la tape.
    const derecha = p.x < vista.ancho / 2
    const abajo = p.y < vista.alto / 2
    return { p, radio, derecha, abajo }
  })

  function resultado(): ResultadoAjuste | null {
    if (!esquinas) return null
    return {
      esquinas,
      rotacion,
      esquinasRecorte: esquinasParaRecorte(esquinas, rotacion),
      valido,
    }
  }

  function avisar() {
    const r = resultado()
    if (r) oncambio?.(r)
  }

  function moverA(indice: number, puntoVista: Punto) {
    if (!imagen || !esquinas) return
    esquinas = moverEsquina(esquinas, indice, deVista(puntoVista, imagen, rotacion), imagen)
    automatica = false
  }

  /** Mide el escenario si ResizeObserver aún no lo hizo (la lupa necesita el ancho). */
  function medir() {
    const ancho = escenario?.getBoundingClientRect().width ?? 0
    if (ancho > 0 && ancho !== anchoEscenario) anchoEscenario = ancho
  }

  function alPresionar(e: PointerEvent, indice: number) {
    if (!escenario || ocupado || !puntos[indice]) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.preventDefault()
    const rect = escenario.getBoundingClientRect()
    if (rect.width <= 0) return
    medir()
    ;(e.currentTarget as HTMLElement).focus({ preventScroll: true })
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    teclado = false
    arrastre = {
      indice,
      puntero: e.pointerId,
      origen: { ...puntos[indice] },
      cx: e.clientX,
      cy: e.clientY,
      escala: vista.ancho / rect.width,
    }
    arrastrando = true
    activa = indice
  }

  function alMover(e: PointerEvent) {
    if (!arrastre || e.pointerId !== arrastre.puntero) return
    e.preventDefault()
    const { origen, cx, cy, escala, indice } = arrastre
    moverA(indice, {
      x: origen.x + (e.clientX - cx) * escala,
      y: origen.y + (e.clientY - cy) * escala,
    })
  }

  function alSoltar(e: PointerEvent) {
    if (!arrastre || e.pointerId !== arrastre.puntero) return
    arrastre = null
    arrastrando = false
    activa = null
    avisar()
  }

  function alTecla(e: KeyboardEvent, indice: number) {
    if (!imagen || ocupado || !puntos[indice]) return
    const d = deltaFlecha(e.key, pasoTeclado(imagen, e.shiftKey))
    if (!d) return
    e.preventDefault()
    medir()
    teclado = true
    activa = indice
    const p = puntos[indice]
    moverA(indice, { x: p.x + d.x, y: p.y + d.y })
    avisar()
  }

  function alGirar() {
    rotacion = girar(rotacion)
    avisar()
  }

  async function alDetectar() {
    if (!ondetectar || !imagen) return
    estado = 'detectando'
    try {
      const d = await ondetectar()
      esquinas = d.esquinas.map((p) => ({ ...p })) as Esquinas
      automatica = d.automatica
      estado = d.automatica ? 'detectado' : 'no-detectado'
      avisar()
    } catch {
      estado = 'error'
    }
  }

  function alSiguiente() {
    const r = resultado()
    if (r && r.valido) onsiguiente?.(r)
  }

  const mensaje = $derived.by(() => {
    if (!imagen) return t.sinFoto
    if (estado === 'detectando') return t.detectando
    if (!valido) return t.invalido
    if (estado === 'detectado') return t.detectado
    if (estado === 'no-detectado') return t.noDetectado
    if (estado === 'error') return t.errorDeteccion
    return t.ayuda
  })

  const etiquetaDerecha = $derived(
    cara ? t.caras[cara] : pagina !== undefined ? t.pagina(pagina) : '',
  )

  const opcionesCara = $derived(
    (['frente', 'reverso'] as const).map((c) => ({
      valor: c,
      etiqueta: carasListas?.[c] ? `${t.caras[c]} ${t.caraLista}` : t.caras[c],
    })),
  )
</script>

<div class="ajustar">
  <PantallaLCD etiqueta={t.region}>
    {#snippet encabezado()}
      <span>{t.titulo}</span>
      <span>{etiquetaDerecha}</span>
    {/snippet}

    {#if imagen && esquinas}
      <div
        class="escenario"
        bind:this={escenario}
        bind:clientWidth={anchoEscenario}
        style:--proporcion={vista.ancho / vista.alto}
        role="group"
        aria-label={t.region}
        aria-describedby="{id}-instrucciones"
      >
        <svg
          class="foto"
          viewBox="0 0 {vista.ancho} {vista.alto}"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g transform={transformacionSvg(imagen, rotacion)}>
            <image
              href={imagen.url}
              width={imagen.ancho}
              height={imagen.alto}
              preserveAspectRatio="none"
            />
          </g>
          <path class="sombra" d={sombra} fill-rule="evenodd" />
          <polygon class={['borde', { invalido: !valido }]} points={poligono} />
        </svg>

        {#each puntos as p, i (i)}
          <button
            type="button"
            class={['asa', { activa: activa === i }]}
            style:left="{(p.x / vista.ancho) * 100}%"
            style:top="{(p.y / vista.alto) * 100}%"
            aria-label={t.esquina(t.posiciones[posicion(i)] ?? '')}
            aria-describedby="{id}-instrucciones"
            disabled={ocupado}
            onpointerdown={(e) => alPresionar(e, i)}
            onpointermove={alMover}
            onpointerup={alSoltar}
            onpointercancel={alSoltar}
            onkeydown={(e) => alTecla(e, i)}
            onfocus={() => (activa = i)}
            onblur={() => {
              if (!arrastre) {
                activa = null
                teclado = false
              }
            }}
          >
            <span class="punto" aria-hidden="true"></span>
          </button>
        {/each}

        {#if mostrarLupa && lupa}
          <div
            class={['lupa', { derecha: lupa.derecha, abajo: lupa.abajo }]}
            style:width="{tamanoLupa}px"
            style:height="{tamanoLupa}px"
            aria-hidden="true"
            data-lupa
          >
            <svg
              viewBox="{lupa.p.x - lupa.radio} {lupa.p.y - lupa.radio} {lupa.radio *
                2} {lupa.radio * 2}"
            >
              <g transform={transformacionSvg(imagen, rotacion)}>
                <image
                  href={imagen.url}
                  width={imagen.ancho}
                  height={imagen.alto}
                  preserveAspectRatio="none"
                />
              </g>
              <polygon class="borde" points={poligono} />
            </svg>
            <span class="mira"></span>
          </div>
        {/if}
        <p id="{id}-instrucciones" class="solo-lector">{t.instrucciones}</p>
      </div>
    {:else}
      <div class="vacio">{t.sinFoto}</div>
    {/if}

    {#snippet pie()}
      <span class="mensaje" role="status">{mensaje}</span>
      {#if imagen}
        <span class="estado-derecha">
          {#if rotacion}{t.giro(rotacion)}
          {:else}{automatica ? t.bordesAuto : t.bordesManual}{/if}
        </span>
      {/if}
    {/snippet}
  </PantallaLCD>

  <div class="teclas">
    <Boton aria-label={t.girarAccesible} disabled={!imagen || ocupado} onclick={alGirar}>
      {t.girar}
    </Boton>
    <Boton
      aria-label={t.autoAccesible}
      disabled={!imagen || !ondetectar || ocupado || estado === 'detectando'}
      onclick={alDetectar}
    >
      {t.auto}
    </Boton>
    <Boton
      aria-label={t.repetirAccesible}
      disabled={!onrepetir || ocupado}
      onclick={() => onrepetir?.()}
    >
      {t.repetir}
    </Boton>
  </div>

  {#if cara && carasListas}
    <Bandeja
      etiqueta={t.selectorCara}
      ocultarEtiqueta
      variante="teclas"
      opciones={opcionesCara}
      valor={cara}
      deshabilitada={ocupado}
      onchange={(c) => oncara?.(c)}
    />
  {/if}

  <div class="accion">
    <Boton
      variante="copiar"
      tamano="grande"
      ancho
      aria-label={t.siguienteAccesible}
      disabled={!valido || ocupado || !onsiguiente}
      onclick={alSiguiente}
    >
      {t.siguiente}
    </Boton>
  </div>
</div>

<style>
  .ajustar {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .escenario {
    /* Alto máximo de la foto: cabe con las teclas en un teléfono de 640 px. */
    --alto-max: var(--alto-vista, min(46vh, 440px));
    position: relative;
    width: min(100%, calc(var(--alto-max) * var(--proporcion)));
    aspect-ratio: var(--proporcion);
    margin: 0 auto;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  @supports (height: 1dvh) {
    .escenario {
      --alto-max: var(--alto-vista, min(46dvh, 440px));
    }
  }

  .foto {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 3px;
    background: var(--lcd-tinta);
  }

  .sombra {
    fill: rgba(31, 45, 18, 0.45);
  }

  .borde {
    fill: none;
    stroke: var(--led-ambar);
    stroke-width: 3;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }

  .borde.invalido {
    stroke: var(--led-rojo);
    stroke-dasharray: 6 4;
  }

  /* Área táctil de 44 px con un punto visible de 26 px. */
  .asa {
    position: absolute;
    width: var(--tactil-minimo);
    height: var(--tactil-minimo);
    margin: calc(var(--tactil-minimo) / -2);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    cursor: grab;
    touch-action: none;
    -webkit-tap-highlight-color: transparent;
  }

  .asa:active,
  .asa.activa {
    cursor: grabbing;
  }

  .punto {
    position: absolute;
    inset: 9px;
    border: 3px solid var(--lcd-tinta);
    border-radius: 50%;
    background: var(--led-ambar);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
  }

  .asa.activa .punto {
    inset: 6px;
    background: var(--display-tinta);
  }

  .asa:focus-visible {
    outline: var(--foco-grosor) solid var(--foco-sobre-oscuro);
    outline-offset: 0;
  }

  .lupa {
    position: absolute;
    top: 6px;
    left: 6px;
    overflow: hidden;
    border: 3px solid var(--lcd-tinta);
    border-radius: 50%;
    background: var(--lcd-tinta);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
    pointer-events: none;
  }

  .lupa.derecha {
    left: auto;
    right: 6px;
  }

  .lupa.abajo {
    top: auto;
    bottom: 6px;
  }

  .lupa svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .mira {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 14px;
    height: 14px;
    margin: -7px;
    border: 2px solid var(--led-ambar);
    border-radius: 50%;
  }

  .vacio {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 12rem;
    text-align: center;
  }

  .mensaje {
    flex: 1;
  }

  .estado-derecha {
    white-space: nowrap;
  }

  .teclas {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.375rem;
  }

  .solo-lector {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (forced-colors: active) {
    .borde {
      stroke: Highlight;
    }
    .punto {
      background: Highlight;
      border-color: CanvasText;
    }
  }
</style>
