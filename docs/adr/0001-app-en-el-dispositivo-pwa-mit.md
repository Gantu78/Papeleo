# 0001. App 100 % en el dispositivo, PWA, MIT y gratuita

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Papeleo sirve para escanear documentos sensibles: cédulas, licencias, pasaportes.
Muchas personas hacen este trámite en computadores compartidos de papelerías o en
celulares prestados. Las apps tipo CamScanner suben las imágenes a servidores,
muestran publicidad o piden cuenta. Queremos una herramienta en la que se pueda
confiar sin leer letra pequeña.

El proyecto lo mantiene una sola persona, sin presupuesto. No hay dinero para
servidores, dominios de pago ni moderación de datos de usuarios.

## Decisión

- Papeleo es una aplicación web progresiva (PWA) que funciona solo en el cliente.
- Todo el procesamiento (detección de bordes, filtros, PDF) ocurre en el
  dispositivo. Ninguna imagen ni dato sale del navegador.
- Después de cargar, la app no hace peticiones de red: sin telemetría, sin
  reporte de errores, sin CDN externos, sin fuentes remotas.
- Se quitan los metadatos: EXIF (incluido GPS) de las imágenes y autor o datos del
  dispositivo del PDF.
- El código es abierto con licencia MIT. La app es gratuita y sin publicidad.
- Se publica en un subdominio gratuito (ver [ADR 0011](0011-despliegue.md)).
- Una pantalla corta de privacidad, enlazada desde el panel, explica todo esto.

## Consecuencias

- La privacidad se puede verificar: las pruebas e2e comprueban que no hay
  peticiones de red después de la carga.
- No hay costos de servidor ni datos personales que proteger.
- Funciona sin conexión una vez instalada (service worker).
- Todo el cómputo depende del equipo del usuario; en celulares de gama baja el
  rendimiento es una restricción fuerte (ver [ADR 0008](0008-soporte-amplio-gama-baja.md)).
- No tenemos métricas de uso ni reportes de fallos. Dependemos de issues y de
  pruebas en equipos reales.
- No se pueden usar servicios en la nube (OCR remoto, IA en servidor).

## Alternativas consideradas

- **Backend propio para procesar imágenes:** mejor calidad posible, pero rompe la
  promesa de privacidad y cuesta dinero.
- **App nativa (Android/iOS):** acceso total a la cámara, pero exige tiendas,
  cuentas de desarrollador y dos bases de código.
- **Analítica "anónima":** útil para priorizar, pero cualquier petición de red
  debilita el mensaje de privacidad. Se descarta.
