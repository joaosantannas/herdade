/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// O site é servido pelo GitHub Pages em /herdade/.
export default defineConfig({
  base: '/herdade/',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '') },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.woff2', 'icon.svg'],
      manifest: {
        name: 'Herdade',
        short_name: 'Herdade',
        description: 'Private banking para quem joga grande.',
        lang: 'pt-BR',
        start_url: '/herdade/',
        scope: '/herdade/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'] },
    }),
  ],
  test: { environment: 'node' },
})
