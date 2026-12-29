// Küçük iPhone ekranında "eli telefonda bir insan" gibi denenen adımlar (28 Aralık derin testinden).
// Ana test uzun bir Android ekranında (Pixel 7) koştuğu için şunları kaçırmıştı:
//  - iPhone SE / 13'te deklanşör ekranın altına taşıyordu (kaydırmadan basılamıyordu),
//  - kedi kontrolü sürerken "kedi aranıyor" yazısı ekranın dışında kalıyordu (30 sn hiçbir şey olmuyor gibi),
//  - iki parmakla küçültme hiç denenmiyordu,
//  - kontrol 120 sn sınırla bekleniyordu: 30 sn süren yavaşlık "geçti" sayılıyordu.
// Kayıt yapılmaz: kamera adımları ana testin hesabını (storageState) kullanır, "Kaydet"e basılmaz.
const { installMapFinder, supabaseGet } = require('./ortak.cjs');

const PHONES = ['iPhone SE', 'iPhone 13'];
// Ekran kartı olmayan test makinesinde kontrol ~20-30 sn. Bunun çok üstü, telefonda gerçekten bekletir demek.
const CHECK_BUDGET_MS = 45000;

// Zeynep'in telefonda "yavaş" dediği yerler (28 Aralık). iPhone 13 ölçüsü, 4 kat yavaş işlemci, 4G (150 ms, 9 Mbps).
// Bu makinede ekran kartı yok ama işlemci telefondan hızlı; sınırlar bilerek gevşek değil.
const FEEL = {
  firstDrawMs: 8000, // misafir girişinden haritanın ve kedi işaretlerinin tam çizilmesine
  minViewKm: 40, // en uzak zumda görünen genişlik (İstanbul ~165 km; şu an 22 km)
  sheetMs: 1500, // kedi işaretine dokunuştan kartın açılmasına
  sheetPhotoMs: 3000,
  sheetCommentsMs: 3000,
  catPageMs: 2000, // "Kartı aç": kedinin kartı sayfası ve fotoğrafı
  tabMs: 700, // sekmeye basıştan ekranın çizilmesine (ikinci ziyaret)
  tabPinsMs: 1500, // Harita'ya dönünce kedi işaretlerinin gelmesi
  smallPhotoKb: 80, // küçük kartta (≤ 160 px) gösterilen kedi fotoğrafının indirilen boyutu
};

