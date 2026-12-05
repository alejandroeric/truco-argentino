/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // En GitHub Pages la app vive en /truco-argentino/ (lo pone el control automático con BASE).
  base: (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BASE ?? '/',
  // Versión visible en Ajustes: cuándo se armó y de qué commit (en GitHub viene GITHUB_SHA).
  define: {
    __VERSION__: JSON.stringify({
      fecha: new Date().toISOString(),
      commit: ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.GITHUB_SHA ?? '').slice(0, 7),
    }),
  },
  plugins: [
    react(),
    // App instalable (ícono en el celular, pantalla completa) y offline contra la máquina.
    VitePWA({
      registerType: 'prompt', // si hay versión nueva, aparece "Actualizar" (fuera de la mesa)
      includeAssets: ['iconos/apple-touch-icon.png'],
      manifest: {
        name: 'Truco Argentino',
        short_name: 'Truco',
        description: 'Truco argentino 1 contra 1: contra la máquina o con un amigo online.',
        lang: 'es-AR',
        start_url: '.',
        scope: '.',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'portrait',
        theme_color: '#10291c',
        background_color: '#10291c',
        icons: [
          { src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'iconos/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Se guarda en el celular al instalar: el juego y todo el arte (cartas, retratos, logos).
        globPatterns: ['**/*.{js,css,html,webp,png,svg,woff2}'],
        // Las voces (19 MB) se guardan a medida que suenan, para no bajar todo de una.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.m4a'),
            handler: 'CacheFirst',
            options: { cacheName: 'voces', expiration: { maxEntries: 1000 }, rangeRequests: true },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
