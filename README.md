# Papeleo

Escáner de documentos que funciona 100 % en tu navegador. Toma foto a tu cédula
por ambos lados y obtén un PDF listo para imprimir, al tamaño real o a la escala
que necesites. Nada sale de tu dispositivo.

**Estado:** en desarrollo (v0.1).
**URL prevista:** <https://papeleo.pages.dev> (aún no desplegado).

## Qué hace (v0.1)

- **Las dos caras de un documento en una hoja**: frente y reverso de la cédula,
  licencia o carné, a una escala ajustable respecto al tamaño real (100 % = tamaño
  físico; 150 % = cada lado 1,5 veces).
- **Unos 10 tamaños de papel**: A4, Carta, Oficio, Legal, A5, Media carta, entre
  otros.
- **Detección automática de bordes**, con ajuste manual de las esquinas si falla.
- **Filtros**: Original, Documento, Gris y B/N, con brillo y contraste.
- **PDF** para descargar, imprimir o compartir (WhatsApp, correo).
- **Todo en el dispositivo**: funciona sin conexión una vez instalada.

> **Para imprimir:** elige "tamaño real" o "100 %" en el diálogo de impresión,
> no "ajustar a página". Si no, la copia no tendrá la medida correcta.

La medida de la cédula colombiana está por confirmar con regla. Por ahora se usa
el formato ID-1 (85,6 × 54 mm), configurable.

## Privacidad

- Tus fotos y documentos nunca salen de tu dispositivo.
- La app no hace peticiones de red después de cargar. Sin telemetría, sin
  publicidad, sin cuentas.
- Todo se borra al cerrar la pestaña. Hay un botón "borrar todo" siempre visible.
- Se eliminan los metadatos de las fotos (incluido el GPS) y del PDF.

Puedes verificarlo: el código es abierto y las pruebas comprueban que no hay
tráfico de red.

## Navegadores compatibles

- Safari en iOS 16 o superior.
- Chrome en Android 9 o superior.
- Últimas 2 versiones de Chrome, Edge, Firefox y Safari en escritorio.

Está pensada para funcionar bien en celulares de gama baja.

## Inicio rápido

Requiere Node 22.

```sh
npm install
npm run dev        # servidor de desarrollo
npm test           # pruebas unitarias
npm run test:e2e   # pruebas e2e (Chromium + WebKit)
npm run verify     # lint + formato + check + pruebas + build
npm run build      # build de producción
npm run preview    # sirve el build
```

## Estructura del proyecto

```text
src/
  core/          dominio puro: unidades, papeles, documentos, disposición (sin DOM)
    data/        papeles.json, documentos.json
  adapters/      scanic, pdf-lib, cámara, compartir
  worker/        procesamiento de imagen vía Comlink
  app/           estado del trabajo y casos de uso (runes)
  ui/
    components/  Boton, PantallaLCD, Display, Interruptor, Led, Bandeja
    modos/       Capturar, Ajustar, Mejorar, Maquetar, Copiar
    styles/      tokens de la estética
  i18n/          textos
tests/
  unit/  e2e/  fixtures/
docs/adr/        decisiones de arquitectura
public/
```

Hecho con TypeScript, Svelte 5, Vite, scanic y @cantoo/pdf-lib. La interfaz imita
el panel de una fotocopiadora antigua, hecha solo con CSS.

## Documentación

- [Decisiones de arquitectura (ADR)](docs/adr/README.md)
- [AGENTS.md](AGENTS.md): contexto y reglas para agentes de IA y colaboradores.
- [CONTRIBUTING.md](CONTRIBUTING.md): cómo contribuir.

## Licencia

[MIT](LICENSE).
