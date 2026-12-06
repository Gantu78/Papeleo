<!--
  Panel único de "aparato" con cinco modos (ADR 0006). Conecta las pantallas
  con el estado del trabajo (src/app) y con las salidas locales (ADR 0007).
-->
<script lang="ts">
  import { tick } from 'svelte'
  import { listarDocumentos, listarPapeles } from './core'
  import type { Modo } from './core/types'
  import { es } from './i18n/es'
  import {
    compartirArchivo,
    crearCamaraNavegador,
    descargar,
    puedeCompartirArchivos,
  } from './app/dispositivo'
  import { Sesion, type Cara, type ErrorSesion, type Foto } from './app/sesion.svelte'
  import Bandeja from './ui/components/Bandeja.svelte'
  import Boton from './ui/components/Boton.svelte'
  import Led from './ui/components/Led.svelte'
  import type { OpcionBandeja } from './ui/components/tipos'
  import Impresion, { type HojaImpresion } from './ui/Impresion.svelte'
  import { Ajustar, type ResultadoAjuste } from './ui/modos/ajustar'
  import { Capturar, type Captura } from './ui/modos/capturar'
  import { Copiar, type AccionCopiar, type ResumenCopia } from './ui/modos/copiar'
  import type { PaginaDocumento } from './ui/modos/copiar/tipos'
  import {
    AJUSTES_POR_DEFECTO,
    Maquetar,
    MaquetarDocumento,
    medidaDocumento,
    porcentaje,
    type AjustesMaquetar,
    type ModoColor,
  } from './ui/modos/maquetar'
  import type { VistaHoja } from './ui/modos/maquetar/tipos'
  import { Mejorar } from './ui/modos/mejorar'

  const t = es.app
  const MODOS: readonly Modo[] = ['capturar', 'ajustar', 'mejorar', 'maquetar', 'copiar']
  const papeles = listarPapeles()
  const documentos = listarDocumentos()
  const camara = crearCamaraNavegador()
  const compartirDisponible = puedeCompartirArchivos()

  const sesion = new Sesion()

  /** Panel de escritorio: debe coincidir con la consulta @media del estilo de abajo. */
  const CONSULTA_ESCRITORIO = '(min-width: 960px)'
  let escritorio = $state(window.matchMedia(CONSULTA_ESCRITORIO).matches)
  $effect(() => {
    const consulta = window.matchMedia(CONSULTA_ESCRITORIO)
    const alCambiar = () => (escritorio = consulta.matches)
    consulta.addEventListener('change', alCambiar)
    return () => consulta.removeEventListener('change', alCambiar)
  })

  let modo = $state<Modo>('capturar')
  let caraCaptura = $state<Cara>('frente')
  let caraAjuste = $state<Cara>('frente')
  let indicePagina = $state(0)
  let ocupado = $state(false)
  let error = $state<ErrorSesion | null>(null)

  // Maquetar (carné) y Maquetar (documento).
  let ajustesMaquetar = $state<AjustesMaquetar>({ ...AJUSTES_POR_DEFECTO })
  let papelDocumento = $state(AJUSTES_POR_DEFECTO.papelId)
  let orientacionDocumento = $state<AjustesMaquetar['orientacion']>('vertical')
  let colorDocumento = $state<ModoColor>('color')
  let urlsCaras = $state<Partial<Record<Cara, string>>>({})
  let paginasDocumento = $state<PaginaDocumento[]>([])
  let preparando = $state(false)

  // Copiar.
  interface Salida {
    hojas: VistaHoja[]
    resumen: ResumenCopia
    color: ModoColor
    pdf?: Blob
  }
  let salida = $state<Salida | null>(null)
  let accion = $state<AccionCopiar | null>(null)
  let errorCopiar = $state<AccionCopiar | null>(null)
  let hojasImpresion = $state<HojaImpresion[]>([])

  const medidaCarne = $derived(medidaDocumento(ajustesMaquetar, documentos) ?? undefined)
  const esCarne = $derived(sesion.tipo === 'carne')

  const fotoAjuste = $derived<Foto | null>(
    esCarne ? sesion.caras[caraAjuste] : (sesion.paginas[indicePagina] ?? null),
  )

  const disponible = $derived<Record<Modo, boolean>>({
    capturar: true,
    ajustar: sesion.fotos.length > 0,
    mejorar: sesion.fotos.some((f) => f.recorte),
    maquetar: sesion.recortadas,
    copiar: salida !== null,
  })

  const opcionesModo = $derived<OpcionBandeja<Modo>[]>(
    MODOS.map((m) => ({
      valor: m,
      etiqueta: escritorio ? t.nombresModoLargos[m] : t.nombresModo[m],
      etiquetaAccesible: t.nombresModoAccesibles[m],
      deshabilitada: !disponible[m],
    })),
  )

  const estado = $derived.by(() => {
    if (ocupado || preparando || accion) return t.procesando
    if (sesion.fotos.length === 0) return t.falta.capturar
    if (esCarne && !sesion.caras.reverso) return t.falta.reverso
    if (!sesion.recortadas) return t.falta.ajustar
    return t.falta.listo
  })

  // --- Navegación por hash (#capturar, #ajustar…): el botón Atrás cambia de modo.

  function ir(destino: Modo) {
    modo = destino
    if (location.hash !== `#${destino}`) history.pushState(null, '', `#${destino}`)
  }

  function leerHash() {
    const pedido = location.hash.slice(1) as Modo
    if (MODOS.includes(pedido) && disponible[pedido]) modo = pedido
    else if (location.hash) history.replaceState(null, '', `#${modo}`)
  }

  $effect(() => {
    leerHash()
    window.addEventListener('popstate', leerHash)
    return () => window.removeEventListener('popstate', leerHash)
  })

  // Si el modo visible deja de tener sentido (por ejemplo, tras borrar), vuelve a Capturar.
  $effect(() => {
    if (!disponible[modo]) ir('capturar')
  })

  // Avisar antes de cerrar si hay trabajo sin descargar (ADR 0007).
  $effect(() => {
    if (!sesion.sinGuardar) return
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  })

  // --- Capturar

  /** Las fotos se cargan de una en una: en modo documento pueden llegar varias juntas. */
  let cola: Promise<void> = Promise.resolve()

  function alCapturar(captura: Captura) {
    cola = cola.then(() => cargarCaptura(captura))
  }

  async function cargarCaptura(captura: Captura) {
    ocupado = true
    error = null
    try {
      const foto = await sesion.cargar(captura.archivo)
      salida = null
      if (captura.modo === 'carne') {
        const cara = captura.cara ?? 'frente'
        sesion.ponerCara(cara, foto)
        caraAjuste = cara
        if (modo !== 'ajustar') ir('ajustar')
      } else {
        if (sesion.paginas.length === 0 || modo !== 'ajustar') {
          indicePagina = sesion.paginas.length
        }
        sesion.agregarPagina(foto)
        if (modo !== 'ajustar') ir('ajustar')
      }
    } catch (e) {
      console.error(e)
      error = 'cargar'
    } finally {
      ocupado = false
    }
  }

  const carasCapturadas = $derived({
    frente: !!sesion.caras.frente,
    reverso: !!sesion.caras.reverso,
  })

  // --- Ajustar

  function alCambiarAjuste(r: ResultadoAjuste) {
    if (fotoAjuste) {
      sesion.ajustar(fotoAjuste, {
        esquinas: r.esquinas,
        rotacion: r.rotacion,
        automatica: fotoAjuste.automatica,
      })
    }
  }

  async function alSiguienteAjuste(r: ResultadoAjuste) {
    const foto = fotoAjuste
    if (!foto) return
    alCambiarAjuste(r)
    ocupado = true
    error = null
    try {
      await sesion.recortar(foto, esCarne ? medidaCarne : undefined)
    } catch (e) {
      console.error(e)
      error = 'recortar'
      return
    } finally {
      ocupado = false
    }
    salida = null
    if (esCarne) {
      const otra: Cara = caraAjuste === 'frente' ? 'reverso' : 'frente'
      const fotoOtra = sesion.caras[otra]
      if (!fotoOtra) {
        caraCaptura = otra
        ir('capturar')
      } else if (!fotoOtra.recorte) {
        caraAjuste = otra
      } else {
        ir('mejorar')
      }
    } else {
      const pendiente = sesion.paginas.findIndex((p) => !p.recorte)
      if (pendiente >= 0) indicePagina = pendiente
      else ir('mejorar')
    }
  }

  function alRepetir() {
    if (esCarne) {
      caraCaptura = caraAjuste
    } else {
      sesion.quitarPagina(indicePagina)
      indicePagina = Math.max(0, Math.min(indicePagina, sesion.paginas.length - 1))
    }
    ir('capturar')
  }

  function quitarPagina() {
    sesion.quitarPagina(indicePagina)
    indicePagina = Math.max(0, Math.min(indicePagina, sesion.paginas.length - 1))
    salida = null
  }

  // --- Mejorar

  const imagenesMejorar = $derived(
    esCarne
      ? {
          frente: sesion.caras.frente?.recorte?.id,
          reverso: sesion.caras.reverso?.recorte?.id,
        }
      : { frente: sesion.paginas[indicePagina]?.recorte?.id },
  )

  function alCambiarMejora() {
    salida = null
  }

  // --- Maquetar: prepara las imágenes finales (recortadas y mejoradas).

  async function prepararFinales() {
    preparando = true
    error = null
    try {
      if (esCarne) {
        const urls: Partial<Record<Cara, string>> = {}
        for (const cara of ['frente', 'reverso'] as const) {
          const foto = sesion.caras[cara]
          if (!foto) continue
          await sesion.recortar(foto, medidaCarne)
          urls[cara] = (await sesion.final(foto)).url
        }
        urlsCaras = urls
      } else {
        const paginas: PaginaDocumento[] = []
        for (const foto of sesion.paginas) {
          await sesion.recortar(foto)
          const f = await sesion.final(foto)
          paginas.push({ url: f.url, ancho: f.ancho, alto: f.alto })
        }
        paginasDocumento = paginas
      }
    } catch (e) {
      console.error(e)
      error = 'mejorar'
    } finally {
      preparando = false
    }
  }

  $effect(() => {
    if (modo !== 'maquetar') return
    // Dependencias: la medida del documento y los ajustes de mejora.
    void medidaCarne
    void $state.snapshot(sesion.ajustesCaras)
    void $state.snapshot(sesion.ajustesDocumento)
    void prepararFinales()
  })

  function alCopiarCarne(detalle: {
    ajustes: AjustesMaquetar
    hoja: VistaHoja
    disposicion: { escala: number }
  }) {
    const papel = papeles.find((p) => p.id === detalle.ajustes.papelId)
    salida = {
      hojas: [detalle.hoja],
      resumen: {
        papel: papel?.nombre ?? '',
        escala: porcentaje(detalle.disposicion.escala),
        modoColor: detalle.ajustes.modoColor,
      },
      color: detalle.ajustes.modoColor,
    }
    errorCopiar = null
    ir('copiar')
  }

  function alCopiarDocumento(hojas: VistaHoja[]) {
    const papel = papeles.find((p) => p.id === papelDocumento)
    salida = {
      hojas,
      resumen: { papel: papel?.nombre ?? '', modoColor: colorDocumento },
      color: colorDocumento,
    }
    errorCopiar = null
    ir('copiar')
  }

  // --- Copiar

  const nombreArchivo = $derived(esCarne ? t.archivo.carne : t.archivo.documento)

  async function conAccion(tipo: AccionCopiar, tarea: (s: Salida) => Promise<void>) {
    if (!salida || accion) return
    accion = tipo
    errorCopiar = null
    try {
      await tarea(salida)
    } catch (e) {
      console.error(e)
      errorCopiar = tipo
    } finally {
      accion = null
    }
  }

  async function pdfDe(s: Salida): Promise<Blob> {
    if (!s.pdf) {
      s.pdf = await sesion.generarPdf(s.hojas, s.color)
      s.resumen = { ...s.resumen, bytes: s.pdf.size }
    }
    return s.pdf
  }

  const descargarPdf = () =>
    conAccion('pdf', async (s) => {
      descargar(await pdfDe(s), `${nombreArchivo}.pdf`)
      sesion.sinGuardar = false
    })

  const compartir = () =>
    conAccion('compartir', async (s) => {
      const pdf = await pdfDe(s)
      if (!compartirDisponible) {
        descargar(pdf, `${nombreArchivo}.pdf`)
        sesion.sinGuardar = false
        return
      }
      const archivo = new File([pdf], `${nombreArchivo}.pdf`, { type: 'application/pdf' })
      if (await compartirArchivo(archivo, t.tituloCompartir)) sesion.sinGuardar = false
    })

  const descargarJpg = () =>
    conAccion('jpg', async (s) => {
      const imagenes = await sesion.generarJpeg(s.hojas, s.color)
      imagenes.forEach((img, i) =>
        descargar(
          img,
          imagenes.length > 1 ? `${nombreArchivo}-${i + 1}.jpg` : `${nombreArchivo}.jpg`,
        ),
      )
      sesion.sinGuardar = false
    })

  const imprimir = () =>
    conAccion('imprimir', async (s) => {
      const paginas = await sesion.paginasPdf(s.hojas, s.color)
      const urls: string[] = []
      hojasImpresion = paginas.map((p) => ({
        papel: p.papel,
        lineasCorte: p.lineasCorte,
        imagenes: p.imagenes.map((img) => {
          const url = URL.createObjectURL(
            new Blob([img.datos as Uint8Array<ArrayBuffer>], { type: img.tipo }),
          )
          urls.push(url)
          return { rect: img.rect, url }
        }),
      }))
      const limpiar = () => {
        window.removeEventListener('afterprint', limpiar)
        hojasImpresion = []
        urls.forEach((u) => URL.revokeObjectURL(u))
      }
      await tick()
      await Promise.all(
        Array.from(document.querySelectorAll<HTMLImageElement>('.impresion img'), (img) =>
          img.decode().catch(() => undefined),
        ),
      )
      window.addEventListener('afterprint', limpiar)
      window.print()
      sesion.sinGuardar = false
    })

  // --- Borrar todo (ADR 0007)

  let confirmandoBorrar = $state(false)
  $effect(() => {
    if (!confirmandoBorrar) return
    const temporizador = setTimeout(() => (confirmandoBorrar = false), 4000)
    return () => clearTimeout(temporizador)
  })

  async function borrarTodo() {
    confirmandoBorrar = false
    salida = null
    urlsCaras = {}
    paginasDocumento = []
    caraCaptura = 'frente'
    caraAjuste = 'frente'
    indicePagina = 0
    error = null
    errorCopiar = null
    cola = Promise.resolve()
    await sesion.borrarTodo()
    ir('capturar')
  }

  function alBorrarPlaca() {
    if (!confirmandoBorrar) confirmandoBorrar = true
    else void borrarTodo()
  }
