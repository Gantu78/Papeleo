# 0002. Stack técnico: TypeScript, Svelte 5, Vite, Web Worker, scanic y pdf-lib

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

La app corre en celulares de gama baja ([ADR 0008](0008-soporte-amplio-gama-baja.md))
con una meta de JavaScript inicial menor a 200 KB comprimido. El procesamiento de
imagen es pesado y no debe congelar la interfaz. Necesitamos detectar los bordes
del documento y generar PDF con medidas exactas (±1 mm), todo en el navegador y
con dependencias de licencia compatible con MIT.

## Decisión

- **TypeScript** estricto en todo el código.
- **Svelte 5** con runes (`$state`, `$derived`, `$effect`) para la interfaz y el
  estado. Sin librerías extra de estado.
- **Vite** como herramienta de desarrollo y empaquetado.
- **vite-plugin-pwa** para el manifiesto y el service worker (precache completo,
  funciona sin conexión).
- **Web Worker** dedicado para el procesamiento de imagen, con **Comlink** para la
  comunicación. Cola de tareas cancelables. Las imágenes viajan como `ImageBitmap`
  transferible, sin copiar.
- **scanic** (MIT) para la detección automática de bordes. Si falla, el usuario
  ajusta las cuatro esquinas a mano (editor de esquinas de respaldo).
- **@cantoo/pdf-lib** (MIT, fork mantenido de pdf-lib) para generar el PDF.
- Resolución de trabajo de unos 300 DPI del tamaño destino; los bitmaps se liberan
  al terminar.
- Las librerías de terceros se usan solo a través de `src/adapters/`
  (ver [ADR 0012](0012-estructura-del-repositorio-y-capas.md)).

## Consecuencias

- Svelte compila a poco JavaScript, lo que ayuda con el presupuesto de 200 KB.
- scanic y pdf-lib se cargan de forma diferida (import dinámico) cuando se usan.
- El worker mantiene fluida la interfaz en equipos lentos, a cambio de algo de
  complejidad (mensajes, transferencia, cancelación).
- La detección automática no siempre acierta; el editor manual es obligatorio,
  no opcional.
- Svelte 5 es relativamente nuevo: algunos ejemplos en internet usan la sintaxis
  vieja. Los agentes deben usar runes.

## Alternativas consideradas

- **React o Vue:** más ecosistema, pero más peso inicial.
- **OpenCV.js:** muy completo, pero pesa varios megabytes; inviable para gama baja.
- **jsPDF:** popular, pero menos control sobre medidas exactas en puntos.
- **pdf-lib original:** sin mantenimiento activo; se prefiere el fork de Cantoo.
- **Procesar en el hilo principal:** más simple, pero congela la interfaz.
