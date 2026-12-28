import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { INTRO_SEEN_KEY } from './src/lib/introKey';
import { CAT_BODY, CAT_TAIL } from './src/lib/logo';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  // Paylaşım önizlemeleri (og:image) tam adres ister.
  const site = (env.VITE_SITE_URL || `https://zeynepcevikk9-lang.github.io${base}`).replace(/\/?$/, '/');
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        // Açılış animasyonunu (kedi gözü, src/intro/eye.js) index.html'e satır içi basar;
        // kedi silüeti src/lib/logo.ts'ten gelir (tek kaynak).
        name: 'keddy-intro-art',
        transformIndexHtml: (html) =>
          html
            .replaceAll('%KEDDY_SITE%', site)
            .replace('%KEDDY_WORD_FONT%', `data:font/woff2;base64,${readFileSync('src/intro/keddy-word.woff2', 'base64')}`)
            .replace('/*KEDDY_INTRO*/', () => introScript()),
      },
      {
        // GitHub Pages bilinmeyen adreslerde 404.html'i gösterir: Keddy'ye yönlendiren küçük bir sayfa.
        name: 'keddy-404',
        apply: 'build',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: '404.html', source: notFoundHtml(base) });
        },
      },
      VitePWA({
        registerType: 'prompt',
        // Kayıt src/main.tsx içinde (yeni sürümü düzenli kontrol eder, "Yeni sürüm var" şeridini açar).
        injectRegister: false,
        includeAssets: ['icon.svg', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'Keddy',
          short_name: 'Keddy',
          description: 'İstanbul sokak kedilerini bul, fotoğrafla, koleksiyonuna ekle.',
          lang: 'tr',
          theme_color: '#E2D9CC',
          background_color: '#E2D9CC',
          display: 'standalone',
          orientation: 'portrait',
          id: base,
          start_url: base,
          scope: base,
          categories: ['travel', 'lifestyle', 'photo'],
          shortcuts: [
            { name: 'Kedi yakala', short_name: 'Yakala', url: `${base}#/catch`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
            { name: 'Keşfet: semtler ve rotalar', short_name: 'Keşfet', url: `${base}#/explore`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          ],
          // İkonlar src/lib/logo.ts'ten üretilir: node scripts/icons.mjs
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          // Yeni sürüm beklemeye alınır; kullanıcı "Yenile"ye basınca (SKIP_WAITING) devreye girer.
          // Eski önbellekler yine silinir.
          skipWaiting: false,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          // Bildirime dokunma ve arka plan hatırlatması (public/notify-sw.js).
          importScripts: ['notify-sw.js'],
          // Harita karoları ilk kurulumda inmez; görüldükçe aşağıdaki kurallarla saklanır.
          globPatterns: ['**/*.{js,css,html,svg,webp,png,woff2}'],
          // Yazı tiplerinin yalnızca Türkçe/İngilizce alt kümeleri önbelleğe girer.
          // Yer fotoğrafları (public/photos/places/, kartlarda) önbelleğe ilk kurulumda girmez:
          // görüldükçe aşağıdaki CacheFirst kuralıyla saklanır. Kapak fotoğrafları (photos/*.webp) önbellekte kalır.
          globIgnores: ['**/*cyrillic*', '**/*greek*', '**/*vietnamese*', '404.html', 'og.png', 'photos/places/**', 'photos/sahne/**'],
          runtimeCaching: [
            // Vektör harita (OpenFreeMap): görülen karolar telefonda durur, harita ikinci açılışta beklemeden gelir.
            // Karo adresinde veri sürümü yazar, içeriği değişmez. OSM'nin yedek raster karoları saklanmaz (kullanım kuralı).
            {
              urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org' && url.pathname.endsWith('.pbf'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'keddy-harita',
                expiration: { maxEntries: 90, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org' && url.pathname === '/planet',
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'keddy-harita-surum', cacheableResponse: { statuses: [200] } },
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/photos\/(places|sahne)\//.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'keddy-place-photos',
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // Kedi fotoğrafları: adresi hiç değişmeyen dosyalar. Bir kez görülen fotoğraf telefonda kalır, kart yeniden
            // açılınca inmez. Boyutu ölçülebilsin (kota) ve paylaşım görselinde kullanılabilsin diye CORS ile istenir.
            {
              urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/cat-photos/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'keddy-cat-photos',
                fetchOptions: { mode: 'cors', credentials: 'omit' },
                expiration: { maxEntries: 120, maxAgeSeconds: 14 * 24 * 60 * 60, purgeOnQuotaError: true },
                cacheableResponse: { statuses: [200] },
              },
            },
            // Kedi kontrolü modeli (~3,5 MB) ilk kurulumda inmesin; kamera açılınca bir kez iner, sonra önbellekten gelir.
            {
              urlPattern: ({ url }) => url.pathname.includes('/models/cat-check/'),
              handler: 'CacheFirst',
              options: { cacheName: 'keddy-cat-check', expiration: { maxEntries: 4 } },
            },
            // Çıkartma modelleri (~4,1 MB) de yalnızca ilk "Çıkartma yap"ta iner.
            {
              urlPattern: ({ url }) => /\/models\/cat-(find|cut)\//.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'keddy-cat-cut', expiration: { maxEntries: 8 } },
            },
          ],
        },
      }),
    ],
    test: { environment: 'node' },
  };
});

function introScript() {
  return readFileSync('src/intro/eye.js', 'utf8')
    .replace('%SEEN_KEY%', INTRO_SEEN_KEY)
    .replace('%CAT_BODY%', CAT_BODY)
    .replace('%CAT_TAIL%', CAT_TAIL);
}

function notFoundHtml(base: string) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Sayfa bulunamadı · Keddy</title>
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml" />
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; text-align: center; padding: 24px;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #35261f; background: #e2d9cc; }
  h1 { font-family: Georgia, serif; font-size: 28px; margin: 12px 0 6px; }
  p { color: #66544a; margin: 4px 0; }
  a { display: inline-block; margin-top: 18px; padding: 12px 22px; border-radius: 999px; background: #35261f; color: #fff; text-decoration: none; font-weight: 600; }
</style>
</head>
<body>
<main>
  <img src="${base}favicon.svg" width="64" height="64" alt="" />
  <h1>Bu sokak çıkmaz</h1>
  <p>Aradığın sayfa yok ya da taşınmış.</p>
  <p lang="en">This page doesn’t exist or has moved.</p>
  <a href="${base}">Keddy’ye dön · Back to Keddy</a>
</main>
</body>
</html>
`;
}
