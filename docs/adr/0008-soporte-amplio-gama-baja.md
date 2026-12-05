# 0008. Soporte amplio y rendimiento en celulares de gama baja

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Los usuarios objetivo usan con frecuencia celulares de gama baja, comunes en
Colombia, con poca memoria y navegadores no tan recientes. Una app que se
congela o se cierra al procesar una foto no sirve, por bonita que sea.

## Decisión

Navegadores mínimos:

- iOS 16 o superior (Safari).
- Android 9 o superior con Chrome.
- Últimas 2 versiones de Chrome, Edge, Firefox y Safari en escritorio.

Metas medibles:

- JavaScript inicial menor a 200 KB comprimido (gzip).
- Usable en menos de 3 s con 4G en gama baja.
- Menos de 2 s por página procesada.
- Exactitud de impresión de ±1 mm a 100 %.
- Accesibilidad WCAG 2.2 AA.

Técnicas:

- Procesar a unos 300 DPI del tamaño destino (un carné cabe en ~1000 px).
- Liberar `ImageBitmap` y canvas al terminar.
- Carga diferida de scanic y pdf-lib.
- No usar APIs sin soporte en Safari 16 sin alternativa (por ejemplo,
  `OffscreenCanvas` se detecta y tiene respaldo).
- Pruebas e2e en Chromium y WebKit; prueba manual en un Android de gama baja y
  un iPhone con iOS 16 antes de cada versión.

## Consecuencias

- Algunas APIs modernas quedan fuera o necesitan respaldo.
- El presupuesto de peso limita qué librerías se pueden añadir. Cada dependencia
  nueva debe justificarse.
- La calidad de imagen se limita a lo necesario para imprimir bien.

## Alternativas consideradas

- **Solo navegadores recientes:** más fácil, pero excluye a buena parte del
  público objetivo.
- **Procesar a resolución completa de la cámara:** más detalle, pero agota la
  memoria en equipos de 2 o 3 GB.
