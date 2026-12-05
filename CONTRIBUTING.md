# Cómo contribuir

¡Gracias por tu interés en Papeleo! Esta guía es corta a propósito. Para más
detalle, lee [AGENTS.md](AGENTS.md) y los [ADR](docs/adr/README.md).

## Preparar el entorno

Requiere Node 22 y npm.

```sh
npm install
npm run dev
```

## Comandos

| Comando                                   | Qué hace                                    |
| ----------------------------------------- | ------------------------------------------- |
| `npm run dev`                             | Servidor de desarrollo                      |
| `npm run build` / `npm run preview`       | Build de producción y vista previa          |
| `npm run check`                           | `svelte-check` + `tsc`                      |
| `npm run lint`                            | ESLint                                      |
| `npm run format` / `npm run format:check` | Prettier                                    |
| `npm test`                                | Pruebas unitarias (Vitest)                  |
| `npm run test:e2e`                        | Pruebas e2e (Playwright, Chromium + WebKit) |
| `npm run verify`                          | Todo lo anterior menos e2e                  |

## Commits y ramas

- Usa [Conventional Commits](https://www.conventionalcommits.org/es/):
  `feat(core): …`, `fix(ui): …`, `docs: …`, `test: …`.
- Crea una rama corta desde `main` (`feat/…`, `fix/…`) y abre un PR. No se hace
  push directo a `main`.
- PR pequeños, enfocados en una sola cosa.

## Lista de verificación del PR

- [ ] `npm run verify` pasa.
- [ ] Los cambios en `src/core/` tienen pruebas unitarias.
- [ ] Sin peticiones de red, telemetría ni recursos externos.
- [ ] Textos nuevos en `src/i18n/es.ts`.
- [ ] Accesible (teclado, foco visible, contraste AA).
- [ ] Se respeta el presupuesto de 200 KB gzip de JavaScript inicial.
- [ ] Si hay una decisión de arquitectura nueva, incluye un ADR.

## Decisiones de arquitectura (ADR)

Si tu cambio introduce o cambia una decisión importante (una dependencia nueva,
una capa, un formato de datos), escribe un ADR. Copia
[`docs/adr/0000-plantilla.md`](docs/adr/0000-plantilla.md), sigue los pasos de
[`docs/adr/README.md`](docs/adr/README.md) y ábrelo con estado **Propuesta**.

## Reglas de privacidad

Son innegociables:

- Nada sale del dispositivo. Cero peticiones de red después de cargar.
- Sin telemetría, analítica ni reporte de errores remoto.
- Sin CDN ni fuentes externas.
- No guardar imágenes entre visitas; todo se borra al cerrar.
- Quitar metadatos (EXIF, GPS, autor del PDF).

## Reportar errores o proponer ideas

Abre un issue con la plantilla de **error** o de **idea**. No adjuntes fotos de
documentos reales: usa imágenes de ejemplo o tapa los datos personales.
