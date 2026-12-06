# 0011. Despliegue en Cloudflare Pages

- **Estado:** Aceptada (confirmada el 2026-12-06)
- **Fecha:** 2026-12-05

## Contexto

Papeleo es un sitio estático (HTML, CSS, JS y service worker). No tiene
presupuesto para dominio ni servidor ([ADR 0001](0001-app-en-el-dispositivo-pwa-mit.md)).
Necesita HTTPS (obligatorio para PWA y cámara), buena latencia en Colombia y
encabezados configurables (por ejemplo, una política CSP que bloquee conexiones
externas).

## Decisión

- Publicar en **Cloudflare Pages** con el subdominio gratuito
  `https://papeleo.pages.dev`.
- Desplegar con **GitHub Actions** usando `wrangler` al hacer merge en `main`
  (`.github/workflows/deploy.yml`, inactivo hasta definir `DEPLOY_ENABLED`).
  Los pasos de configuración están en [`docs/despliegue.md`](../despliegue.md).
  Cada PR desde una rama del repositorio tiene su vista previa en
  `<rama>.papeleo.pages.dev`.
- Encabezados en `public/_headers`: `Content-Security-Policy` con
  `connect-src 'self'`, sin orígenes externos.
- **Alternativa soportada:** GitHub Pages, también gratuita, si Cloudflare no se
  confirma.
- **Opcional:** imagen Docker con Caddy para quien quiera alojar su propia copia
  (por ejemplo, en la red de una papelería).

## Consecuencias

- Costo cero y CDN con buena presencia en Latinoamérica.
- Encabezados y redirecciones configurables sin servidor propio.
- Requiere un token de API de Cloudflare como secreto en GitHub.
- La URL depende de Cloudflare; si cambia de proveedor, cambia la URL.
- La imagen Docker es un extra que hay que mantener; no bloquea la v0.1.

## Alternativas consideradas

- **GitHub Pages:** simple y gratuito, pero sin encabezados personalizados
  (no permite CSP por encabezado) ni vistas previas por PR.
- **Netlify o Vercel:** similares, pero límites del plan gratuito más estrictos.
- **Dominio propio:** más profesional, pero cuesta dinero cada año.
