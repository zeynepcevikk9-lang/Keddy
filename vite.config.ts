import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { skylineSvg } from './src/lib/skyline';
import { logoSvg } from './src/lib/logo';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  return {
    base,
    plugins: [
      react(),
      {
        // Açılış animasyonundaki İstanbul siluetini src/lib/skyline.ts'ten basar (tek kaynak).
        // Keddy logosu da aynı şekilde src/lib/logo.ts'ten gelir.
        name: 'keddy-intro-art',
        transformIndexHtml: (html) =>
          html
            .replace('<!--SKYLINE-->', skylineSvg('class="intro-sky"'))
            .replace('<!--LOGO-->', logoSvg('class="intro-logo" aria-hidden="true"')),
      },
      VitePWA({
        registerType: 'autoUpdate',
        // Kayıt src/main.tsx içinde (yeni sürümü düzenli kontrol edip sayfayı yeniler).
        injectRegister: false,
        includeAssets: ['icon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'Keddy',
          short_name: 'Keddy',
          description: 'İstanbul sokak kedilerini bul, fotoğrafla, koleksiyonuna ekle.',
          lang: 'tr',
          theme_color: '#FAF7F0',
          background_color: '#FAF7F0',
          display: 'standalone',
          start_url: base,
          scope: base,
          // İkonlar src/lib/logo.ts'ten üretilir: node --experimental-strip-types scripts/icons.mjs
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          // Yeni sürüm gelince hemen devreye girsin, eski önbellekler silinsin:
          // telefonda eski (turuncu) sürümün takılı kalmaması için.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          // Bildirime dokunma ve arka plan hatırlatması (public/notify-sw.js).
          importScripts: ['notify-sw.js'],
          // Harita karoları önbelleğe alınmaz (OSM kullanım kuralı ve depolama).
          globPatterns: ['**/*.{js,css,html,svg,webp,png}'],
        },
      }),
    ],
    test: { environment: 'node' },
  };
});
