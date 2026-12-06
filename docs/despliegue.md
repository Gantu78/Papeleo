# Despliegue

Papeleo es una PWA estática (solo HTML, JS, CSS y WASM). Se puede alojar gratis en
cualquier hosting estático. La opción recomendada es **Cloudflare Pages** (plan
gratuito), con despliegue automático desde GitHub Actions en cada push a `main`.

El workflow `.github/workflows/deploy.yml` **no hace nada** hasta que configures
Cloudflare y actives la variable `DEPLOY_ENABLED`.

## Cloudflare Pages (recomendado)

Configuración de una sola vez (unos 10 minutos). Todo es gratis y no pide tarjeta.

### 1. Crear la cuenta y el proyecto

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up> y confirma el correo.
2. En el panel, entra a **Workers y Pages** (_Workers & Pages_) → **Crear** (_Create_) →
   pestaña **Pages** → **Cargar recursos** (_Upload assets_ / _Direct Upload_).
   No conectes el repositorio de Git: el despliegue lo hace GitHub Actions.
3. Nombre del proyecto: `papeleo`. La web quedará en <https://papeleo.pages.dev>.
   Si Cloudflare dice que el nombre no está disponible, usa otro (por ejemplo
   `papeleo-app` o `papeleo-co`) y apúntalo para el paso 3.
4. Si te pide subir archivos para el primer despliegue, sube cualquier archivo
   (por ejemplo un `index.html` vacío) o el contenido de `dist/` generado con
   `npm run build`. El workflow lo reemplazará en el siguiente despliegue.

También puedes crearlo desde la terminal:

```sh
npx wrangler login
npx wrangler pages project create papeleo --production-branch=main
```

### 2. Crear el token de API y copiar el ID de cuenta

1. Abre <https://dash.cloudflare.com/profile/api-tokens> → **Crear token** (_Create Token_) →
   **Crear token personalizado** (_Custom token_ → _Get started_).
2. Nombre: `papeleo-github`. Permisos: **Cuenta** → **Cloudflare Pages** → **Editar**
   (_Account · Cloudflare Pages · Edit_). No añadas ningún otro permiso.
3. Recursos de la cuenta (_Account Resources_): incluye solo tu cuenta.
4. **Continuar** → **Crear token** y cópialo (solo se muestra una vez).
5. Copia tu **ID de cuenta** (_Account ID_): está en **Workers y Pages**, en la
   barra lateral derecha, o en la URL del panel (`dash.cloudflare.com/<ID de cuenta>/...`).

### 3. Configurar el repositorio en GitHub

En el repositorio: **Settings** → **Secrets and variables** → **Actions**.

Pestaña **Secrets** → **New repository secret** (uno por fila):

| Nombre                  | Valor                         |
| ----------------------- | ----------------------------- |
| `CLOUDFLARE_API_TOKEN`  | El token creado en el paso 2. |
| `CLOUDFLARE_ACCOUNT_ID` | Tu ID de cuenta.              |

Pestaña **Variables** → **New repository variable**:

| Nombre               | Valor                                                       |
| -------------------- | ----------------------------------------------------------- |
| `DEPLOY_ENABLED`     | `true`                                                      |
| `CLOUDFLARE_PROJECT` | Solo si no pudiste usar `papeleo`: el nombre que escogiste. |

### 4. Primer despliegue

Ve a **Actions** → **Deploy (Cloudflare Pages)** → **Run workflow** → rama `main`.
En unos 2 minutos la app queda en <https://papeleo.pages.dev>. Desde entonces,
cada merge a `main` despliega solo.

### Vistas previas por PR

Cada pull request abierta desde una rama de este repositorio se publica en su
propia URL, `https://<rama>.papeleo.pages.dev` (el nombre de la rama en
minúsculas, con guiones, cortado a 28 caracteres). El enlace aparece en la PR
como despliegue del entorno `preview` y en el resumen del workflow. Cloudflare
marca las vistas previas como `noindex`, así que los buscadores no las indexan.

Las PR que llegan desde forks no se despliegan: GitHub no les da los secretos.

### Cabeceras de seguridad

`public/_headers` se copia a `dist/` y Cloudflare Pages lo aplica. Define una
Content-Security-Policy que solo permite recursos del propio origen
(`connect-src 'self'`), de modo que el navegador bloquea cualquier petición a
terceros. Además: HSTS (solo HTTPS durante un año), sin `Referer`, sin incrustar
la app en otros sitios (`frame-ancestors 'none'`, `X-Frame-Options`), aislamiento
de origen (COOP y CORP) y una `Permissions-Policy` que solo permite la cámara.
El workflow falla si el build no incluye `_headers`. Los ficheros de `/assets/` se cachean un año (llevan hash en el nombre)
y `index.html`, `sw.js` y `manifest.webmanifest` se revalidan siempre.

Para comprobarlas tras el despliegue:

```sh
curl -sI https://papeleo.pages.dev/ | grep -i -E 'content-security|strict-transport|cache-control'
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
