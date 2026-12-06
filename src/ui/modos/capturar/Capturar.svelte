<!--
  @component
  Modo Capturar: cámara en vivo con el borde detectado encima, selector
  CARNÉ 2 CARAS / DOCUMENTO, tipo de documento, cara (frente o reverso) y las
  teclas GALERÍA, FOTO y ARCHIVOS.

  Entradas: `modo`, `cara` y `documentoId` (admiten `bind:`), `documentos`
  (catálogo de `src/core`), `carasCapturadas`, `paginas`, `camara` (por
  defecto `crearCamaraNavegador()`) y `detectarEnVivo` (opcional; la
  integración lo conecta al motor).
  Salida: `oncaptura(captura)` con cada foto. En modo carné, al capturar el
  frente pasa sola al reverso.

  Si no hay cámara en vivo (sin permiso, navegador viejo, http), FOTO abre la
  cámara del sistema con `<input capture>`, que funciona en todos los equipos.
-->
<script lang="ts">
  import { onMount } from 'svelte'
  import type { Esquinas, TipoDocumento } from '../../../core/types'
  import Bandeja from '../../components/Bandeja.svelte'
  import Boton from '../../components/Boton.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import {
    DETECCIONES_ESTABLES,
    esImagen,
    clasificarErrorCamara,
    esquinasParecidas,
    LADO_CUADRO,
    luminanciaMedia,
    puntosPoligono,
    UMBRAL_POCA_LUZ,
  } from './analisis'
  import { es } from '../../../i18n/es'
  import type {
    Camara,
    Captura,
    Cara,
    CarasCapturadas,
    DetectarEnVivo,
    ErrorCamara,
    ModoCaptura,
    OrigenCaptura,
  } from './tipos'

  const t = es.capturar
  const carasAccesibles = t.carasAccesibles

  interface Props {
    modo?: ModoCaptura
    /** Cara que se va a capturar (modo carné). */
    cara?: Cara
    /** Id del tipo de documento elegido (modo carné). */
    documentoId?: string
    /** Catálogo de tipos de documento (`listarDocumentos()` de src/core). */
    documentos?: readonly TipoDocumento[]
    /** Caras ya capturadas, para las marcas ✓. */
    carasCapturadas?: CarasCapturadas
    /** Páginas ya capturadas (modo documento). */
    paginas?: number
    /** Cámara en vivo (la app pasa el adaptador de src/adapters/camara). Sin ella, solo FOTO del sistema. */
    camara?: Camara
    detectarEnVivo?: DetectarEnVivo
    /** Milisegundos entre análisis del video. */
    intervalo?: number
    /** Deshabilita las teclas mientras la app trabaja. */
    ocupado?: boolean
    oncaptura?: (captura: Captura) => void
  }

  let {
    modo = $bindable('carne'),
    cara = $bindable('frente'),
    documentoId = $bindable(),
    documentos = [],
    carasCapturadas = { frente: false, reverso: false },
    paginas = 0,
    camara,
    detectarEnVivo,
    intervalo = 450,
    ocupado = false,
    oncaptura,
  }: Props = $props()

  const id = $props.id()

  type EstadoCamara = 'apagada' | 'encendiendo' | 'lista' | 'error'
  let estadoCamara = $state<EstadoCamara>('apagada')
  let errorCamara = $state<ErrorCamara | null>(null)
  let video = $state<HTMLVideoElement>()
  let entradaSistema = $state<HTMLInputElement>()
  let entradaGaleria = $state<HTMLInputElement>()
  let entradaArchivos = $state<HTMLInputElement>()

  /** Tamaño del cuadro analizado: es el viewBox del borde superpuesto. */
  let cuadro = $state({ ancho: 0, alto: 0 })
  let deteccion = $state<Esquinas | null>(null)
  let estables = $state(0)
  let luz = $state<number | null>(null)
  let tomando = $state(false)
  let aviso = $state<string | null>(null)

  let temporizador: ReturnType<typeof setTimeout> | undefined
  let temporizadorAviso: ReturnType<typeof setTimeout> | undefined
  let analizando = false
  let vivo = true

  $effect.pre(() => {
    if (!documentoId && documentos[0]) documentoId = documentos[0].id
  })

  const nombreCara = $derived(cara === 'frente' ? t.caraFrente : t.caraReverso)
  const caraAccesible = $derived(modo === 'carne' ? carasAccesibles[cara] : null)
  const detectado = $derived(deteccion !== null && estables >= DETECCIONES_ESTABLES)

  const opcionesModo = [
    { valor: 'carne' as const, etiqueta: t.modoCarne, etiquetaAccesible: t.modoCarneAccesible },
    {
      valor: 'documento' as const,
      etiqueta: t.modoDocumento,
      etiquetaAccesible: t.modoDocumentoAccesible,
    },
  ]
  const opcionesCara = $derived(
    (['frente', 'reverso'] as const).map((c) => {
      const nombre = c === 'frente' ? t.caraFrente : t.caraReverso
      const lista = carasCapturadas[c]
      return {
        valor: c,
        etiqueta: lista ? `${nombre} ${t.capturada}` : nombre,
        etiquetaAccesible: lista ? `${carasAccesibles[c]}, ${t.caraCapturadaAccesible}` : undefined,
      }
    }),
  )

  async function encender() {
    if (!video || !vivo) return
    if (!camara?.disponible()) {
      estadoCamara = 'error'
      errorCamara = 'no-soportada'
      return
    }
    estadoCamara = 'encendiendo'
    errorCamara = null
    try {
      await camara.abrir(video)
      if (!vivo) return camara.cerrar()
      estadoCamara = 'lista'
      programar()
    } catch (e) {
      if (!vivo) return
      estadoCamara = 'error'
      errorCamara = clasificarErrorCamara(e)
    }
  }

  function apagar() {
    clearTimeout(temporizador)
    camara?.cerrar()
    estadoCamara = 'apagada'
    deteccion = null
    estables = 0
    luz = null
  }

  function programar() {
    clearTimeout(temporizador)
    if (vivo && estadoCamara === 'lista') temporizador = setTimeout(analizar, intervalo)
  }

  async function analizar() {
    if (!video || analizando || estadoCamara !== 'lista') return programar()
    analizando = true
    try {
      const c = camara?.leerCuadro(video, LADO_CUADRO)
      if (!c) return
      cuadro = { ancho: c.ancho, alto: c.alto }
      luz = luminanciaMedia(c.datos)
      if (!detectarEnVivo) return
      const d = await detectarEnVivo(c)
      if (!d || !vivo) return
      if (!d.automatica) {
        deteccion = null
        estables = 0
        return
      }
      const anterior = deteccion
      estables =
        anterior && esquinasParecidas(anterior, d.esquinas, Math.max(c.ancho, c.alto))
          ? estables + 1
          : 1
      deteccion = d.esquinas
    } catch {
      // Un cuadro fallido no detiene la vista en vivo.
      deteccion = null
      estables = 0
    } finally {
      analizando = false
      programar()
    }
  }

  function avisar(texto: string) {
    aviso = texto
    clearTimeout(temporizadorAviso)
    temporizadorAviso = setTimeout(() => (aviso = null), 2500)
  }

  function entregar(archivo: Blob, origen: OrigenCaptura) {
    const captura: Captura = { archivo, origen, modo }
    if (modo === 'carne') captura.cara = cara
    const nombre = modo === 'carne' ? nombreCara : null
    oncaptura?.(captura)
    avisar(t.capturadaAviso(nombre))
    if (modo === 'carne' && cara === 'frente' && !carasCapturadas.reverso) cara = 'reverso'
  }

  async function alFoto() {
    if (ocupado || tomando) return
    if (estadoCamara !== 'lista' || !video || !camara) {
      entradaSistema?.click()
      return
    }
    tomando = true
    try {
      entregar(await camara.tomarFoto(video), 'camara')
    } catch {
      // Si la cámara en vivo falla al disparar, se usa la del sistema.
      entradaSistema?.click()
    } finally {
      tomando = false
    }
  }

  function alElegir(e: Event, origen: OrigenCaptura) {
    const entrada = e.currentTarget as HTMLInputElement
    const archivos = Array.from(entrada.files ?? [])
    entrada.value = ''
    if (!archivos.length) return
    const validos = archivos.filter(esImagen)
    if (!validos.length) return avisar(t.archivoNoValido)
    // En modo carné solo cuenta la primera foto; en documento, todas son páginas.
    for (const a of modo === 'carne' ? validos.slice(0, 1) : validos) entregar(a, origen)
  }

  function alVisibilidad() {
    if (document.hidden) apagar()
    else if (estadoCamara === 'apagada') void encender()
  }

  onMount(() => {
    vivo = true
    void encender()
    document.addEventListener('visibilitychange', alVisibilidad)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', alVisibilidad)
      clearTimeout(temporizadorAviso)
      apagar()
    }
  })

  const lineaEstado = $derived.by(() => {
    if (aviso) return aviso
    if (tomando) return t.tomando
    if (estadoCamara === 'encendiendo') return t.encendiendo
    if (estadoCamara === 'lista' && detectarEnVivo) return detectado ? t.detectado : t.buscando
    return ''
  })
  const textoPie = $derived(
    modo === 'carne' ? t.caraActual(nombreCara, cara === 'frente' ? 1 : 2) : t.paginas(paginas),
  )
  const reintentable = $derived(
    errorCamara === 'denegada' || errorCamara === 'ocupada' || errorCamara === 'desconocido',
  )
