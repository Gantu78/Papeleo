# 0003. Alcance de la v1: dos flujos, primero el carné

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

El trámite más común en Colombia es "sacar fotocopia de la cédula por ambos
lados en una hoja". Hoy se hace en papelerías o con apps que no respetan el
tamaño real. También se necesita escanear documentos de varias páginas a PDF.
Con un solo desarrollador, hay que priorizar y entregar algo útil pronto.

## Decisión

La v1 tiene dos flujos:

1. **Carné de dos caras en una hoja** (primero, es la v0.1): foto del frente y del
   reverso, recorte, mejora y PDF con ambas caras a la escala elegida.
2. **Documento a PDF de varias páginas** (después de la v0.1).

Entradas: foto con la cámara nativa y archivos JPG, PNG y WebP. HEIC (iPhone) se
admite mediante la conversión que haga el propio navegador.

Salidas: PDF (principal), imagen JPG, botón "Imprimir" que recuerda imprimir a
"tamaño real / 100 %", y compartir con Web Share (WhatsApp, correo) en móviles.

Objetivo de la v0.1: desde un celular de gama baja, fotografiar las dos caras de
una cédula y obtener un PDF A4, Carta u Oficio con ambas caras a la escala
elegida, sin que nada salga del dispositivo.

## Consecuencias

- El primer entregable resuelve un caso concreto y fácil de probar.
- El núcleo de dominio (papeles, documentos, disposición) se diseña desde ya
  para soportar varias páginas.
- Máximo sugerido de 30 páginas por trabajo en móvil, por memoria.
- Queda fuera de la v1: cámara en vivo con detección en tiempo real (v2), OCR y
  firma.

## Alternativas consideradas

- **Solo documento a PDF:** es lo que hacen todas las apps; no aporta diferencia.
- **Solo carné:** muy limitado para la v1 completa.
- **Cámara en vivo desde el inicio:** mejor experiencia, pero costosa en
  rendimiento y compatibilidad en equipos de gama baja.
