# 0010. Desarrollo individual con agentes de IA

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Papeleo lo desarrolla una sola persona con ayuda de agentes de IA, a veces
varios en paralelo. Los agentes no recuerdan conversaciones pasadas: necesitan
el contexto escrito en el repositorio. Sin una red de seguridad, un cambio
automático puede romper la exactitud de impresión o la privacidad sin que nadie
lo note.

## Decisión

- Las decisiones de arquitectura se registran como ADR en `docs/adr/`.
- `AGENTS.md` en la raíz resume el producto, las reglas no negociables, el mapa
  del repositorio, los comandos y la definición de terminado. `CLAUDE.md` apunta a
  `AGENTS.md`.
- Pruebas automáticas como red de seguridad:
  - Unitarias del núcleo (unidades, escalas, disposiciones) con Vitest.
  - Regresión visual de filtros con imágenes de referencia en `tests/fixtures/`.
  - Flujo completo con Playwright en Chromium y WebKit, incluida la verificación
    de cero peticiones de red.
- `npm run verify` debe pasar antes de abrir un PR.
- Git: `main` protegida, ramas cortas, PR, Conventional Commits y versiones
  semánticas.
- Trabajo en paralelo: cada agente es dueño de un directorio o funcionalidad; los
  contratos compartidos (`src/core/types.ts`) cambian primero en un PR pequeño.
- Formalidad ligera: plantillas de PR e issues y una guía de contribución corta.

## Consecuencias

- Cualquier agente (o persona) puede empezar a trabajar leyendo `AGENTS.md` y los
  ADR.
- La documentación debe mantenerse al día; un ADR desactualizado engaña.
- Más tiempo en pruebas al inicio, menos regresiones después.

## Alternativas consideradas

- **Contexto solo en el chat:** se pierde entre sesiones.
- **Sin pruebas e2e:** más rápido, pero la promesa de cero red no se verifica.
