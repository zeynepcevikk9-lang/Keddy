// Uygulama ikonlarını src/lib/logo.ts'ten üretir: public/ altına SVG ve PNG dosyaları.
// Çalıştırma: node scripts/icons.mjs
// PNG için Playwright (Chromium) gerekir: npx playwright install chromium
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

// logo.ts TypeScript; Vite ile yüklenir
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { iconSvg, logoSvg, CAT_VIEWBOX, CAT_BODY, CAT_TAIL } = await vite.ssrLoadModule('/src/lib/logo.ts');
await vite.close();

const out = (f) => new URL(`../public/${f}`, import.meta.url);
const icon = iconSvg();
const maskable = iconSvg({ maskable: true });
writeFileSync(out('icon.svg'), icon + '\n');
writeFileSync(out('icon-maskable.svg'), maskable + '\n');
writeFileSync(out('logo.svg'), logoSvg() + '\n');

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const png = async (svg, size, file) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: out(file).pathname, omitBackground: true });
};
await png(icon, 192, 'icon-192.png');
await png(icon, 512, 'icon-512.png');
await png(maskable, 512, 'icon-maskable-512.png');
await png(maskable, 180, 'apple-touch-icon.png'); // iOS köşeleri kendisi yuvarlar
// Android bildirim rozeti: saydam zeminde beyaz silüet
await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CAT_VIEWBOX}"><path fill="#fff" d="${CAT_BODY}"/><path fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" d="${CAT_TAIL}"/></svg>`, 96, 'badge-96.png');
await png(iconSvg({ small: true }), 32, 'favicon-32.png');
writeFileSync(out('favicon.svg'), iconSvg({ small: true }) + '\n');
await browser.close();
console.log('ikonlar güncellendi');
