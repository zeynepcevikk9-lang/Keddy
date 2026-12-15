// Paylaşım önizleme görseli (Open Graph, 1200x630): public/og.png
// Çalıştırma: node scripts/og.mjs   (Playwright gerekir)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { SKYLINE_LAND, SKYLINE_VIEWBOX, SKYLINE_WATER } = await vite.ssrLoadModule('/src/lib/skyline.ts');
await vite.close();

const font = (pkg, file) => readFileSync(new URL(`../node_modules/${pkg}/files/${file}`, import.meta.url)).toString('base64');
const serif = font('@fontsource/playfair-display', 'playfair-display-latin-600-normal.woff2');
const sans = font('@fontsource-variable/dm-sans', 'dm-sans-latin-wght-normal.woff2');
const icon = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');

const html = `<style>
@font-face { font-family: S; src: url(data:font/woff2;base64,${serif}); }
@font-face { font-family: D; src: url(data:font/woff2;base64,${sans}); font-weight: 100 900; }
html,body { margin:0; }
.c { position:relative; width:1200px; height:630px; overflow:hidden; color:#fff;
  background: linear-gradient(170deg,#7fb6ff 0%,#b9a5f2 40%,#ff9f8a 78%,#ffd27a 100%); }
.t { position:absolute; left:96px; top:70px; }
.i { width:120px; height:120px; border-radius:30px; overflow:hidden; box-shadow:0 10px 40px rgba(46,58,92,.25); }
.i svg { width:120px; height:120px; display:block; }
h1 { font-family:S; font-weight:600; font-size:112px; margin:26px 0 0; line-height:1; text-shadow:0 4px 30px rgba(0,0,0,.25); }
p { font-family:D; font-weight:500; font-size:34px; margin:16px 0 0; color:#fff6dc; }
.s { position:absolute; left:0; right:0; bottom:0; height:230px; }
.s svg { width:100%; height:100%; }
</style>
<div class="c">
  <div class="t"><div class="i">${icon}</div><h1>Keddy</h1><p>İstanbul’un sokak kedileri · Istanbul’s street cats</p></div>
  <div class="s"><svg viewBox="${SKYLINE_VIEWBOX}" preserveAspectRatio="xMidYMax slice"><circle cx="420" cy="92" r="34" fill="#FFF1C2" opacity=".95"/><path fill="#6B5FA8" d="${SKYLINE_LAND}"/><path fill="#6B5FA8" opacity=".55" d="${SKYLINE_WATER}"/></svg></div>
</div>`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('../public/og.png', import.meta.url).pathname });
await browser.close();
console.log('public/og.png güncellendi');
