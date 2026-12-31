// "Telefonumda eski sürüm kalıyor" denemesi.
// Canlı dosyaları localhost'tan sunan küçük bir vekil önce siteyi "eski" (işaretli) hâliyle verir, tarayıcı onu
// önbelleğe alır; sonra gerçek hâline döner. Uygulama yeni sürümü fark edip şeridi göstermeli, "Yenile" onu açmalı.
const http = require('http');

const MARK = '<meta name="keddy-qa-eski" content="1">';

async function serveSite(site) {
  let old = true;
  const cache = new Map();
  const server = http.createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://x').pathname;
      if (!cache.has(path)) {
        const r = await fetch(new URL(path.replace(/^\//, ''), site), { cache: 'no-store' });
        cache.set(path, { status: r.status, type: r.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await r.arrayBuffer()) });
      }
      const { status, type } = cache.get(path);
      let { body } = cache.get(path);
      if (old && (path === '/' || path === '/index.html')) body = Buffer.from(String(body).replace('<head>', '<head>' + MARK));
      if (old && path === '/sw.js') body = Buffer.from(String(body).replace(/(url:"index\.html",revision:")[^"]+/, '$1qa-eski'));
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    } catch (e) {
      res.writeHead(502);
      res.end(String(e.message));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://localhost:${server.address().port}/`, publishNew: () => { old = false; }, close: () => server.close() };
}

async function staleUpdateCheck(page, site) {
  const proxy = await serveSite(site);
  const isOld = () => page.evaluate(() => !!document.querySelector('meta[name="keddy-qa-eski"]'));
  let navs = 0;
  const onNav = (f) => { if (f === page.mainFrame()) navs++; };
  page.on('framenavigated', onNav);
  try {
    // Deneme adresi (localhost) ayrı bir site sayıldığı için karşılama penceresi her seferinde çıkıyor ve tam turda
    // Başla'ya basmak bazen boşa gidiyor (30 Aralık). Bu adımın konusu yeni sürüm şeridi: pencereyi baştan atla.
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      try { localStorage.setItem('catstanbul.welcomed', '1'); localStorage.setItem('keddy.introEye', '1'); } catch {}
    });
    // 'load' olayı harita döşemeleri yüzünden tam turda 30 sn'yi aşabiliyor (29 Aralık); sayfanın kendisi yeter.
    await page.goto(proxy.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.getByText('Hesap açmadan göz at').click({ timeout: 20000 }).catch(async (e) => {
      const top = await page.evaluate(() => { const b = [...document.querySelectorAll('button, a')].find((x) => /Hesap açmadan/.test(x.textContent)); if (!b) return 'düğme yok'; const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el ? `${el.tagName}.${el.className}#${el.id}` : 'boş'; }).catch(() => '?');
      // Uzun tam testin sonunda bu sayfada animasyon kareleri aksıyor, Playwright düğmeyi "durgun" bulamıyor; düğme en üstteyse
      // (dokunulabiliyorsa) doğrudan tıklanır. Bu adımın asıl konusu yeni sürüm şeridi. Tek başına koşunca sorun yok (28 Aralık, 3/3).
      if (/gate-guest/.test(top)) { await page.locator('.gate-guest').dispatchEvent('click'); return; }
      throw new Error(`"Hesap açmadan göz at"a basılamadı (sayfa ${navs} kez yüklendi, düğmenin üstünde: ${top}): ${String(e.message).split('\n')[0]}`);
    });
    // Deneme adresi (localhost) ayrı bir site sayıldığı için karşılama penceresi her seferinde çıkar ve bazen
    // sekme çubuğundan önce gelip onu örter (28 Aralık). Önce hangisi gelirse onu bekle, pencereyi kapat.
    const start = page.getByRole('button', { name: 'Başla', exact: true });
    // Tam turun sonunda makine yorgunken sekme çubuğu 15 sn'den geç gelebiliyor (31 Aralık 01:13 UTC: pencere
    // atlanmıştı, çubuk ekran görüntüsünde vardı ama süre dolmuştu). Bu adım hızı değil şeridi ölçüyor: 40 sn bekle.
    await page.locator('.k-tabbar-wrap').or(start).first().waitFor({ timeout: 40000 });
    // Pencere açılırken (kayma animasyonu) yapılan tıklama bazen boşa gidiyor: kapanana kadar birkaç kez dene.
    for (let i = 0; i < 4 && (await start.isVisible().catch(() => false)); i++) {
      await page.waitForTimeout(600);
      if (i < 2) await start.click({ timeout: 5000 }).catch(() => {});
      else await start.dispatchEvent('click').catch(() => {});
      await start.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
    }
    await page.locator('.k-tabbar-wrap').waitFor({ timeout: 40000 });
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
    if (!(await isOld())) throw new Error('Deneme kurulamadı: eski sürüm açılmadı');

    proxy.publishNew();
    // Uygulamaya geri dönünce (sekme öne gelince) yeni sürüm aranır.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const banner = page.locator('.update-banner');
    await banner.waitFor({ timeout: 30000 }).catch(() => { throw new Error('Yeni sürüm yüklendi ama "Yeni sürüm hazır" şeridi çıkmadı'); });
    await banner.locator('.update-go').click();
    await page.waitForFunction(() => !document.querySelector('meta[name="keddy-qa-eski"]') && document.querySelector('#root')?.children.length, null, { timeout: 15000 })
      .catch(() => { throw new Error('"Yenile"ye basıldı ama hâlâ eski sürüm açık'); });
  } finally {
    page.off('framenavigated', onNav);
    proxy.close();
  }
}

module.exports = { staleUpdateCheck };
