import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { SKYLINE_LAND, SKYLINE_VIEWBOX, SKYLINE_WATER } from './src/lib/skyline';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        // Açılıştaki düz İstanbul silüetini src/lib/skyline.ts'ten basar (tek kaynak).
        name: 'keddy-intro-art',
        transformIndexHtml: (html) =>
          html
            .replace('<!--SCENE-->', `<svg viewBox="${SKYLINE_VIEWBOX}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="420" cy="92" r="34" fill="#FFE2A6" opacity=".85"/><path fill="#13233F" d="${SKYLINE_LAND}"/><path fill="#13233F" opacity=".55" d="${SKYLINE_WATER}"/></svg>`),
      },
      VitePWA({
        registerType: 'autoUpdate',
        // Kayıt src/main.tsx içinde (yeni sürümü düzenli kontrol edip sayfayı yeniler).
        injectRegister: false,
        includeAssets: ['icon.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'Keddy',
          short_name: 'Keddy',
          description: 'İstanbul sokak kedilerini bul, fotoğrafla, koleksiyonuna ekle.',
          lang: 'tr',
          theme_color: '#FBF6EF',
          background_color: '#FBF6EF',
          display: 'standalone',
          start_url: base,
          scope: base,
          // İkonlar src/lib/logo.ts'ten üretilir: node scripts/icons.mjs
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
