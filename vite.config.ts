import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Navegadores objetivo (ADR 0008): iOS 16+, Android 9+ con Chrome reciente.
  build: {
    target: ['es2020', 'safari16', 'chrome87'],
    sourcemap: true,
  },
  worker: {
    format: 'es',
  },
  plugins: [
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