</script>

<main class="carcasa">
  <header class="placa">
    <div class="marca">
      <h1>{t.nombre}</h1>
      <span class="modelo">{t.modelo}</span>
    </div>
    <p class="estado" role="status">
      <Led encendido color={error ? 'rojo' : ocupado || preparando || accion ? 'ambar' : 'verde'} />
      <span>{error ? t.errores[error] : estado}</span>
    </p>
    <!-- Copiar tiene su propio BORRAR TODO grande. -->
    {#if sesion.fotos.length && modo !== 'copiar'}
      <div class="borrar">
        <Boton
          variante="borrar"
          tamano="chico"
          aria-label={confirmandoBorrar ? t.confirmarBorrarAccesible : t.borrarAccesible}
          onclick={alBorrarPlaca}
        >
          {confirmandoBorrar ? t.confirmarBorrar : t.borrar}
        </Boton>
      </div>
    {/if}
  </header>

  <nav class="modos">
    <Bandeja
      etiqueta={t.modos}
      ocultarEtiqueta
      variante="teclas"
      vertical
      opciones={opcionesModo}
      valor={modo}
      onchange={ir}
    />
  </nav>

  {#if error}
    <p class="error" role="alert">{t.errores[error]}</p>
  {/if}

  {#if !esCarne && sesion.paginas.length > 0 && (modo === 'ajustar' || modo === 'mejorar')}
    <div class="paginador">
      <Boton
        simbolo
        aria-label={t.paginaAnterior}
        disabled={indicePagina === 0 || ocupado}
        onclick={() => (indicePagina -= 1)}
      >
        ‹
      </Boton>
      <span aria-live="polite">{t.pagina(indicePagina + 1, sesion.paginas.length)}</span>
      <Boton
        simbolo
        aria-label={t.paginaSiguiente}
        disabled={indicePagina >= sesion.paginas.length - 1 || ocupado}
        onclick={() => (indicePagina += 1)}
      >
        ›
      </Boton>
      <Boton
        tamano="chico"
        aria-label={t.quitarPaginaAccesible(indicePagina + 1)}
        disabled={ocupado}
        onclick={quitarPagina}
      >
        {t.quitarPagina}
      </Boton>
      <Boton tamano="chico" aria-label={t.otraPaginaAccesible} onclick={() => ir('capturar')}>
        {t.otraPagina}
      </Boton>
    </div>
  {/if}

  <section class="modo" aria-label={t.nombresModoAccesibles[modo]}>
    {#if modo === 'capturar'}
      <Capturar
        bind:modo={() => sesion.tipo, (v) => sesion.cambiarTipo(v)}
        bind:cara={caraCaptura}
        bind:documentoId={ajustesMaquetar.documentoId}
        {documentos}
        {carasCapturadas}
        paginas={sesion.paginas.length}
        {camara}
        detectarEnVivo={sesion.detectarEnVivo}
        {ocupado}
        oncaptura={alCapturar}
      />
    {:else if modo === 'ajustar' && fotoAjuste}
      {#key fotoAjuste.clave}
        <Ajustar
          imagen={{
            url: fotoAjuste.vista,
            ancho: fotoAjuste.original.ancho,
            alto: fotoAjuste.original.alto,
          }}
          bind:esquinas={fotoAjuste.esquinas}
          bind:rotacion={fotoAjuste.rotacion}
          bind:automatica={fotoAjuste.automatica}
          cara={esCarne ? caraAjuste : undefined}
          carasListas={esCarne ? carasCapturadas : undefined}
          pagina={esCarne ? undefined : indicePagina + 1}
          {ocupado}
          ondetectar={() => sesion.detectar(fotoAjuste)}
          onrepetir={alRepetir}
          oncambio={alCambiarAjuste}
          onsiguiente={alSiguienteAjuste}
          oncara={(c) => {
            if (sesion.caras[c]) caraAjuste = c
            else {
              caraCaptura = c
              ir('capturar')
            }
          }}
        />
      {/key}
    {:else if modo === 'mejorar'}
      {#if esCarne}
        <Mejorar
          imagenes={imagenesMejorar}
          generarVista={sesion.vistaPrevia}
          bind:ajustes={sesion.ajustesCaras}
          onchange={alCambiarMejora}
          onsiguiente={() => ir('maquetar')}
        />
      {:else}
        <Mejorar
          imagenes={imagenesMejorar}
          generarVista={sesion.vistaPrevia}
          ajustes={{ frente: sesion.ajustesDocumento, reverso: sesion.ajustesDocumento }}
          onchange={(a) => {
            sesion.ajustesDocumento = a.frente
            alCambiarMejora()
          }}
          onsiguiente={() => ir('maquetar')}
        />
      {/if}
    {:else if modo === 'maquetar'}
      {#if esCarne}
        <Maquetar
          {papeles}
          {documentos}
          bind:ajustes={ajustesMaquetar}
          frente={urlsCaras.frente}
          reverso={urlsCaras.reverso}
          ocupado={preparando}
          oncambio={() => (salida = null)}
          oncopiar={alCopiarCarne}
        />
      {:else}
        <MaquetarDocumento
          {papeles}
          paginas={paginasDocumento}
          bind:papelId={papelDocumento}
          bind:orientacion={orientacionDocumento}
          bind:modoColor={colorDocumento}
          ocupado={preparando}
          oncopiar={alCopiarDocumento}
        />
      {/if}
    {:else if modo === 'copiar' && salida}
      <Copiar
        hojas={salida.hojas}
        resumen={salida.resumen}
        {compartirDisponible}
        ocupado={accion}
        error={errorCopiar}
        ondescargarpdf={descargarPdf}
        onimprimir={imprimir}
        oncompartir={compartir}
        ondescargarjpg={descargarJpg}
        onnuevacopia={() => ir('maquetar')}
        onborrartodo={borrarTodo}
      />
    {/if}
  </section>

  <p class="lema">{t.lema}</p>
</main>

{#if hojasImpresion.length}
  <Impresion hojas={hojasImpresion} />
{/if}

<style>
  .carcasa {
    max-width: 440px;
    min-height: 100dvh;
    margin: 0 auto;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: linear-gradient(180deg, var(--carcasa-claro), var(--carcasa-oscuro));
    box-shadow:
      inset 0 2px 0 var(--carcasa-brillo),
      inset 0 -3px 0 var(--carcasa-sombra);
  }

  @media (min-width: 480px) {
    .carcasa {
      min-height: auto;
      margin: 24px auto;
      border-radius: var(--radio-carcasa);
    }
  }

  .placa {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 10px;
    padding: 8px 12px;
    background: var(--placa);
    border-radius: 8px;
  }

  .marca {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  h1 {
    margin: 0;
    font-size: 20px;
    letter-spacing: 4px;
    color: var(--placa-texto);
  }

  .modelo,
  .estado {
    margin: 0;
    font-size: 11px;
    color: var(--placa-etiqueta);
  }

  .estado {
    order: 3;
    flex-basis: 100%;
    display: flex;
    align-items: center;
    gap: 6px;
    letter-spacing: 0.06em;
  }

  .borrar {
    margin-left: auto;
  }

  .error {
    margin: 0;
    padding: 0.5rem 0.625rem;
    border: 2px solid var(--tinta);
    border-radius: var(--radio-placa);
    background: var(--aviso, #f4d48a);
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--tinta);
  }

  .modos :global(.opcion) {
    min-width: 0;
  }

  .paginador {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: var(--texto-etiqueta);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .lema {
    margin: 4px 0 0;
    text-align: center;
    font-size: var(--texto-etiqueta);
    color: var(--tinta-suave);
  }

  /*
   * Escritorio (prototipo "Papeleo PC"): el mismo aparato, más ancho. Las teclas
   * de modo van en una fila; la LCD crece a la izquierda y los controles del
   * modo quedan en una columna a la derecha. En el móvil nada cambia.
   */
  @media (min-width: 960px) {
    .carcasa {
      max-width: 1280px;
      margin: 24px auto;
      padding: 24px;
      gap: 16px;
    }

    .placa {
      padding: 12px 18px;
      gap: 6px 18px;
    }

    h1 {
      font-size: 28px;
      letter-spacing: 6px;
    }

    .modelo,
    .estado {
      font-size: 12px;
    }

    .estado {
      order: 0;
      flex-basis: auto;
      margin-left: auto;
    }

    .borrar {
      margin-left: 0;
    }

    .modos :global(.opcion) {
      min-height: 48px;
    }

    /*
     * Cada pantalla de modo empieza con su PantallaLCD y sigue con sus controles.
     * La LCD ocupa todas las filas de la columna izquierda; la fila 1fr del final
     * absorbe la altura que sobre, así los controles no se separan.
     */
    .modo {
      /* Alto de la vista de cada modo: llena la pantalla sin pasar de 680 px. */
      --alto-vista: clamp(18rem, calc(100vh - 24rem), 680px);
    }

    .modo > :global(*) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 25rem;
      grid-template-rows: repeat(15, auto) 1fr;
      column-gap: 20px;
      row-gap: 0;
      align-items: start;
    }

    .modo > :global(*) > :global(*) {
      grid-column: 2;
    }

    .modo > :global(*) > :global(:nth-child(n + 3)) {
      margin-top: 0.625rem;
    }

    .modo > :global(*) > :global(.marco:first-child) {
      grid-column: 1;
      grid-row: 1 / -1;
      align-self: stretch;
    }
  }

  @supports (height: 1dvh) {
    @media (min-width: 960px) {
      .modo {
        --alto-vista: clamp(18rem, calc(100dvh - 24rem), 680px);
      }
    }
  }
</style>
