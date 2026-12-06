# AGENTS.md

Contexto y reglas para agentes de IA (y personas) que trabajan en Papeleo. Léelo
completo antes de cambiar código. Las razones detrás de cada regla están en los
ADR de [`docs/adr/`](docs/adr/README.md).

## Qué es Papeleo

Papeleo es una PWA de código abierto (MIT) para escanear documentos, al estilo de
CamScanner, que funciona 100 % en el navegador. Nada sale del dispositivo.

Flujo principal de la v0.1: fotografiar el frente y el reverso de una cédula,
recortar (bordes automáticos con scanic o esquinas a mano), mejorar con filtros
y obtener un PDF A4, Carta u Oficio con ambas caras a la escala elegida
respecto al tamaño real del documento.

El público usa a menudo celulares de gama baja en Colombia y computadores
compartidos de papelerías. El proyecto lo mantiene una sola persona con agentes
de IA.

Stack: TypeScript, Svelte 5 (runes), Vite, vite-plugin-pwa, Web Worker con
Comlink, scanic, @cantoo/pdf-lib. Ver [ADR 0002](docs/adr/0002-stack-tecnico.md).

## Reglas no negociables

1. **Cero red después de cargar.** Ninguna petición (`fetch`, XHR, WebSocket,
   beacons, imágenes remotas) una vez cargada la app. Las pruebas e2e lo
   verifican.
2. **Sin telemetría** ni analítica ni reporte de errores remoto.
3. **Sin CDN ni fuentes externas.** Todo recurso se empaqueta en el build.
4. **Todo en el dispositivo.** Procesamiento de imagen y PDF en el navegador.
5. **Almacenamiento efímero.** No guardar imágenes en `localStorage`, IndexedDB
   ni caché. Todo se borra al cerrar. Quitar EXIF y metadatos del PDF.
6. **Equipos de gama baja.** iOS 16+ (Safari) y Android 9+ (Chrome). Detecta las
   APIs nuevas y ofrece respaldo.
7. **JavaScript inicial < 200 KB gzip.** Carga diferida de scanic y pdf-lib.
   Toda dependencia nueva debe justificarse en el PR.
8. **Accesibilidad WCAG 2.2 AA.** Elementos nativos, foco visible, etiquetas,
   contraste. La estética no es excusa.
9. **Español primero.** Ningún texto visible en el código: todos van en
   `src/i18n/es.ts`.
10. **Exactitud de impresión ±1 mm** a tamaño real (100 %). Cualquier cambio en
    unidades, escala o disposición necesita pruebas.
11. **Estética esqueuomórfica solo con CSS** (panel de fotocopiadora: LCD de
    segmentos, interruptores, LEDs, botón verde COPIAR). Sin imágenes pesadas.
    Tokens en `src/ui/styles/`.
12. **Licencias compatibles con MIT** para cualquier dependencia.

La cédula colombiana digital mide **85,6 × 54 mm (ID-1), confirmado** el
2026-12-05. La cédula amarilla con hologramas sigue por medir. La medida es
configurable; no la cambies sin una medición documentada.

## Mapa del repositorio

| Ruta                 | Contenido                                                         |
| -------------------- | ----------------------------------------------------------------- |
| `src/core/`          | Dominio puro: unidades, papeles, documentos, disposición; sin DOM |
| `src/core/data/`     | `papeles.json`, `documentos.json`                                 |
| `src/adapters/`      | scanic, pdf-lib, cámara, compartir, hoja a JPEG                   |
| `src/worker/`        | Procesamiento de imagen vía Comlink                               |
| `src/app/`           | Estado del trabajo y casos de uso con runes                       |
| `src/ui/components/` | Boton, PantallaLCD, Display, Interruptor, Led, Bandeja            |
| `src/ui/modos/`      | Capturar, Ajustar, Mejorar, Maquetar, Copiar                      |
| `src/ui/styles/`     | Tokens de la estética                                             |
| `src/i18n/`          | Textos                                                            |
| `tests/unit/`        | Pruebas unitarias (Vitest)                                        |
| `tests/e2e/`         | Pruebas de extremo a extremo (Playwright)                         |
| `tests/fixtures/`    | Imágenes y datos de prueba                                        |
| `docs/adr/`          | Registro de decisiones de arquitectura                            |
| `public/`            | Archivos estáticos                                                |

