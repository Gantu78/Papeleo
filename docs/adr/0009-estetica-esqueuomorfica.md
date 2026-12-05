# 0009. Estética esqueuomórfica de hardware de oficina antiguo

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Las apps de escaneo se parecen entre sí. Papeleo quiere una identidad propia y
cercana: el panel de una fotocopiadora de papelería, que todo el mundo reconoce.
La estética no puede costar rendimiento ni accesibilidad.

## Decisión

- Interfaz inspirada en hardware de oficina antiguo: pantalla LCD de segmentos,
  interruptores, LEDs, bandejas y un botón grande verde **COPIAR**.
- Hecha solo con CSS (degradados, sombras, bordes). Sin imágenes de fondo
  pesadas ni fuentes externas.
- Los tokens de la estética (colores, sombras, radios, tipografía) viven en
  `src/ui/styles/`.
- Los controles son componentes accesibles en `src/ui/components/`: elementos
  nativos (`button`, `input`), foco visible, etiquetas y contraste AA.
- Prototipos visuales del panel (móvil y PC) aprobados antes de programar. El
  prototipo del panel ya está aprobado y es la referencia.
- Se respeta `prefers-reduced-motion`.

## Consecuencias

- Identidad visual clara y memorable.
- Más trabajo de CSS y de pruebas de contraste que un diseño plano.
- Las pantallas LCD con efecto deben seguir siendo legibles; si el contraste no
  da, gana la legibilidad.
- Cambios visuales grandes requieren actualizar el prototipo primero.

## Alternativas consideradas

- **Diseño plano o Material:** rápido y conocido, pero genérico.
- **Imágenes o SVG detallados:** más realismo, pero más peso y peor escalado.
