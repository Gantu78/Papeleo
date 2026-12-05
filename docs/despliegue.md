# Despliegue

Papeleo es una PWA estática (solo HTML, JS, CSS y WASM). Se puede alojar gratis en
cualquier hosting estático. La opción recomendada es **Cloudflare Pages** (plan
gratuito), con despliegue automático desde GitHub Actions en cada push a `main`.

El workflow `.github/workflows/deploy.yml` **no hace nada** hasta que configures
Cloudflare y actives la variable `DEPLOY_ENABLED`.

## Cloudflare Pages (recomendado)

### 1. Crear el proyecto

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up> (no hace falta tarjeta).
2. En el panel, ve a **Workers y Pages** → **Crear** → pestaña **Pages** →
   **Cargar recursos** (_Direct Upload_). No conectes el repositorio de Git: el
   despliegue lo hace GitHub Actions.
3. Nombre del proyecto: `papeleo`. La web quedará en <https://papeleo.pages.dev>.
4. Si te pide subir archivos para el primer despliegue, puedes subir el contenido
   de `dist/` generado con `npm run build`, o cancelar: el workflow creará los
   siguientes despliegues.
5. Rama de producción: `main` (en **Configuración** → **Compilaciones y despliegues**).

También puedes crearlo desde la terminal:

```sh
npx wrangler login
npx wrangler pages project create papeleo --production-branch=main
```

### 2. Crear el token de API

1. Ve a **Mi perfil** → **Tokens de API** → **Crear token** → **Crear token personalizado**.
2. Permisos: **Cuenta** → **Cloudflare Pages** → **Editar** (_Cloudflare Pages: Edit_).
   No añadas ningún otro permiso.
3. Recursos de la cuenta: incluye solo tu cuenta.
4. Crea el token y cópialo (solo se muestra una vez).
5. Copia también tu **ID de cuenta** (_Account ID_): aparece en la página de
   **Workers y Pages**, en la barra lateral derecha, o en la URL del panel
   (`dash.cloudflare.com/<ID de cuenta>/...`).

### 3. Configurar el repositorio en GitHub

En el repositorio: **Settings** → **Secrets and variables** → **Actions**.

Pestaña **Secrets** → **New repository secret**:

| Nombre                  | Valor                         |
| ----------------------- | ----------------------------- |
| `CLOUDFLARE_API_TOKEN`  | El token creado en el paso 2. |
| `CLOUDFLARE_ACCOUNT_ID` | Tu ID de cuenta.              |

Pestaña **Variables** → **New repository variable**:

| Nombre           | Valor  |
| ---------------- | ------ |
| `DEPLOY_ENABLED` | `true` |

A partir de ese momento, cada push a `main` compila y despliega la aplicación.
También puedes lanzarlo a mano desde **Actions** → **Deploy (Cloudflare Pages)** →
**Run workflow**.

### Cabeceras de seguridad

`public/_headers` se copia a `dist/` y Cloudflare Pages lo aplica. Define una
Content-Security-Policy que solo permite recursos del propio origen
(`connect-src 'self'`), de modo que el navegador bloquea cualquier petición a
terceros. Los ficheros de `/assets/` se cachean un año (llevan hash en el nombre)
y `index.html`, `sw.js` y `manifest.webmanifest` se revalidan siempre.

Para comprobarlas tras el despliegue:

```sh
curl -sI https://papeleo.pages.dev/ | grep -i -E 'content-security|cache-control'
```

## Alternativa: GitHub Pages

También es gratuito para repositorios públicos, pero **no admite cabeceras HTTP
personalizadas**: `_headers` se ignora, así que no hay CSP por cabecera ni control
de caché. Si aun así quieres usarlo:

1. **Settings** → **Pages** → **Source**: _GitHub Actions_.
2. Añade un workflow que ejecute `npm ci && npm run build` y publique `dist/` con
   `actions/upload-pages-artifact` y `actions/deploy-pages`
   (permisos `pages: write` e `id-token: write`).
3. La web se sirve en `https://<usuario>.github.io/papeleo/`, así que hay que
   configurar `base: '/papeleo/'` en Vite (y el `scope`/`start_url` del manifiesto)
   salvo que uses un dominio propio.

## Docker (local o autoalojado)

La imagen compila la aplicación con `node:22-alpine` y la sirve con Caddy
(`caddy:2-alpine`) en el puerto 8080, con las mismas cabeceras de seguridad y
reglas de caché que `public/_headers` (ver `Caddyfile`).

```sh
docker build -t papeleo .
docker run --rm -p 8080:8080 papeleo
```

Abre <http://localhost:8080>. El service worker funciona en `localhost` sin HTTPS;
en cualquier otro host necesitarás HTTPS (por ejemplo, un proxy inverso delante).
