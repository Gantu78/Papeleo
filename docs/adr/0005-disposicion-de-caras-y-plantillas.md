# 0005. Disposición de las caras y plantillas como datos

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

La fotocopia clásica de la cédula pone el frente arriba y el reverso abajo, en
la misma hoja. A veces se necesitan varias copias por hoja para ahorrar papel, y
líneas para recortar. Los tamaños de papel varían: en Colombia se usan Carta y
Oficio además de A4. Queremos añadir papeles y disposiciones sin tocar código.

## Decisión

- Disposición por defecto: caras arriba y abajo, centradas en la hoja.
- Líneas de corte opcionales.
- Opción de repetir el juego (frente + reverso) varias veces por hoja, si cabe.
- Las plantillas de disposición y el catálogo de papeles se definen como datos
  JSON en `src/core/data/` (`papeles.json`, `documentos.json`).
- Unos 10 tamaños de papel en la v0.1: A4, Carta, Oficio, Legal, A5, Media carta,
  entre otros.
- El cálculo de la disposición es una función pura en `src/core/` que recibe
  papel, documento, escala, márgenes y repeticiones, y devuelve rectángulos en mm.
  Avisa si no cabe.

## Consecuencias

- Añadir un papel o una plantilla es editar un JSON y sus pruebas.
- La función de disposición se prueba sin navegador.
- La misma geometría alimenta la vista previa y el PDF, así coinciden.
- El esquema de los JSON se valida en pruebas para evitar datos rotos.

## Alternativas consideradas

- **Disposiciones fijas en el código:** más rápido al inicio, pero cada nuevo
  formato exige programar.
- **Editor libre (arrastrar las caras):** flexible, pero complejo en móvil y poco
  necesario para el caso principal.