async function phoneSteps({ browser, devices, site, step, skip, watch, storageState, fakeCamera, guardWrites, warnings }) {
  for (const name of PHONES) {
    const ctx = await browser.newContext({ ...devices[name], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', storageState, permissions: ['camera', 'geolocation'], geolocation: { latitude: 41.0256, longitude: 28.9744 } });
    await guardWrites(ctx);
    await ctx.addInitScript(() => { localStorage.setItem('catstanbul.welcomed', '1'); localStorage.setItem('keddy.introEye', '1'); });
    const page = await ctx.newPage();
    watch(page, name);

    await step(page, `${name}: Yakala ekranında deklanşör kaydırmadan basılabiliyor`, async () => {
      if (!storageState) skip('hesap açılamadı, kamera denenemedi');
      await page.goto(site + '#/map', { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForTimeout(1500);
      await fakeCamera(page, '/photos/kedi-kirmizi-kapi.webp');
      await page.evaluate(() => { location.hash = '#/catch'; });
      await page.waitForFunction(() => { const v = document.querySelector('.vf-video'); return v && !v.hidden && v.videoWidth > 0; }, null, { timeout: 20000 });
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const b = document.querySelector('.shutter');
        const q = b.getBoundingClientRect();
        const hit = document.elementFromPoint(q.left + q.width / 2, Math.min(q.top + q.height / 2, innerHeight - 1));
        return { vh: innerHeight, bottom: Math.round(q.bottom), onTop: !!hit && b.contains(hit) };
      });
      if (r.bottom > r.vh) throw new Error(`Deklanşör ekranın ${r.bottom - r.vh}px altına taşıyor (ekran ${r.vh}px)`);
      if (!r.onTop) throw new Error('Deklanşörün üstünde başka bir şey var');
    });

    await step(page, `${name}: kedi kontrolü sürerken "kedi aranıyor" ekranda görünüyor, makul sürede bitiyor`, async () => {
      if (!storageState) skip('hesap açılamadı, kamera denenemedi');
      await page.locator('.shutter').click();
      const t0 = Date.now();
      const status = page.getByText('Fotoğrafta kedi aranıyor', { exact: false });
      await status.first().waitFor({ timeout: 3000 }).catch(() => undefined);
      const box = await status.first().boundingBox().catch(() => null);
      const vh = page.viewportSize().height;
      const done = page.getByText('Fotoğrafın kedinin galerisinde de görünür', { exact: false }).or(page.getByText('Kediyi tam seçemedik')).or(page.getByText('Bu fotoğrafta kedi göremedik'));
      await done.first().waitFor({ timeout: 120000 });
      const ms = Date.now() - t0;
      // Kontrol çok çabuk biterse yazı hiç görünmeyebilir; bu sorun değil.
      if (ms > 2500 && (!box || box.y + box.height > vh || box.y < 0)) throw new Error(`Kontrol ${Math.round(ms / 1000)} sn sürdü ama "kedi aranıyor" yazısı ekranda değildi`);
      if (ms > CHECK_BUDGET_MS) throw new Error(`Kedi kontrolü ${Math.round(ms / 1000)} sn sürdü (sınır ${CHECK_BUDGET_MS / 1000} sn)`);
      if (ms > 25000) warnings.push(`[${name}] kedi kontrolü ${Math.round(ms / 1000)} sn sürdü`);
    });
    await ctx.close();
  }

  // İki parmakla küçültme/büyütme: misafir, iPhone 13. Parmaklar haritanın boş bir yerine konur (çip, düğme, tepsi değil).
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await ctx.addInitScript(installMapFinder);
  await ctx.addInitScript(() => { localStorage.setItem('catstanbul.welcomed', '1'); localStorage.setItem('keddy.introEye', '1'); });
  const page = await ctx.newPage();
  watch(page, 'iPhone 13 harita');
  await step(page, 'iPhone 13: harita iki parmakla küçülüp büyüyor, kaymıyor', async () => {
    await page.goto(site, { waitUntil: 'networkidle', timeout: 45000 });
    // Yerel (sunucusuz) kurulumda giriş ekranı yok.
    await page.getByText('Hesap açmadan göz at').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
    const cdp = await ctx.newCDPSession(page);
    const view = () => page.evaluate(() => { const m = window.__keddyMap(); const c = m.getCenter(); return { z: m.getZoom(), lat: c.lat, lng: c.lng, min: m.getMinZoom() }; });
    // Haritanın kendisine düşen, en geniş boş dikey aralığın ortası
    const spot = await page.evaluate(() => {
      const map = document.querySelector('.leaflet-container');
      const free = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && map.contains(e) && !e.closest('.leaflet-control, .leaflet-marker-icon, button, a'); };
      const x = Math.round(innerWidth * 0.42);
      let best = null; let run = null;
      for (let y = 0; y < innerHeight; y += 8) {
        if (free(x, y) && free(x - 70, y) && free(x + 70, y)) { run = run || { a: y }; run.b = y; if (!best || run.b - run.a > best.b - best.a) best = { ...run }; } else run = null;
      }
      return best && { x, y: Math.round((best.a + best.b) / 2), h: best.b - best.a };
    });
    if (!spot || spot.h < 120) throw new Error('Haritada iki parmak sığacak boş yer yok (en geniş boşluk ' + (spot ? spot.h : 0) + 'px)');
    const pinch = async (from, to) => {
      const pts = (d) => [{ x: spot.x, y: spot.y - d / 2, id: 0 }, { x: spot.x, y: spot.y + d / 2, id: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(from) });
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(from + ((to - from) * i) / 12) }); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(1300);
    };
    const span = Math.min(spot.h - 10, 160);
    const v0 = await view();
    await pinch(span, 30);
    const v1 = await view();
    if (v1.z > v0.z - 0.5) throw new Error(`İki parmakla küçültme olmadı (zum ${v0.z.toFixed(2)} → ${v1.z.toFixed(2)})`);
    for (let i = 0; i < 4; i++) await pinch(span, 30);
    const v2 = await view();
    if (v2.z > v2.min + 0.6) throw new Error(`Art arda küçültünce en uzağa inmiyor (zum ${v2.z.toFixed(2)}, en az ${v2.min})`);
    await page.waitForTimeout(1500);
    const v3 = await view();
    if (Math.abs(v3.z - v2.z) > 0.3) throw new Error(`Küçültme bitince harita kendiliğinden geri yaklaştı (${v2.z.toFixed(2)} → ${v3.z.toFixed(2)})`);
    const km = Math.hypot((v3.lat - v2.lat) * 111, (v3.lng - v2.lng) * 84);
    if (km > 1.5) throw new Error(`Küçültme bitince harita ${km.toFixed(1)} km kaydı`);
    await pinch(30, span);
    const v4 = await view();
    if (v4.z < v3.z + 0.5) throw new Error(`İki parmakla büyütme olmadı (zum ${v3.z.toFixed(2)} → ${v4.z.toFixed(2)})`);
  });

  await ctx.close();

  // Çevrimdışı: uygulama bir kez açıldıysa internet yokken yenilenince de açılmalı.
  // Ayrı sayfada: dokunma için açılan CDP oturumu varken setOffline sayfaya tam geçmiyor (navigator.onLine true kalıyor).
  const offCtx = await browser.newContext({ ...devices['iPhone 13'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await offCtx.addInitScript(() => { localStorage.setItem('catstanbul.welcomed', '1'); localStorage.setItem('keddy.introEye', '1'); });
  const offPage = await offCtx.newPage();
  watch(offPage, 'çevrimdışı');
  await step(offPage, 'Çevrimdışı: internet yokken yenilenince uygulama açılıyor', async () => {
    const page = offPage;
    const ctx = offCtx;
    await page.goto(site, { waitUntil: 'networkidle', timeout: 45000 });
    await page.getByText('Hesap açmadan göz at').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2000);
    let active = false;
    for (let i = 0; i < 40 && !active; i++) {
      active = await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
      if (!active) await page.waitForTimeout(1000);
    }
    if (!active) throw new Error('Uygulamanın çevrimdışı parçası (service worker) 40 sn içinde kurulmadı');
    // İlk açılışta kurulan service worker sayfayı ancak sonraki açılışta üstlenir; gerçek kullanıcı da ikinci kez gelir.
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.reload().catch(() => undefined);
    const t0 = Date.now();
    await page.locator('.screen').first().waitFor({ timeout: 20000 }).catch(() => undefined);
    const openMs = Date.now() - t0;
    if (openMs > 6000) warnings.push(`Çevrimdışı açılış ${Math.round(openMs / 1000)} sn sürdü`);
    const banner = await page.getByText('Çevrimdışısın', { exact: false }).first().waitFor({ timeout: 6000 }).then(() => true, () => false);
    const r = await page.evaluate(() => ({ screen: !!document.querySelector('.screen'), text: document.body.innerText, sw: !!navigator.serviceWorker.controller, url: location.href })).catch((e) => ({ screen: false, text: '', sw: '?', url: String(e.message).slice(0, 80) }));
    await ctx.setOffline(false);
    if (!r.screen) throw new Error(`Çevrimdışı yenileyince uygulama 20 sn içinde açılmadı (sw ${r.sw}, ${r.url}, ekranda: ${r.text.slice(0, 60).replace(/\s+/g, ' ')})`);
    if (!banner) throw new Error('Çevrimdışı uyarısı görünmüyor');
  });
  await offCtx.close();

  await feelSteps({ browser, devices, site, step, watch, warnings });
}

/** Yavaşlatılmış telefonda haritanın ve kedi kartının hissi: süreler ölçülür, sınır aşılırsa kırmızı. */
async function feelSteps({ browser, devices, site, step, watch, warnings }) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', geolocation: { latitude: 41.0256, longitude: 28.9744 }, permissions: ['geolocation'] });
  await ctx.addInitScript(installMapFinder);
  await ctx.addInitScript(() => { localStorage.setItem('catstanbul.welcomed', '1'); localStorage.setItem('keddy.introEye', '1'); });
  const page = await ctx.newPage();
  watch(page, 'yavaş telefon');
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const view = () => page.evaluate(() => { const m = window.__keddyMap(); const b = m.getBounds(); const c = m.getCenter(); return { z: m.getZoom(), lat: c.lat, lng: c.lng, km: (b.getEast() - b.getWest()) * 84 }; });
  const s = (ms) => (ms / 1000).toFixed(1) + ' sn';
  let first = null;

  await step(page, `Yavaş telefon: harita ${s(FEEL.firstDrawMs)} içinde tam çiziliyor`, async () => {
    await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByText('Hesap açmadan göz at').click({ timeout: 60000 }).catch(() => undefined);
    const t0 = Date.now();
    await page.waitForFunction(() => { try { return !!window.__keddyMap(); } catch { return false; } }, null, { timeout: 60000, polling: 100 });
    // Vektör harita (MapLibre) Leaflet'in bir katmanı: karolarının hepsi gelip kedi işaretleri konunca tam çizilmiş sayılır.
    await page.waitForFunction(() => {
      const m = window.__keddyMap();
      const gl = Object.values(m._layers).map((l) => l.getMaplibreMap && l.getMaplibreMap()).find(Boolean);
      return !!gl && gl.loaded() && gl.areTilesLoaded() && document.querySelectorAll('.cat-pin').length > 0;
    }, null, { timeout: 60000, polling: 200 });
    const ms = Date.now() - t0;
    first = await view();
    if (ms > FEEL.firstDrawMs) throw new Error(`Harita ${s(ms)} sonra çizildi (sınır ${s(FEEL.firstDrawMs)})`);
    if (ms > FEEL.firstDrawMs * 0.65) warnings.push(`[yavaş telefon] harita ${s(ms)} sonra çizildi`);
  });

  await step(page, `Yavaş telefon: en uzak zumda en az ${FEEL.minViewKm} km genişlik görünüyor`, async () => {
    const minus = page.getByRole('button', { name: 'Uzaklaştır' });
    for (let i = 0; i < 10; i++) { await minus.click(); await page.waitForTimeout(450); }
    await page.waitForTimeout(2000);
    const v = await view();
    if (v.km < FEEL.minViewKm) throw new Error(`En uzak zumda yalnız ${Math.round(v.km)} km genişlik görünüyor (zum ${v.z.toFixed(1)}; İstanbul ~165 km, sınır ${FEEL.minViewKm} km)`);
  });

  await step(page, `Yavaş telefon: kedi işaretine dokununca kart ${s(FEEL.sheetMs)}, fotoğraf ve yorumlar ${s(FEEL.sheetPhotoMs)} içinde geliyor`, async () => {
    await page.evaluate(() => window.__keddyMap().setView([41.0256, 28.9744], 15, { animate: false }));
    await page.waitForTimeout(2500);
    const pin = page.locator('.cat-pin').first();
    await pin.waitFor({ timeout: 20000 });
    const box = await pin.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const covered = await page.evaluate(([px, py]) => { const e = document.elementFromPoint(px, py); return !(e && e.closest('.cat-pin')); }, [x, y]);
    if (covered) throw new Error('Kedi işaretinin üstünde başka bir şey var, dokunulamıyor');
    const t0 = Date.now();
    await page.touchscreen.tap(x, y);
    const at = {};
    await page.locator('section.sheet .cat-title').first().waitFor({ timeout: 30000 });
    at.sheet = Date.now() - t0;
    await Promise.all([
      page.waitForFunction(() => {
        const b = document.querySelector('section.sheet .sheet-photo-btn');
        const u = b && (b.style.backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1];
        if (!u) return false;
        if (u.startsWith('blob:') || u.startsWith('data:')) return true;
        const e = performance.getEntriesByName(new URL(u, location.href).href);
        return e.length > 0 && e[0].responseEnd > 0;
      }, null, { timeout: 30000, polling: 100 }).then(() => { at.photo = Date.now() - t0; }, () => { at.photo = Infinity; }),
      page.waitForFunction(() => { const c = document.querySelector('section.sheet .comments-panel'); return !!c && (!!c.querySelector('.ig-row') || /Henüz|İlk yorum/.test(c.innerText)); }, null, { timeout: 30000, polling: 100 })
        .then(() => { at.comments = Date.now() - t0; }, () => { at.comments = Infinity; }),
    ]);
    const bad = [];
    if (at.sheet > FEEL.sheetMs) bad.push(`kart ${s(at.sheet)}`);
    if (at.photo > FEEL.sheetPhotoMs) bad.push(at.photo === Infinity ? 'fotoğraf 30 sn içinde gelmedi' : `fotoğraf ${s(at.photo)}`);
    if (at.comments > FEEL.sheetCommentsMs) bad.push(at.comments === Infinity ? 'yorumlar 30 sn içinde gelmedi' : `yorumlar ${s(at.comments)}`);
    if (bad.length) throw new Error('Yavaş: ' + bad.join(', '));
  });

  await step(page, `Yavaş telefon: "Kartı aç" (kedinin kartı) ${s(FEEL.catPageMs)} içinde fotoğrafıyla açılıyor`, async () => {
    const { rows, error } = await supabaseGet(page, 'cats_public?select=id,photo_path&limit=30');
    const id = rows && (rows.find((c) => c.photo_path) || {}).id;
    if (!id) throw new Error('Fotoğraflı kedi bulunamadı: ' + (error || 'liste boş'));
    const t0 = Date.now();
    await page.evaluate((i) => { location.hash = '#/cat/' + i; }, id);
    await page.locator('.cat-page').first().waitFor({ timeout: 30000 });
    await page.waitForFunction(() => [...document.querySelectorAll('.cat-page img')].some((i) => i.complete && i.naturalWidth > 150), null, { timeout: 30000, polling: 100 })
      .catch(() => { throw new Error('Kartın fotoğrafı 30 sn içinde gelmedi'); });
    const ms = Date.now() - t0;
    if (ms > FEEL.catPageMs) throw new Error(`Kedinin kartı ${s(ms)} sonra açıldı (sınır ${s(FEEL.catPageMs)})`);
  });

  await step(page, `Yavaş telefon: sekmeler arası geçiş ${s(FEEL.tabMs)} içinde (ikinci ziyaret)`, async () => {
    await page.evaluate(() => { location.hash = '#/map'; });
    await page.waitForTimeout(2500);
    const tab = (n) => page.locator('.k-tabbar-wrap a').filter({ hasText: new RegExp('^\\s*' + n + '\\s*$') }).first();
    const names = ['Keşfet', 'Koleksiyon', 'Profil', 'Harita'];
    for (const n of names) { await tab(n).click(); await page.waitForTimeout(1500); } // ilk ziyaretler
    const slow = [];
    const measure = async (n) => {
      // Süre sayfanın içinden ölçülür: dokunuşun zaman damgasından ekranın değişip iki kare çizilmesine.
      // (Playwright'ın tıklama süresi, düğmenin "durgun" olmasını beklediği için şişiyor.)
      await page.evaluate((isMap) => {
        window.__tabMs = null;
        window.__tabBoxMs = null;
        const onMap = () => /^#\/(map)?$|^$/.test(location.hash.replace(/\/cat-.*/, ''));
        const box = () => { const c = document.querySelector('.leaflet-container'); return !!c && c.getBoundingClientRect().width > 0; };
        const done = () => (isMap ? onMap() && box() && document.querySelectorAll('.cat-pin').length > 0 : !onMap() && ((document.querySelector('.screen') || {}).innerText || '').length > 20);
        document.addEventListener('pointerdown', (e) => {
          const ts = e.timeStamp;
          const chk = () => {
            if (isMap && window.__tabBoxMs === null && onMap() && box()) window.__tabBoxMs = Math.round(performance.now() - ts);
            if (done()) requestAnimationFrame(() => requestAnimationFrame(() => { window.__tabMs = Math.round(performance.now() - ts); }));
            else requestAnimationFrame(chk);
          };
          requestAnimationFrame(chk);
        }, { capture: true, once: true });
      }, n === 'Harita');
      // Bu makinede harita yazılımla (swiftshader) çiziliyor: 4 kat yavaşlatma, telefonda ekran kartının yaptığı
      // çizimi de 4 kat yavaşlatıp Harita'ya dönüşü 3-4 sn gösteriyordu (28 Aralık; normal hızda 0,5 sn).
      // Bu yüzden Harita'ya dönüş yavaşlatmasız ölçülür.
      if (n === 'Harita') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await tab(n).click();
      await page.waitForFunction(() => window.__tabMs !== null, null, { timeout: 20000, polling: 50 });
      if (n === 'Harita') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      return page.evaluate(() => ({ ms: window.__tabMs, box: window.__tabBoxMs }));
    };
    const tooSlow = (n, r) => (n === 'Harita' ? r.box > FEEL.tabMs || r.ms > FEEL.tabPinsMs : r.ms > FEEL.tabMs);
    for (const n of names) {
      let r = await measure(n);
      if (tooSlow(n, r)) {
        // Tam turda aynı makinede başka sayfalar da çalışıyor; tek seferlik bir takılmayı elemek için bir kez daha ölç
        // (29 Aralık: Harita'ya dönüş tam turda 3-7 sn, tek başına 0,6 sn). Gerçek yavaşlık ikinci ölçümde de görünür.
        await page.waitForTimeout(1200);
        await tab(n === 'Keşfet' ? 'Profil' : 'Keşfet').click();
        await page.waitForTimeout(1500);
        const again = await measure(n);
        if (again.ms < r.ms) r = again;
      }
      const { ms, box } = r;
      if (n === 'Harita') {
        if (box > FEEL.tabMs) slow.push(`Harita ${s(box)}`);
        if (ms > FEEL.tabPinsMs) slow.push(`Harita'da kedi işaretleri ${s(ms)}`);
      } else if (ms > FEEL.tabMs) slow.push(`${n} ${s(ms)}`);
      await page.waitForTimeout(1200);
    }
    if (slow.length) throw new Error('Yavaş sekmeler: ' + slow.join(', '));
  });

  await step(page, `Kedi fotoğrafları küçük kartta ${FEEL.smallPhotoKb} KB'tan büyük inmiyor, sitenin fotoğrafları önbelleğe alınıyor`, async () => {
    const { rows } = await supabaseGet(page, 'cats_public?select=photo_path&limit=30');
    const paths = (rows || []).map((c) => c.photo_path).filter(Boolean).slice(0, 5);
    if (!paths.length) throw new Error('Fotoğraflı kedi bulunamadı');
    const r = await page.evaluate(async (ps) => {
      const src = [...document.scripts].map((x) => x.src).find((x) => /index-.*\.js/.test(x));
      const js = await (await fetch(src)).text();
      const url = js.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0];
      // Uygulamanın kartta kullandığı adres (store.photoUrl) nasılsa öyle: uygulama küçük boy isterse adres değişir.
      const shown = [...document.querySelectorAll('img, [style*="background-image"]')].map((e) => e.src || (e.style.backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1]).filter((u) => u && u.includes('/storage/v1/'));
      // Ekranda fotoğraf yoksa uygulamanın küçük kartta istediği adres: "<ad>-k.jpg" → "<ad>-k-s.jpg" (src/lib/smallPhoto.ts).
      const targets = shown.length ? shown : ps.map((p) => `${url}/storage/v1/object/public/cat-photos/${p.replace(/-k\.jpg$/, '-k-s.jpg')}`);
      const sizes = [];
      for (const u of targets.slice(0, 5)) { const b = await (await fetch(u, { cache: 'no-store' })).blob(); sizes.push(Math.round(b.size / 1024)); }
      const site = await fetch('/photos/galata-karakoy.webp', { cache: 'no-store' });
      return { sizes, siteCache: site.headers.get('cache-control') || '' };
    }, paths);
    const bad = [];
    const big = r.sizes.filter((k) => k > FEEL.smallPhotoKb);
    if (big.length) bad.push(`kedi fotoğrafları tam boy iniyor (${r.sizes.join(', ')} KB; 25 kedilik koleksiyon ≈ ${Math.round((r.sizes.reduce((a, b) => a + b, 0) / r.sizes.length) * 25 / 1024 * 10) / 10} MB)`);
    if (!/max-age=\d{4,}/.test(r.siteCache)) bad.push(`sitenin fotoğraflarında önbellek süresi yok ("${r.siteCache}"), her girişte yeniden iniyor`);
    if (bad.length) throw new Error(bad.join('; '));
  });

  await step(page, 'Haritadayken Harita sekmesine basınca harita ilk açılış görünümüne dönüyor', async () => {
    if (!first) throw new Error('İlk görünüm ölçülemedi');
    await page.evaluate(() => { location.hash = '#/map'; });
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__keddyMap().setView([41.08, 29.05], 13, { animate: false }));
    await page.waitForTimeout(1200);
    await page.locator('.k-tabbar-wrap a').filter({ hasText: /^\s*Harita\s*$/ }).first().click();
    await page.waitForTimeout(2500);
    const v = await view();
    const km = Math.hypot((v.lat - first.lat) * 111, (v.lng - first.lng) * 84);
    if (Math.abs(v.z - first.z) > 0.6 || km > 0.6) throw new Error(`Dönmüyor: zum ${v.z.toFixed(1)} (ilk ${first.z.toFixed(1)}), ilk açılış yerine ${km.toFixed(1)} km uzakta kalıyor`);
  });
  await ctx.close();
}

module.exports = { phoneSteps, feelSteps };
