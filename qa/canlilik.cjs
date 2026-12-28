// "Canlılık" özellikleri: vapurlu ve ışıklı harita, haftalık özet, özel gün görevleri, "Şimdi İstanbul'da" satırı.
// Bunlar hesabın kendi görmelerine ve güne bağlı. Canlıya kayıt eklememek için sunucunun "görmelerim" ve "son hareket"
// yanıtları yalnızca bu tarayıcıda taklit edilir; kedi ve fotoğrafı canlıdaki gerçek kedidir.
const fs = require('fs');
const { installMapFinder, supabaseGet } = require('./ortak.cjs');

const HOUR = 3600_000;
const RECENT = /\/rest\/v1\/rpc\/recent_activity/;
/** Yayındaki sürüm bu özellikleri içeriyor mu? (Haritadaki yuvarlak seviye düğmesi aynı yüklemeyle geldi.) */
const hasLiveFeatures = (page) => page.locator('.hud-level').isVisible();

async function setMapView(page, center, zoom) {
  await page.evaluate(([c, z]) => window.__keddyMap().setView(c, z, { animate: false }), [center, zoom]);
}

async function liveFeatureSteps({ browser, contextOptions, site, step, skip, watch, dismissWelcome }) {
  const ctx = await browser.newContext(contextOptions);
  await ctx.addInitScript(installMapFinder);
  // Karşılama ekranı ana testte denendi. Burada geç açılıp tıklamaları kapatabiliyor (24 Aralık, iki kez), o yüzden baştan geç.
  await ctx.addInitScript(() => localStorage.setItem('catstanbul.welcomed', '1'));
  const page = await ctx.newPage();
  watch(page, 'canlılık');
  let cat = null;
  let ready = false;
  const go = async (route) => {
    await page.evaluate(() => { location.hash = '#/privacy'; });
    await page.waitForTimeout(150);
    await page.evaluate((r) => { location.hash = r; }, '#' + route);
    await page.waitForTimeout(600);
  };
  const need = () => { if (!ready) skip('canlıda bu özelliklerin sürümü henüz yüklü değil'); };

  page.on('response', async (r) => {
    if (cat || r.request().method() !== 'GET' || !/\/rest\/v1\/cats_public/.test(r.url()) || !r.ok()) return;
    const rows = await r.json().catch(() => []);
    cat = (Array.isArray(rows) && rows.find((c) => c.photo_path && c.area)) || cat;
  });

  await step(page, 'Canlı harita: vapurlar suda ilerliyor, akşam ışığı yazıları karartmıyor', async () => {
    await page.goto(site, { waitUntil: 'networkidle', timeout: 45000 });
    await page.getByText('Hesap açmadan göz at').click();
    await page.locator('.k-tabbar-wrap').waitFor({ timeout: 15000 });
    await dismissWelcome(page);
    ready = await hasLiveFeatures(page);
    need();
    await page.waitForFunction(() => {
      let gl = null;
      window.__keddyMap()?.eachLayer((l) => { if (l.getMaplibreMap) gl = l.getMaplibreMap(); });
      return gl && gl.getLayer('daylight');
    }, null, { timeout: 20000 }).catch(() => { throw new Error('Haritada gün ışığı katmanı yok'); });
    // Harita önce yazısız bir taslakla açılır, yazılar ayrıntı katmanlarıyla birkaç saniye sonra gelir (PR 87).
    await page.waitForFunction(() => {
      let gl = null;
      window.__keddyMap()?.eachLayer((l) => { if (l.getMaplibreMap) gl = l.getMaplibreMap(); });
      return gl && gl.getLayer('street-name');
    }, null, { timeout: 20000 }).catch(() => { throw new Error('Harita yazıları 20 sn içinde gelmedi'); });
    const opacity = await page.evaluate(() => {
      let gl = null;
      window.__keddyMap().eachLayer((l) => { if (l.getMaplibreMap) gl = l.getMaplibreMap(); });
      const ids = gl.getStyle().layers.map((l) => l.id);
      if (ids.indexOf('daylight') > ids.indexOf('street-name')) return 'yazıların üstünde';
      return gl.getPaintProperty('daylight', 'background-opacity');
    });
    if (typeof opacity !== 'number' || opacity > 0.25) throw new Error('Gün ışığı katmanı haritayı fazla karartıyor: ' + opacity);

    await setMapView(page, [41.01, 28.995], 13);
    const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }));
    const boats = page.locator('.ferry-pin');
    await page.waitForTimeout(500);
    const count = await boats.count();
    if (hour < 6 || hour >= 23) {
      if (count) throw new Error('Vapurlar gece de görünüyor');
      return;
    }
    if (count !== 2) throw new Error(`Haritada ${count} vapur var (2 bekleniyor)`);
    const at = () => page.evaluate(() => [...document.querySelectorAll('.ferry-pin')].map((b) => b.style.transform).join());
    const first = await at();
    // İkisi de iskelede bekliyor olabilir (25 sn).
    await page.waitForFunction((f) => [...document.querySelectorAll('.ferry-pin')].map((b) => b.style.transform).join() !== f, first, { timeout: 40000 })
      .catch(() => { throw new Error('Vapurlar yerinden kıpırdamıyor'); });
  });

  await step(page, 'Haftalık özet: fotoğraf yokken boş ekran düzgün, kart Keşfet’te görünmüyor', async () => {
    need();
    await go('/explore');
    if (await page.locator('.week-card').count()) throw new Error('Hiç fotoğrafı olmayan hesapta haftalık özet kartı var');
    await go('/wrapped/week');
    await page.getByRole('radio', { name: 'Bu hafta', checked: true }).waitFor({ timeout: 5000 });
    await page.getByText('Bu dönemde henüz kedi yok').waitFor({ timeout: 5000 });
  });

  // Bundan sonrası: bu hesap dün ve gelecek yılın Dünya Kediler Günü'nde bir kedi görmüş gibi.
  const nextYear = new Date().getFullYear() + 1;
  const catDay = new Date(`${nextYear}-02-17T12:00:00+03:00`);
  await step(page, 'Haftalık özet: haftanın fotoğrafı görünüyor, paylaşım görseli hazırlanıyor', async () => {
    need();
    if (!cat) skip('canlıda fotoğraflı kedi yok');
    const row = (n, at) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, cat_id: cat.id, user_id: '00000000-0000-4000-8000-000000000000', lat: cat.lat, lng: cat.lng, photo_path: cat.photo_path, created_at: at.toISOString(), moment: null, district: null });
    await page.route(/\/rest\/v1\/sightings\?/, (route) => (route.request().method() === 'GET' && /user_id=eq/.test(route.request().url())
      ? route.fulfill({ json: [row(1, new Date(Date.now() - 26 * HOUR)), row(2, catDay)] })
      : route.fallback()));
    await page.route(RECENT, (route) => route.fulfill({ json: [{ cat_id: cat.id, bucket: 'soon' }] }));
    await page.evaluate(() => { location.hash = '#/explore'; });
    await page.reload({ waitUntil: 'networkidle' });
    const card = page.locator('.week-card');
    await card.waitFor({ timeout: 15000 });
    await card.click();
    await page.waitForURL(/#\/wrapped\/week/, { timeout: 5000 });
    await page.locator('.wr-stage').click({ position: { x: 300, y: 200 } });
    const shot = page.locator('.week-shot').first();
    await shot.waitFor({ timeout: 5000 });
    await page.waitForFunction(() => /url\(/.test(document.querySelector('.week-shot')?.style.backgroundImage || ''), null, { timeout: 15000 })
      .catch(() => { throw new Error('Haftalık özetteki kedi fotoğrafı yüklenmedi'); });
    if (!(await shot.innerText()).includes(cat.name)) throw new Error('Özet fotoğrafında kedinin adı yok');
    const text = await page.locator('.wrapped').innerText();
    if (/undefined|NaN|\{\w+\}/.test(text)) throw new Error('Özette bozuk metin');
    const share = page.locator('.wr-actions .btn-primary');
    for (let i = 0; i < 12 && !(await share.isVisible()); i++) {
      await page.locator('.wr-stage').click({ position: { x: 300, y: 200 } });
      await page.waitForTimeout(400);
    }
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }).catch(() => { throw new Error('Paylaş düğmesi görsel üretmedi'); }),
      share.click({ timeout: 5000 }),
    ]);
    // Dosya adına bakılmaz: görüntüsüz Chromium Türkçe harfli adları "download" diye bildiriyor.
    const png = fs.readFileSync(await file.path());
    if (png.toString('latin1', 1, 4) !== 'PNG' || png.length < 50_000) throw new Error(`Paylaşım görseli boş ya da bozuk (${png.length} bayt)`);
  });

  await step(page, 'Şimdi İstanbul’da: satır kediyi söylüyor, dokununca haritada açılıyor', async () => {
    need();
    if (!cat) skip('canlıda fotoğraflı kedi yok');
    await go('/explore');
    const line = page.locator('.live-line');
    await line.waitFor({ timeout: 10000 });
    const text = await line.innerText();
    if (!text.includes(cat.name) || /undefined|\{\w+\}/.test(text)) throw new Error('Satırda beklenmedik metin: ' + text);
    await line.click();
    await page.waitForURL(new RegExp('#/map/cat-' + cat.id), { timeout: 5000 });
    await page.locator('section.sheet .cat-title').filter({ hasText: cat.name }).waitFor({ timeout: 10000 });
  });

  await step(page, 'Şimdi İstanbul’da sunucuda da açık (0018)', async () => {
    need();
    await page.unroute(RECENT); // taklit yanıtı değil, gerçek sunucuyu sor
    const { error, rows } = await supabaseGet(page, 'rpc/recent_activity?p_limit=5');
    if (error) throw new Error('Son hareket kuralı veritabanında yok: ' + error);
    const extra = rows.flatMap((r) => Object.keys(r)).find((k) => !['cat_id', 'bucket'].includes(k));
    if (extra) throw new Error('Sunucu gereğinden fazla bilgi veriyor: ' + extra);
  });

  await step(page, 'Özel gün görevi: hafta sonu var, hafta içi yok, Dünya Kediler Günü’nde pul kazanılıyor', async () => {
    need();
    const tuesday = new Date(`${nextYear}-01-11T12:00:00+03:00`);
    while (tuesday.getUTCDay() !== 2) tuesday.setUTCDate(tuesday.getUTCDate() + 1);
    const saturday = new Date(tuesday.getTime() + 4 * 24 * HOUR);
    // Saat haritadayken değiştirilirse haritanın eski zamanlayıcıları durdurulamıyor; önce haritadan çık.
    await go('/tasks');
    const questOn = async (date) => {
      await page.clock.setFixedTime(date);
      await go('/tasks');
      await page.locator('.task-list').waitFor({ timeout: 8000 });
      // PR 66'dan beri "Haftanın semti" görevi her gün var; yalnız özel gün görevlerine bak.
      const texts = (await page.locator('.ev-now').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '));
      const special = texts.filter((x) => !/Haftanın semti/.test(x));
      return special.length ? special.join(' | ') : null;
    };
    try {
      const weekday = await questOn(tuesday);
      if (weekday) throw new Error('Hafta içi sıradan günde özel görev var: ' + weekday);
      const weekend = await questOn(saturday);
      if (!/Hafta sonu görevi/i.test(weekend || '')) throw new Error('Cumartesi hafta sonu görevi yok: ' + weekend);
      if (/undefined|\{\w+\}/.test(weekend)) throw new Error('Görevde bozuk metin: ' + weekend);
      if (cat) {
        const special = await questOn(catDay);
        if (!/Dünya Kediler Günü/i.test(special || '') || !/Hatıra pulu senin oldu/.test(special)) throw new Error('Kediler Günü’nde kedi gören hesap pul kazanmadı: ' + special);
      }
    } finally {
      await page.clock.setFixedTime(new Date());
    }
  });

  await ctx.close();
}

module.exports = { liveFeatureSteps };
