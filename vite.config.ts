import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vite'

/**
 * scanic trae un detector con ML que descarga un modelo de un CDN (prohibido:
 * cero red, AGENTS.md). Papeleo solo usa el detector clásico, así que se
 * cambia ese módulo por uno vacío: Vite deja de emitir sus chunks
 * (scanic-mlDetector, scanic-ort) y no entran al precache.
 */
function sinDetectorMlDeScanic(): Plugin {
  const vacio = '\0papeleo:scanic-ml-vacio'
  return {
    name: 'papeleo:sin-detector-ml-de-scanic',
    enforce: 'pre',
    resolveId(id, importador) {
      if (id.endsWith('scanic-mlDetector.js') && importador?.includes('scanic')) return vacio
    },
    load(id) {
      if (id !== vacio) return
      return [
        "const desactivado = () => Promise.reject(new Error('Detector ML desactivado en Papeleo'))",
        'export const initializeMl = desactivado',
        'export const detectDocumentMl = desactivado',
      ].join('\n')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Navegadores objetivo (ADR 0008): iOS 16+, Android 9+ con Chrome reciente.
  build: {
    target: ['es2020', 'safari16', 'chrome87'],
    sourcemap: true,
  },
  worker: {
    format: 'es',
    plugins: () => [sinDetectorMlDeScanic()],
  },
  plugins: [
    sinDetectorMlDeScanic(),
    svelte(),
    VitePWA({
      // Script externo registerSW.js: la CSP no permite scripts en línea.
      injectRegister: 'script',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Papeleo',
        short_name: 'Papeleo',
        description:
          'Escanea documentos y junta las dos caras de tu cédula en una hoja, todo en tu dispositivo.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1b1a18',
        theme_color: '#2a2926',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          {
            src: 'icons/icono-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm,webmanifest}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
})
