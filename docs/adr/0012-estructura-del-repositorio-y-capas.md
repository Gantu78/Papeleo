# 0012. Estructura del repositorio y capas

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Queremos probar la lógica crítica (medidas, escalas, disposición) sin navegador,
poder cambiar librerías de terceros sin reescribir la app y permitir que varios
agentes trabajen en paralelo sin pisarse. Eso exige límites claros entre partes
del código.

## Decisión

Cuatro capas, más el worker:

| Capa        | Carpeta         | Contenido                                                                       |
| ----------- | --------------- | ------------------------------------------------------------------------------- |
| Interfaz    | `src/ui/`       | Componentes Svelte, modos, estilos                                              |
| Aplicación  | `src/app/`      | Estado del trabajo y casos de uso con runes                                     |
| Núcleo      | `src/core/`     | Dominio puro en TypeScript: unidades, papeles, documentos, disposición. Sin DOM |
| Adaptadores | `src/adapters/` | Envuelven librerías y APIs: scanic, pdf-lib, cámara, compartir                  |
| Worker      | `src/worker/`   | Procesamiento de imagen vía Comlink                                             |

Regla de dependencias:

- `core` no importa nada de otras capas, ni del DOM, ni de librerías de terceros.
- `adapters` y `worker` pueden importar de `core`.
- `app` importa de `core`, `adapters` y del worker (a través de su adaptador).
- `ui` importa de `app` y `core` (tipos), nunca de `adapters` directamente.
- Las librerías de terceros solo se importan dentro de `adapters` (o del worker).
- Los contratos compartidos (tipos) están en `src/core/types.ts`.
- Los datos (`papeles.json`, `documentos.json`) están en `src/core/data/`.
- Los textos de la interfaz están en `src/i18n/` (español en `es.ts`).

Pruebas: `tests/unit/`, `tests/e2e/` y `tests/fixtures/`.

## Consecuencias

- El núcleo se prueba rápido con Vitest, sin navegador.
- Cambiar scanic o pdf-lib solo toca su adaptador.
- Las carpetas definen la propiedad del código cuando hay varios agentes.
- Hay que vigilar la regla con lint (restricción de imports) y revisión.
- Algo más de código "pegamento" que una app plana.

## Alternativas consideradas

- **Estructura plana por tipo de archivo:** simple, pero mezcla dominio y DOM.
- **Arquitectura hexagonal completa con puertos explícitos:** demasiada
  ceremonia para el tamaño del proyecto.
