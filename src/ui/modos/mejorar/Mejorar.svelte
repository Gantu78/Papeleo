<!--
  Pantalla Mejorar: elige filtro, brillo y contraste para el frente y el
  reverso, con vista previa en vivo hecha por el motor de imagen.

  Es autónoma: recibe los ids de las caras ya recortadas y una función que
  genera vistas previas (encaja con `motor.vistaPrevia`), y avisa los cambios
  por eventos. No conoce el estado global de la app.

  Uso desde la integración:

    <Mejorar
      imagenes={{ frente: idFrente, reverso: idReverso }}
      generarVista={motor.vistaPrevia}
      bind:ajustes
      onsiguiente={(a) => irAMaquetar(a)}
    />
-->
<script lang="ts">
  import type { Filtro } from '../../../core/types'
  import Bandeja from '../../components/Bandeja.svelte'
  import Boton from '../../components/Boton.svelte'
  import Interruptor from '../../components/Interruptor.svelte'
  import Led from '../../components/Led.svelte'
  import PantallaLCD from '../../components/PantallaLCD.svelte'
  import type { OpcionBandeja } from '../../components/tipos'
  import Deslizador from './Deslizador.svelte'
  import TeclasFiltro from './TeclasFiltro.svelte'
  import VistaCara from './VistaCara.svelte'
  import {
    AJUSTES_INICIALES,
    LADO_VISTA,
    ajustesIniciales,
    cambiarAjustes,
    crearColaVistas,
    vincularDesde,
  } from './logica'
  import { es } from '../../../i18n/es'
  import type {
    AjustesMejora,
    AjustesPorCara,
    Cara,
    GeneradorVista,
    ImagenVista,
    ImagenesPorCara,
  } from './tipos'
  import { CARAS } from './tipos'

  const t = es.mejorar

  interface Props {
    /** Ids en el motor de las caras recortadas. Una cara sin id no aparece. */
    imagenes: ImagenesPorCara
    /** Genera la vista previa de una cara; normalmente `motor.vistaPrevia`. */
    generarVista: GeneradorVista
    /** Ajustes de cada cara. Admite `bind:ajustes`. */
    ajustes?: AjustesPorCara
    /** Mismo ajuste en las dos caras. Admite `bind:vinculadas`. Por defecto true. */
    vinculadas?: boolean
    /** Cara que editan los controles cuando no están vinculadas. Admite `bind:caraActiva`. */
    caraActiva?: Cara
    /** Lado máximo en píxeles de cada vista previa. */
    maxLado?: number
    /** Cada vez que cambian los ajustes (filtro, brillo, contraste o vínculo). */
    onchange?: (ajustes: AjustesPorCara) => void
    /** El usuario pulsa SIGUIENTE. */
    onsiguiente?: (ajustes: AjustesPorCara) => void
  }

  let {
    imagenes,
    generarVista,
    ajustes = $bindable(ajustesIniciales()),
    vinculadas = $bindable(true),
    caraActiva = $bindable('frente'),
    maxLado = LADO_VISTA,
    onchange,
    onsiguiente,
  }: Props = $props()

  const disponibles = $derived(CARAS.filter((c) => imagenes[c]))
  const dosCaras = $derived(disponibles.length === 2)
  /** La cara que editan los controles (siempre una que existe). */
  const activa = $derived<Cara>(
    disponibles.includes(caraActiva) ? caraActiva : (disponibles[0] ?? 'frente'),
  )
  const actuales = $derived(ajustes[activa])
  const editaAmbas = $derived(vinculadas || !dosCaras)

  let vistas = $state.raw<Partial<Record<Cara, ImagenVista>>>({})
  let errores = $state<Partial<Record<Cara, boolean>>>({})
  let ocupado = $state(false)

  const cola = crearColaVistas({
    generar: (id, a) => generarVista(id, a, maxLado),
    alListo(cara, imagen) {
      vistas = { ...vistas, [cara]: imagen }
      errores[cara] = false
    },
    alOcupado(valor) {
      ocupado = valor
    },
    alError(cara, error) {
      errores[cara] = true
      console.error(error)
    },
  })

  // Pide la vista de cada cara cuando cambian su imagen o sus ajustes. La cara
  // activa va primero para que responda antes a los controles.
  $effect(() => {
    const orden = [activa, ...disponibles.filter((c) => c !== activa)]
    for (const cara of orden) {
      const id = imagenes[cara]
      if (id) cola.pedir(cara, id, ajustes[cara])
    }
  })

  // Si una cara desaparece, se borra su vista.
  $effect(() => {
    for (const cara of CARAS) {
      if (!imagenes[cara] && vistas[cara]) {
        vistas = { ...vistas, [cara]: undefined }
        cola.olvidar(cara)
      }
    }
  })

  $effect(() => () => cola.cerrar())

  const hayError = $derived(disponibles.some((c) => errores[c]))
  const estado = $derived(
    ocupado ? t.estado.procesando : hayError ? t.estado.error : t.estado.listo,
  )

  const opcionesCara = $derived<OpcionBandeja<Cara>[]>(
    CARAS.map((c) => ({ valor: c, etiqueta: t.caras[c], deshabilitada: !imagenes[c] })),
  )

  function actualizar(nuevos: AjustesPorCara) {
    ajustes = nuevos
    onchange?.(nuevos)
  }

  function cambiar(cambio: Partial<AjustesMejora>) {
    actualizar(cambiarAjustes(ajustes, activa, cambio, editaAmbas))
  }

  function alternarVinculo(valor: boolean) {
    vinculadas = valor
    if (valor) actualizar(vincularDesde(ajustes, activa))
  }

  function restablecer() {
    cambiar({ ...AJUSTES_INICIALES })
  }

  function elegirFiltro(filtro: Filtro) {
    cambiar({ filtro })
  }