</script>

<div class="capturar">
  <PantallaLCD etiqueta={t.region}>
    {#snippet encabezado()}
      <span>{t.lcdCamara}</span>
      <span>{detectarEnVivo && estadoCamara === 'lista' ? t.bordesAuto : t.bordesNo}</span>
    {/snippet}

    <div class="visor">
      <video
        bind:this={video}
        class={{ oculto: estadoCamara !== 'lista' }}
        muted
        playsinline
        autoplay
        disablepictureinpicture
        aria-hidden="true"
      ></video>

      {#if estadoCamara === 'lista' && deteccion && cuadro.ancho}
        <svg
          class="superpuesto"
          viewBox="0 0 {cuadro.ancho} {cuadro.alto}"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <polygon class={['borde', { estable: detectado }]} points={puntosPoligono(deteccion)} />
        </svg>
      {/if}

      {#if estadoCamara === 'error' && errorCamara}
        <div class="aviso-camara">
          <p>{t.errores[errorCamara]}</p>
          {#if reintentable}
            <Boton tamano="chico" aria-label={t.reintentarAccesible} onclick={encender}>
              {t.reintentar}
            </Boton>
          {/if}
        </div>
      {/if}

      <p class="estado" role="status">{lineaEstado}</p>
    </div>

    {#snippet pie()}
      <span>{textoPie}</span>
      {#if luz !== null}<span>{luz < UMBRAL_POCA_LUZ ? t.pocaLuz : t.luzOk}</span>{/if}
    {/snippet}
  </PantallaLCD>

  <Bandeja
    etiqueta={t.queEscaneas}
    variante="teclas"
    opciones={opcionesModo}
    bind:valor={modo}
    deshabilitada={ocupado}
  />

  {#if modo === 'carne'}
    {#if documentos.length}
      <div class="tipo">
        <label class="rotulo" for="{id}-tipo">{t.tipoDocumento}</label>
        <div class="display">
          <select id="{id}-tipo" bind:value={documentoId} disabled={ocupado}>
            {#each documentos as d (d.id)}
              <option value={d.id}>{d.nombre} · {t.medida(d.medida.ancho, d.medida.alto)}</option>
            {/each}
          </select>
          <span class="flecha" aria-hidden="true">▼</span>
        </div>
      </div>
    {/if}

    <Bandeja
      etiqueta={t.selectorCara}
      ocultarEtiqueta
      variante="teclas"
      opciones={opcionesCara}
      bind:valor={cara}
      deshabilitada={ocupado}
    />
  {/if}

  <div class="disparo">
    <Boton
      aria-label={t.galeriaAccesible}
      disabled={ocupado}
      onclick={() => entradaGaleria?.click()}
    >
      {t.galeria}
    </Boton>
    <button
      type="button"
      class="obturador"
      aria-label={t.fotoAccesible(caraAccesible)}
      disabled={ocupado || tomando}
      onclick={alFoto}
    >
      {t.foto}
    </button>
    <Boton
      aria-label={t.archivosAccesible}
      disabled={ocupado}
      onclick={() => entradaArchivos?.click()}
    >
      {t.archivos}
    </Boton>
  </div>

  <!-- Entradas nativas ocultas: el sistema muestra su propio selector o cámara. -->
  <input
    bind:this={entradaSistema}
    class="solo-lector"
    type="file"
    accept="image/*"
    capture="environment"
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => alElegir(e, 'camara')}
  />
  <input
    bind:this={entradaGaleria}
    class="solo-lector"
    type="file"
    accept="image/*"
    multiple={modo === 'documento'}
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => alElegir(e, 'galeria')}
  />
  <input
    bind:this={entradaArchivos}
    class="solo-lector"
    type="file"
    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
    multiple={modo === 'documento'}
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => alElegir(e, 'archivos')}
  />
</div>

<style>
  .capturar {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .visor {
    position: relative;
    width: 100%;
    height: var(--alto-vista, min(42vh, 330px));
    overflow: hidden;
    border-radius: 3px;
    background: #7f9461;
  }

  @supports (height: 1dvh) {
    .visor {
      height: var(--alto-vista, min(42dvh, 330px));
    }
  }

  video,
  .superpuesto {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  video {
    object-fit: contain;
    background: var(--lcd-tinta);
  }

  .oculto {
    visibility: hidden;
  }

  .borde {
    fill: rgba(195, 211, 162, 0.18);
    stroke: var(--lcd-hoja);
    stroke-width: 3;
    stroke-dasharray: 8 6;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }

  .borde.estable {
    stroke: var(--led-ambar);
    stroke-dasharray: none;
  }

  .aviso-camara {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    padding: 1rem;
    text-align: center;
  }

  .aviso-camara p {
    margin: 0;
  }

  .estado {
    position: absolute;
    right: 0;
    bottom: 0.5rem;
    left: 0;
    margin: 0;
    text-align: center;
    font-size: 1.125rem;
    color: var(--lcd-tinta);
    text-shadow: 0 0 4px var(--lcd-claro);
  }

  .estado:empty {
    display: none;
  }

  .tipo {
    display: flex;
    flex-direction: column;
  }

  .rotulo {
    margin-bottom: 0.1875rem;
    font-family: var(--fuente-panel);
    font-size: var(--texto-etiqueta);
    letter-spacing: 0.08em;
    color: var(--tinta-suave);
  }

  .display {
    position: relative;
    border-radius: var(--radio-placa);
    background: var(--placa);
    box-shadow: inset 0 2px 5px #000;
  }

  select {
    width: 100%;
    min-height: var(--tactil-minimo);
    padding: 0 2rem 0 0.625rem;
    border: 0;
    border-radius: var(--radio-placa);
    font-family: var(--fuente-lcd);
    font-size: 1.375rem;
    color: var(--display-tinta);
    text-shadow: 0 0 8px rgba(255, 154, 31, 0.5);
    background: transparent;
    appearance: none;
    -webkit-appearance: none;
    text-overflow: ellipsis;
    cursor: pointer;
  }

  select option {
    font-family: var(--fuente-panel);
    font-size: 1rem;
    color: var(--tinta);
    background: var(--tecla-claro);
    text-shadow: none;
  }

  select:focus-visible {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  .flecha {
    position: absolute;
    top: 50%;
    right: 0.75rem;
    transform: translateY(-50%);
    font-size: 0.875rem;
    color: var(--placa-etiqueta);
    pointer-events: none;
  }

  .disparo {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }

  .obturador {
    width: 84px;
    height: 84px;
    border: 6px solid var(--placa);
    border-radius: 50%;
    font-family: var(--fuente-panel);
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--tinta);
    background: radial-gradient(circle at 40% 35%, var(--tecla-claro), var(--tecla-oscuro));
    box-shadow: 0 4px 0 var(--tecla-sombra);
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: transform var(--transicion-tecla);
  }

  .obturador:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 var(--tecla-sombra);
  }

  .obturador:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .obturador:focus-visible {
    outline: var(--foco-grosor) solid var(--foco);
    outline-offset: var(--foco-separacion);
  }

  .solo-lector {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    opacity: 0;
  }

  @media (forced-colors: active) {
    .borde {
      stroke: Highlight;
    }
    .obturador {
      border-color: ButtonText;
    }
  }
</style>
