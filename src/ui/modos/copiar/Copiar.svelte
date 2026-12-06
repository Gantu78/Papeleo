<!--
  Modo Copiar (ADR 0007): vista final de la copia y sus salidas, todas locales.
  Sirve para la cédula en una hoja y para el documento de varias páginas.

  Componente autónomo: no genera el PDF ni comparte; avisa con eventos y la app
  hace el trabajo (adaptador PDF, Web Share con respaldo a descarga). Mientras
  trabaja, la app pasa `ocupado`; si falla, `error`.
-->
<script lang="ts">
  import { es } from '../../../i18n/es'
  import Boton from '../../components/Boton.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import type { VistaHoja as TipoVistaHoja } from '../maquetar/tipos'
  import VistaHoja from '../maquetar/VistaHoja.svelte'
  import { formatoPeso } from './hojas'
  import type { AccionCopiar, ResumenCopia } from './tipos'

  const t = es.copiar

  interface Props {
    /** Hojas a mostrar, en orden (al menos una). */
    hojas: readonly TipoVistaHoja[]
    resumen: ResumenCopia
    /** Muestra el aviso de imprimir a tamaño real. Por defecto true. */
    tamanoReal?: boolean
    /** false si el navegador no comparte archivos: se avisa que se descargará. */
    compartirDisponible?: boolean
    /** Acción en curso: deshabilita las salidas y muestra GENERANDO. */
    ocupado?: AccionCopiar | null
    /** Última acción que falló, para mostrar su mensaje. */
    error?: AccionCopiar | null
    /** Tiempo para confirmar BORRAR TODO con una segunda pulsación (ms). */
    esperaConfirmar?: number
    ondescargarpdf?: () => void
    onimprimir?: () => void
    oncompartir?: () => void
    ondescargarjpg?: () => void
    onnuevacopia?: () => void
    onborrartodo?: () => void
  }

  let {
    hojas,
    resumen,
    tamanoReal = true,
    compartirDisponible = true,
    ocupado = null,
    error = null,
    esperaConfirmar = 4000,
    ondescargarpdf,
    onimprimir,
    oncompartir,
    ondescargarjpg,
    onnuevacopia,
    onborrartodo,
  }: Props = $props()

  const id = $props.id()

  let indice = $state(0)
  const total = $derived(hojas.length)
  const actual = $derived(Math.min(indice, Math.max(0, total - 1)))
  const hoja = $derived(hojas[actual])

  const lineaResumen = $derived(
    [
      resumen.papel.toUpperCase(),
      resumen.escala !== undefined ? `${resumen.escala}\u00a0${t.porCiento}` : undefined,
      resumen.modoColor ? t.modoColor[resumen.modoColor] : undefined,
      resumen.bytes !== undefined ? formatoPeso(resumen.bytes) : undefined,
    ]
      .filter(Boolean)
      .join(t.separador),
  )

  const errores: Record<AccionCopiar, string> = t.error

  // BORRAR TODO pide una segunda pulsación: evita perder el trabajo por un toque.
  let confirmando = $state(false)
  $effect(() => {
    if (!confirmando) return
    const temporizador = setTimeout(() => (confirmando = false), esperaConfirmar)
    return () => clearTimeout(temporizador)
  })

  function borrar() {
    if (!confirmando) {
      confirmando = true
      return
    }
    confirmando = false
    onborrartodo?.()
  }
</script>

<section class="copiar" aria-label={t.region}>
  <PantallaLCD etiqueta={t.region} anunciar>
    {#snippet encabezado()}
      <span>{ocupado ? t.generando : t.listo}</span>
      <span>{t.hojas(total)}</span>
    {/snippet}
    <div class="vista">
      {#if hoja}
        <VistaHoja
          {hoja}
          etiqueta="{t.hojaDe(actual + 1, total)}: {lineaResumen}"
          modoColor={resumen.modoColor}
        />
      {/if}
    </div>
    {#snippet pie()}
      <span>{lineaResumen}</span>
    {/snippet}
  </PantallaLCD>

  {#if total > 1}
    <div class="paginador">
      <Boton
        simbolo
        aria-label={t.anterior}
        disabled={actual === 0}
        onclick={() => (indice = actual - 1)}
      >
        ‹
      </Boton>
      <span aria-live="polite">{t.hojaDe(actual + 1, total)}</span>
      <Boton
        simbolo
        aria-label={t.siguiente}
        disabled={actual >= total - 1}
        onclick={() => (indice = actual + 1)}
      >
        ›
      </Boton>
    </div>
  {/if}

  {#if tamanoReal}
    <p class="aviso">
      <span class="signo" aria-hidden="true">!</span><span>{t.avisoTamanoReal}</span>
    </p>
  {/if}

  {#if error}
    <p class="error" role="alert">{errores[error]}</p>
  {/if}

  <div class="salidas">
    <Boton ancho disabled={!!ocupado} onclick={ondescargarpdf}>{t.descargarPdf}</Boton>
    <Boton ancho disabled={!!ocupado} onclick={onimprimir}>{t.imprimir}</Boton>
    <Boton
      ancho
      disabled={!!ocupado}
      aria-describedby={compartirDisponible ? undefined : `${id}-sin-compartir`}
      onclick={oncompartir}
    >
      {t.compartir}
    </Boton>
    <Boton ancho disabled={!!ocupado} onclick={ondescargarjpg}>{t.guardarJpg}</Boton>
  </div>
  {#if !compartirDisponible}
    <p class="nota" id="{id}-sin-compartir">{t.sinCompartir}</p>
  {/if}

  <p class="nota centro">{t.privacidad}</p>

  <div class="finales">
    <div class="nueva">
      <Boton variante="copiar" tamano="grande" ancho onclick={onnuevacopia}>{t.nuevaCopia}</Boton>
    </div>
    <div class="borrar">
      <Boton
        variante="borrar"
        ancho
        class="alto-completo"
        aria-describedby={confirmando ? `${id}-confirmar` : undefined}
        onclick={borrar}
      >
        {confirmando ? t.confirmarBorrar : t.borrarTodo}
      </Boton>
      <span class="solo-lector" id="{id}-confirmar" aria-live="assertive">
        {confirmando ? t.confirmarBorrarAccesible : ''}
      </span>
    </div>
  </div>
</section>

<style>
  .copiar {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .vista {
    height: var(--alto-vista, 15.5rem);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .paginador {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    font-size: 0.8125rem;
    font-weight: 700;
  }

  .aviso {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    padding: 0.5rem 0.625rem;
    border: 2px solid var(--tinta);
    border-radius: var(--radio-placa);
    background: #f4d48a;
    font-size: 0.75rem;
    line-height: 1.35;
  }

  .signo {
    font-size: 1.125rem;
    font-weight: 700;
  }

  .error {
    margin: 0;
    padding: 0.5rem 0.625rem;
    border-radius: var(--radio-placa);
    background: var(--placa);
    color: var(--led-rojo);
    font-size: 0.75rem;
    font-weight: 700;
  }

  .salidas {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.375rem;
  }

  .nota {
    margin: 0;
    font-size: 0.6875rem;
    color: var(--tinta-suave);
  }

  .centro {
    text-align: center;
  }

  .finales {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }

  .nueva {
    flex: 1;
    min-width: 0;
  }

  .borrar {
    width: 7.5rem;
  }

  .borrar :global(.alto-completo) {
    height: 100%;
  }

  .solo-lector {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
