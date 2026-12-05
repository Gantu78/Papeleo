# 0006. Navegación: un panel único tipo fotocopiadora con modos

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Un asistente paso a paso es familiar, pero obliga a ir adelante y atrás para
cambiar un detalle. La estética elegida ([ADR 0009](0009-estetica-esqueuomorfica.md))
imita el panel de una fotocopiadora, donde todo está a la mano. En móvil, el
botón Atrás del sistema debe comportarse de forma predecible.

## Decisión

- La app es un panel único de "aparato" con cinco modos: **Capturar**,
  **Ajustar**, **Mejorar**, **Maquetar** y **Copiar**.
- Cada modo es un componente en `src/ui/modos/`. Los controles compartidos están
  en `src/ui/components/` (Boton, PantallaLCD, Display, Interruptor, Led, Bandeja).
- Enrutado mínimo por hash (`#capturar`, `#ajustar`…) para que el botón Atrás del
  móvil cambie de modo en lugar de salir de la app.
- El estado del trabajo (Trabajo → Páginas) vive en `src/app/` con runes y es
  independiente del modo visible.
- La edición no es destructiva: se guardan el original y los parámetros
  (esquinas, rotación, filtro, escala) y el resultado se recalcula.

## Consecuencias

- Se puede saltar entre modos sin perder cambios.
- La interfaz encaja con la metáfora de la fotocopiadora.
- Hay que guiar a usuarios nuevos: el panel indica con LEDs qué falta (por
  ejemplo, reverso sin capturar).
- Sin router externo: menos peso, pero el enrutado por hash es responsabilidad
  nuestra.

## Alternativas consideradas

- **Asistente lineal:** más simple para principiantes, pero rígido y ajeno a la
  estética.
- **Router completo (rutas por URL):** innecesario para una sola pantalla.