</script>

<section class="mejorar" aria-label={t.region}>
  <PantallaLCD etiqueta={t.vistaPrevia}>
    {#snippet encabezado()}
      <span>{t.vistaPrevia}</span>
      <span>{t.filtroActual} {t.filtros[actuales.filtro]}</span>
    {/snippet}

    <div class="caras">
      {#each CARAS as cara (cara)}
        {#if imagenes[cara]}
          <VistaCara
            rotulo={t.caras[cara]}
            descripcion={t.descripcionVista(
              t.carasAccesibles[cara],
              t.filtrosAccesibles[ajustes[cara].filtro],
            )}
            imagen={vistas[cara] ?? null}
            activa={!editaAmbas && cara === activa}
            error={errores[cara] ?? false}
          />
        {/if}
      {/each}
      {#if disponibles.length === 0}
        <p class="sin-imagen">{t.sinImagen}</p>
      {/if}
    </div>

    {#snippet pie()}
      <span class="estado" role="status">
        <Led encendido color={hayError && !ocupado ? 'rojo' : 'verde'} parpadea={ocupado} />
        {estado}
      </span>
    {/snippet}
  </PantallaLCD>

  <TeclasFiltro
    valor={actuales.filtro}
    deshabilitada={disponibles.length === 0}
    onchange={elegirFiltro}
  />

  <Deslizador
    etiqueta={t.brillo}
    valor={actuales.brillo}
    deshabilitado={disponibles.length === 0}
    oncambio={(brillo) => cambiar({ brillo })}
  />
  <Deslizador
    etiqueta={t.contraste}
    valor={actuales.contraste}
    deshabilitado={disponibles.length === 0}
    oncambio={(contraste) => cambiar({ contraste })}
  />

  {#if dosCaras}
    <div class="fila-caras">
      <Interruptor
        etiqueta={t.caras.vincular}
        descripcion={t.caras.vincularDescripcion}
        activo={vinculadas}
        onchange={alternarVinculo}
      />
      {#if !vinculadas}
        <Bandeja
          etiqueta={t.caras.titulo}
          ocultarEtiqueta
          opciones={opcionesCara}
          valor={activa}
          onchange={(c) => (caraActiva = c)}
        />
      {/if}
    </div>
  {/if}

  <div class="acciones">
    <Boton
      tamano="chico"
      aria-label={t.restablecerAccesible}
      disabled={disponibles.length === 0}
      onclick={restablecer}
    >
      {t.restablecer}
    </Boton>
    <Boton
      variante="copiar"
      tamano="grande"
      ancho
      disabled={disponibles.length === 0}
      onclick={() => onsiguiente?.(ajustes)}
    >
      {t.siguiente}
    </Boton>
  </div>
</section>

<style>
  .mejorar {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.625rem;
    min-width: 0;
  }

  .caras {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: 0.625rem;
    width: 100%;
    /* Alto fijo: la vista no salta al llegar la imagen. */
    height: var(--alto-vista, clamp(9rem, 30dvh, 16rem));
  }

  .sin-imagen {
    align-self: center;
    margin: 0;
  }

  .estado {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }

  .fila-caras {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
  }

  .acciones {
    display: flex;
    align-items: stretch;
    gap: 0.5rem;
    margin-top: auto;
  }
</style>
