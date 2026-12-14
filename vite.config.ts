import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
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
