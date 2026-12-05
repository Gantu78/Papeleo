<script lang="ts">
  import { es } from './i18n/es'
</script>

<main class="carcasa">
  <header class="placa">
    <div class="marca">
      <h1>{es.app.nombre}</h1>
      <span class="modelo">{es.app.modelo}</span>
    </div>
    <p class="estado"><span class="led" aria-hidden="true"></span>{es.app.listo}</p>
  </header>

  <section class="lcd" aria-live="polite">
    <p>{es.app.enConstruccion}</p>
    <p>{es.app.lema}</p>
  </section>
</main>

<style>
  .carcasa {
    max-width: 420px;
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

  @media (min-width: 440px) {
    .carcasa {
      min-height: auto;
      margin-top: 24px;
      border-radius: var(--radio-carcasa);
    }
  }

  .placa {
    display: flex;
    align-items: center;
    justify-content: space-between;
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
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .led {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--led-verde);
    box-shadow: 0 0 6px var(--led-verde);
  }

  .lcd {
    padding: 12px;
    border-radius: 5px;
    background: linear-gradient(180deg, var(--lcd-claro), var(--lcd-oscuro));
    color: var(--lcd-tinta);
    box-shadow: inset 0 0 18px rgba(30, 45, 15, 0.45);
  }

  .lcd p {
    margin: 0.25em 0;
  }
</style>
