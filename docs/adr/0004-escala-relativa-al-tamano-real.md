# 0004. La escala es relativa al tamaño real del documento

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Las entidades piden a veces la copia "ampliada al 150 %" o "a tamaño real".
Si la escala se refiere a la hoja o a la foto, el resultado depende de la cámara
y no del documento. El usuario piensa en el documento físico. Además, la
exactitud de impresión es el mayor riesgo del producto: una copia a 100 % debe
medir lo mismo que la real, con ±1 mm de tolerancia.

## Decisión

- 100 % significa el tamaño físico del documento. A 150 % cada lado mide 1,5
  veces y el área 2,25 veces.
- Se ofrece también "ajustar a la hoja".
- El tamaño del documento es un parámetro, con presets de Colombia y Latam y una
  medida personalizada (ancho × alto en mm). Los presets viven en
  `src/core/data/documentos.json`:
  - ID-1 (tarjeta): 85,6 × 54 mm. Cédula digital, tarjeta de identidad, licencia,
    tarjeta de propiedad, carné de EPS y la mayoría de cédulas y DNI de Latam.
  - ID-2 (documentos antiguos): 105 × 74 mm.
  - ID-3 (página de datos del pasaporte): 125 × 88 mm.
  - Personalizado.
- **Cédula colombiana: medida por confirmar con regla.** Por defecto se usa ID-1
  (85,6 × 54 mm), configurable. Hay datos contradictorios (85 × 54 medido a ojo;
  88 × 55 según Wikipedia). La cédula amarilla con hologramas está por medir.
  - _Actualización 2026-12-05:_ el mantenedor confirmó 85,6 × 54 mm para la cédula
    digital. La amarilla sigue por medir.
- Las conversiones mm ↔ puntos ↔ píxeles están en `src/core/` y tienen pruebas
  unitarias. El PDF se genera en puntos (1 pt = 25,4 / 72 mm).
- Si el documento escalado no cabe en la hoja, la app avisa ("no cabe").
- Se genera temprano una hoja de prueba con regla y un rectángulo ID-1 a 100 %
  para validar impresoras reales.

## Consecuencias

- El resultado no depende de la resolución de la foto.
- Hay que explicar al usuario que debe imprimir a "tamaño real / 100 %", no
  "ajustar a página".
- Los presets sin medida verificada se marcan como tal hasta medir documentos
  reales.

## Alternativas consideradas

- **Escala relativa a la hoja:** fácil de implementar, pero no responde a lo que
  piden las entidades.
- **Escala por DPI de la foto:** depende de la cámara; impredecible.