## Reglas de dependencias entre capas

Ver [ADR 0012](docs/adr/0012-estructura-del-repositorio-y-capas.md).

- `core` no importa nada de otras capas, ni del DOM, ni de librerías de terceros.
  Es TypeScript puro y se prueba sin navegador.
- `adapters` y `worker` pueden importar de `core`. Son el único lugar donde se
  importan librerías de terceros y APIs del navegador específicas (cámara, Web
  Share).
- `app` importa de `core`, `adapters` y del worker (a través de su adaptador).
- `ui` importa de `app` y tipos de `core`. Nunca de `adapters` directamente.
- Los contratos compartidos (tipos) viven en `src/core/types.ts`.
- Svelte 5: usa runes (`$state`, `$derived`, `$effect`, `$props`). No uses la
  sintaxis antigua (`export let`, `$:`, stores) en código nuevo.

## Comandos

Requiere Node 22 y npm.

| Comando                | Qué hace                                    |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo                      |
| `npm run build`        | Build de producción                         |
| `npm run preview`      | Sirve el build localmente                   |
| `npm run check`        | `svelte-check` + `tsc`                      |
| `npm run lint`         | ESLint                                      |
| `npm run format`       | Formatea con Prettier                       |
| `npm run format:check` | Verifica el formato                         |
| `npm test`             | Pruebas unitarias (Vitest)                  |
| `npm run test:e2e`     | Pruebas e2e (Playwright, Chromium + WebKit) |
| `npm run verify`       | lint + format:check + check + test + build  |

## Definición de terminado

Un cambio está terminado cuando:

- `npm run verify` pasa (lint, formato, check, pruebas unitarias y build).
- Si toca `src/core/`, incluye o actualiza pruebas unitarias.
- Si toca un flujo de usuario, las pruebas e2e afectadas pasan.
- No añade peticiones de red, telemetría ni recursos externos.
- Los textos nuevos están en `src/i18n/es.ts`.
- El presupuesto de 200 KB gzip se respeta.
- Si introduce una decisión de arquitectura nueva, incluye un ADR nuevo en
  `docs/adr/` (ver [cómo añadir uno](docs/adr/README.md)).

## Convenciones de Git

- **Conventional Commits** en español: `feat(core): calcula disposición con
repeticiones`, `fix(ui): foco visible en Interruptor`, `docs(adr): añade 0013`.
  Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `style`, `build`,
  `ci`, `chore`.
- Ramas cortas desde `main`: `feat/disposicion-repetir`, `fix/exif-ios`.
- Todo cambio entra por PR a `main`. **Nunca hagas push directo a `main`.**
- PR pequeños y enfocados en una cosa.
- Versiones semánticas (`v0.1.0`).

## Trabajo en paralelo con varios agentes

- **Cada agente es dueño de un directorio o funcionalidad** (por ejemplo,
  `src/ui/modos/Ajustar.svelte` o `src/adapters/pdf/`). Declara el alcance al
  empezar.
- **Los contratos viven en `src/core/types.ts`.** Si necesitas cambiarlos, hazlo
  primero en un PR pequeño y dedicado, y espera a que entre en `main` antes de
  construir encima.
- **Nunca edites archivos que pertenecen a otra tarea activa.** Si los necesitas,
  coordina o deja una nota en tu PR.
- **Haz rebase seguido** sobre `main` para detectar conflictos pronto.
- **PR pequeños**: más fáciles de revisar y de integrar sin conflictos.
- Los archivos compartidos (`package.json`, `src/i18n/es.ts`, configuración)
  se tocan con cambios mínimos y localizados.
