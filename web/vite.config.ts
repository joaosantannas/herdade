/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import legacy from '@vitejs/plugin-legacy'

// O site é servido pelo GitHub Pages em /herdade/. Para outro endereço: SITE_BASE=/outro-nome/ npm run build
const base = process.env.SITE_BASE ?? '/herdade/'
const demo = !!process.env.VITE_DEMO
export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '') },
  plugins: [
    react(),
    // Smart TVs (LG webOS, Samsung Tizen) e aparelhos antigos usam Chrome velho: o site sai em duas versões,
    // uma moderna mais leve e outra compatível, e cada navegador carrega a que entende.
    !demo && legacy({
      targets: ['chrome >= 49', 'safari >= 11', 'firefox >= 60', 'samsung >= 5'],
      modernTargets: ['chrome >= 64', 'safari >= 13', 'firefox >= 70', 'edge >= 79'],
      modernPolyfills: true,
    }),
    !demo && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.woff2', 'icon.svg'],
      manifest: {
        name: 'Herdade',
        short_name: 'Herdade',
        description: 'Private banking para quem joga grande.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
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
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'], navigateFallbackDenylist: [/\/funcionalidades\//, /\.(txt|xml)$/] },
    }),
  ],
  test: { environment: 'node' },
})
