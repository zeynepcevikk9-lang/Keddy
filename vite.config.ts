import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { skylineSvg } from './src/lib/skyline';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  return {
    base,
    plugins: [
      react(),
      {
        // Açılış animasyonundaki İstanbul siluetini src/lib/skyline.ts'ten basar (tek kaynak).
        name: 'catstanbul-intro-skyline',
        transformIndexHtml: (html) => html.replace('<!--SKYLINE-->', skylineSvg('class="intro-sky"')),
      },
      VitePWA({
        registerType: 'autoUpdate',
        // Kayıt src/main.tsx içinde (yeni sürümü düzenli kontrol edip sayfayı yeniler).
        injectRegister: false,
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'Catstanbul',
          short_name: 'Catstanbul',
          description: 'İstanbul sokak kedilerini bul, fotoğrafla, koleksiyonuna ekle.',
          lang: 'tr',
          theme_color: '#FBFAF7',
          background_color: '#FBFAF7',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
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
