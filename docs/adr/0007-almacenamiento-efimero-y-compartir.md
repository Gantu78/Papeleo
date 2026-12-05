# 0007. Almacenamiento efímero; compartir con Web Share y descargar PDF

- **Estado:** Aceptada
- **Fecha:** 2026-12-05

## Contexto

Muchos usuarios escanean su cédula en computadores compartidos de papelerías o
en celulares ajenos. Si la app guarda imágenes entre visitas, la siguiente
persona podría verlas. El resultado tiene que salir del dispositivo de alguna
forma: descargado, impreso o enviado.

## Decisión

- Efímero por defecto: el trabajo vive en memoria y se borra al cerrar la
  pestaña. No se escriben imágenes en `localStorage`, IndexedDB ni caché.
- Botón "borrar todo" siempre visible.
- Una opción futura "guardar en este dispositivo" (IndexedDB) solo con
  consentimiento explícito; no entra en la v0.1.
- Salida por tres vías, todas locales:
  - **Descargar** el PDF (o JPG).
  - **Imprimir**, recordando usar "tamaño real / 100 %".
  - **Compartir** con la Web Share API (WhatsApp, correo) cuando el navegador la
    soporte; si no, se ofrece descargar.
- Las preferencias no sensibles (papel, escala) pueden recordarse; las imágenes no.

## Consecuencias

- Seguro en equipos compartidos sin que el usuario tenga que hacer nada.
- Si el usuario cierra la pestaña por error, pierde el trabajo. Se avisa antes
  de cerrar cuando hay un trabajo sin descargar.
- Web Share con archivos no está en todos los navegadores; el adaptador
  `src/adapters/` detecta el soporte y degrada a descarga.

## Alternativas consideradas

- **Guardar siempre en IndexedDB:** cómodo, pero expone documentos en equipos
  compartidos.
- **Enlace para compartir alojado en la nube:** rompe la regla de cero red.
