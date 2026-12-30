import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const repositoryBase = '/file-converter/'

function redirectRootToBase(): Plugin {
  return {
    name: 'redirect-root-to-base',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/' || req.url === '') {
          res.writeHead(302, { Location: repositoryBase })
          res.end()
          return
        }
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/' || req.url === '') {
          res.writeHead(302, { Location: repositoryBase })
          res.end()
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  base: repositoryBase,
  plugins: [react(), tailwindcss(), redirectRootToBase(), VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: "Dave's File Converter",
        short_name: 'File Converter',
        description: 'Convert images, PDFs, and spreadsheets in your browser. Files never leave your device.',
        theme_color: '#f4efe6',
        background_color: '#f6f1e8',
        display: 'standalone',
        scope: '/file-converter/',
        start_url: '/file-converter/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globIgnores: ['**/404.html'],
        navigateFallback: 'index.html',
        // Precache the app shell only; heavy lazy converter chunks (pdf.js
        // worker, spreadsheet/PDF libs) are runtime-cached on first use so
        // install stays light but repeat visits work offline.
        globPatterns: [
          'index.html',
          'assets/index-*.{js,css}',
          'assets/*.woff2',
          'favicon.svg',
          'icons/*.png',
        ],
        runtimeCaching: [
          {
            urlPattern: /\/assets\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'converter-chunks',
              expiration: { maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    })],
  server: {
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
