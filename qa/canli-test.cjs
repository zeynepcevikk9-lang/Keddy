// Keddy canlı site testi: gerçek bir kullanıcı gibi tarayıcıda gezer, dokunur, yazar.
// Kullanım: node qa/canli-test.cjs [--out <klasör>] [--comment]
//  --comment : test hesabıyla bir yorum yazar ve hemen siler (yalnız yeni yüklemeden sonra).
// Canlı veriye kedi eklemez (kayıt istekleri ayrıca engellenir, bkz. CAT_WRITES); açtığı test hesabını sonunda uygulamadan siler.
// Çıktı: <out>/sonuc.json + hata anlarının ekran görüntüleri.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { installMapFinder, loadTextFilter, mapNamesAt, supabaseGet } = require('./ortak.cjs');
const { staleUpdateCheck } = require('./eski-surum.cjs');
const { liveFeatureSteps } = require('./canlilik.cjs');
const { phoneSteps } = require('./telefon.cjs');

const SITE = process.env.KEDDY_URL || 'https://keddy.com.tr/';
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : '/tmp/keddy-qa';
const DO_COMMENT = args.includes('--comment');
fs.mkdirSync(OUT, { recursive: true });

const GALATA = { latitude: 41.0256, longitude: 28.9741 };
/** Merkez dışından örnek noktalar. Bu ilçelerde zum 13-14'te en az MIN_MAP_NAMES ad beklenir
 *  (23 Aralık ölçümü: yazıların kaybolduğu sürümde 1-3, düzeltilmiş sürümde 10 ve üstü). */
const OUTER_DISTRICTS = {
  Küçükçekmece: [41.0, 28.78],
  Esenyurt: [41.034, 28.68],
  Kartal: [40.93, 29.17],
  Pendik: [40.89, 29.26],
  Sancaktepe: [41.0, 29.23],
  Sultangazi: [41.1, 28.87],
};
const MIN_MAP_NAMES = 5;
const results = [];
const consoleErrors = [];
const warnings = []; // üçüncü taraf (Photon arama servisi vb.) ara sıra hata verir; uygulama bunu tolere ediyorsa sorun sayılmaz
const THIRD_PARTY = [/photon\.komoot\.io/, /tiles\.openfreemap|openmaptiles/i]; // karolar gelmezse "Harita yazıları" adımı zaten kalır
let shot = 0;

// Gürültü: üçüncü taraf kaynaklarda bilinen, uygulamayı bozmayan mesajlar.
const IGNORE = [/logout\?scope=local/, /favicon/i, /ERR_BLOCKED_BY_CLIENT/i];

function watch(page, label) {
  page.on('console', async (m) => {
    if (m.type() !== 'error') return;
    let txt = m.text();
    // Harita kütüphanesi bir karo isteği düşünce hatayı nesne olarak yazıyor; konsolda yalnız küçültülmüş sınıf adı
    // ("Me") görünüyor (1 Ocak 11:13 UTC). Asıl mesajı (AJAXError: … adres) nesneden oku ki kimin hatası olduğu belli olsun.
    if (/^[A-Za-z_$][\w$]{0,3}$/.test(txt)) {
      const real = await m.args()[0]?.evaluate((e) => (e && (e.message || e.toString())) || '').catch(() => '');
      if (real) txt = `${txt}: ${real}`;
    }
    if (IGNORE.some((r) => r.test(txt))) return;
    if (/^Failed to load resource/.test(txt)) return; // URL'li hali aşağıda 'response' ile kaydediliyor
    (THIRD_PARTY.some((r) => r.test(txt)) ? warnings : consoleErrors).push(`[${label}] ${txt.slice(0, 300)}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`[${label}] SAYFA HATASI: ${String(e.message).slice(0, 300)}`));
  page.on('response', (r) => {
    const u = r.url();
    if (r.status() >= 400 && /keddy\.com\.tr|pointcraft|supabase/.test(u) && !IGNORE.some((x) => x.test(u))) consoleErrors.push(`[${label}] HTTP ${r.status()} ${r.request().method()} ${u.slice(0, 160)}`);
  });
}

/** Adımı atlar (ör. canlıdaki sürümde henüz olmayan bir özellik): geçti sayılmaz, raporda nedeniyle görünür. */
class Skipped extends Error {}
const skip = (why) => { throw new Skipped(why); };

async function step(page, name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
  } catch (e) {
    if (e instanceof Skipped) {
      results.push({ name, ok: true, skipped: e.message, ms: Date.now() - t0 });
      return;
    }
    const file = path.join(OUT, `hata-${String(++shot).padStart(2, '0')}.png`);
    try { await page.screenshot({ path: file }); } catch {}
    results.push({ name, ok: false, ms: Date.now() - t0, error: String(e.message || e).split('\n')[0].slice(0, 300), screenshot: file });
  }
}

const human = (page) => page.waitForTimeout(400 + Math.random() * 500);
const nav = (page, label) => page.locator('.k-tabbar-wrap a').filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') }).first();

/** Üstteki TR / EN menüsünden dili değiştirir. Canlıda henüz eski sürüm varsa eski düğmeleri kullanır. */
async function dil(page, name) {
  const btn = page.locator('.langmenu-btn').filter({ visible: true }).first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
    await page.getByRole('menuitemradio', { name }).click();
    return;
  }
  const gate = page.locator('.gate-langs button', { hasText: name === 'English' ? 'EN' : 'TR' });
  if (await gate.isVisible().catch(() => false)) return gate.click();
  await nav(page, 'Profil(e)?').click();
  await page.getByRole('button', { name, exact: true }).click();
  await page.goto(SITE + '#/');
}

async function dismissWelcome(page) {
  const start = page.getByRole('button', { name: /^(Başla|Start|Let.s go)$/ });
  if (await start.isVisible().catch(() => false)) { await start.click(); await human(page); }
}

// Kedi kontrolü sahte kamerayla denenir; betik "Kaydet"e hiç basmaz. Yine de canlıya kedi, görme, fotoğraf ya da
// isim yazılamasın diye bu istekler tarayıcıdan çıkmadan kesilir.
const CAT_WRITES = [/\/rest\/v1\/(cats|sightings)(\?|$)/, /\/rest\/v1\/rpc\/(rename_cat|report_cat|report_photo|set_photo_hidden|set_cat_coat)/, /\/storage\/v1\/object\/(?!sign|public|authenticated|list)/];
const blockedWrites = [];
async function guardWrites(ctx) {
  await ctx.route(/\/(rest|storage)\/v1\//, (route) => {
    const r = route.request();
    // Hesap silme, kullanıcının (boş) fotoğraf klasörünü DELETE ile temizler: ona dokunma.
    if (['POST', 'PUT', 'PATCH'].includes(r.method()) && CAT_WRITES.some((x) => x.test(r.url()))) {
      blockedWrites.push(`${r.method()} ${r.url().slice(0, 160)}`);
      return route.abort();
    }
    return route.fallback();
  });
}

/**
 * Kamerayı, sitenin kendi fotoğraflarından birini gösteren sahte bir görüntüyle değiştirir (sayfa yenilenince biter).
 * Uygulama "Yeniden çek" için kamerayı bir süre açık tutar (PR #80), getUserMedia yeniden çağrılmaz:
 * bu yüzden çizim döngüsü her karede o anki fotoğrafı (window.__fakeCamImg) çizer, fotoğraf değişince açık akış da değişir.
 */
async function fakeCamera(page, photo) {
  await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    window.__fakeCamImg = img;
    if (window.__fakeCamInstalled) return;
    window.__fakeCamInstalled = true;
    navigator.mediaDevices.getUserMedia = async () => {
      const first = window.__fakeCamImg;
      const c = document.createElement('canvas');
      c.width = first.naturalWidth;
      c.height = first.naturalHeight;
      const g = c.getContext('2d');
      const stream = c.captureStream(10);
      const track = stream.getVideoTracks()[0];
      const draw = () => {
        g.drawImage(window.__fakeCamImg, 0, 0, c.width, c.height);
        if (track.readyState === 'live') setTimeout(draw, 100);
      };
      draw();
      return stream;
    };
  }, photo);
}

/** Fotoğraf çeker, kontrolün kararını döndürür: 'kedi' | 'emin değil' | 'kedi yok'. */
async function snapAndCheck(page) {
  await page.waitForFunction(() => { const v = document.querySelector('.vf-video'); return v && !v.hidden && v.videoWidth > 0; }, null, { timeout: 20000 });
  await human(page);
  await page.getByRole('button', { name: 'Fotoğraf çek', exact: true }).click();
  const ok = page.getByText('Fotoğrafın kedinin galerisinde de görünür', { exact: false });
  const unsure = page.getByText('Kediyi tam seçemedik');
  const none = page.getByText('Bu fotoğrafta kedi göremedik');
  await ok.or(unsure).or(none).first().waitFor({ timeout: 120000 }); // ekran kartı olmayan makinede tarama ~20 sn
  return (await ok.isVisible()) ? 'kedi' : (await unsure.isVisible()) ? 'emin değil' : 'kedi yok';
}

async function lightboxPhotoLoaded(page) {
  const box = page.locator('.gal-lightbox');
  await box.waitFor({ timeout: 8000 });
  await page.waitForFunction(() => { const i = document.querySelector('.gal-lightbox img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 });
  if (!/\d+ \/ \d+/.test(await box.locator('.gal-count').innerText())) throw new Error('Galeride sayaç yok');
}

async function mapTilesLoaded(page) {
  await page.waitForFunction(() => {
    const c = document.querySelector('.map canvas');
    return !!c && c.width > 100;
  }, null, { timeout: 20000 });
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader'] });
  const user = 'qa' + Date.now().toString(36).slice(-6);
  const password = 'Kd!' + Math.random().toString(36).slice(2, 12) + '9x';
  let registered = false;
  fs.writeFileSync(path.join(OUT, 'test-hesabi.json'), JSON.stringify({ user, password }));

  // ---------- 1) Telefon, konum izni AÇIK, Türkçe ----------
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', geolocation: GALATA, permissions: ['geolocation'] });
  await guardWrites(ctx);
  await ctx.addInitScript(installMapFinder);
  const page = await ctx.newPage();
  watch(page, 'telefon');

  let indexJs = '';
  await step(page, 'Açılış ekranı yükleniyor', async () => {
    const res = await page.goto(SITE, { waitUntil: 'networkidle', timeout: 45000 });
    if (!res || res.status() !== 200) throw new Error('HTTP ' + (res && res.status()));
    indexJs = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /index-.*\.js/.test(s)) || '');
    await page.getByRole('button', { name: 'Hesap oluştur' }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'Giriş yap' }).waitFor();
  });

  await step(page, 'Açılışta dil menüsü çalışıyor', async () => {
    await dil(page, 'English');
    await page.getByRole('button', { name: 'Create account' }).waitFor({ timeout: 5000 });
    await dil(page, 'Türkçe');
    await page.getByRole('button', { name: 'Hesap oluştur' }).waitFor({ timeout: 5000 });
  });

  await step(page, 'Yanlış şifreyle giriş hata gösteriyor', async () => {
    await page.getByRole('button', { name: 'Giriş yap' }).click();
    await human(page);
    const inputs = page.locator('.gate-form input');
    await inputs.nth(0).pressSequentially('yokboylebirikullanici_' + user, { delay: 30 });
    await inputs.nth(1).pressSequentially('yanlisSifre123', { delay: 30 });
    await page.locator('.gate-form button.btn-primary').click();
    await page.locator('.gate-form [role=alert], .gate-form .error').first().waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'Geri' }).click();
    await human(page);
  });

  await step(page, 'Kayıt: yeni test hesabı açılıyor', async () => {
    await page.getByRole('button', { name: 'Hesap oluştur' }).click();
    await human(page);
    const inputs = page.locator('.gate-form input');
    await inputs.nth(0).pressSequentially(user, { delay: 40 });
    await inputs.nth(1).pressSequentially(`${user}@example.com`, { delay: 25 });
    await inputs.nth(2).pressSequentially(password, { delay: 25 });
    await page.waitForTimeout(1500); // kullanıcı adı kontrolü
    const btn = page.locator('.gate-form button.btn-primary');
    await btn.waitFor();
    if (await btn.isDisabled()) throw new Error('Hesabı aç düğmesi pasif kaldı');
    await btn.click();
    await page.locator('.gate').waitFor({ state: 'detached', timeout: 25000 });
    registered = true;
    await dismissWelcome(page);
  });

  await step(page, 'Harita açılıyor ve çiziliyor', async () => {
    await dismissWelcome(page);
    await mapTilesLoaded(page);
    await page.waitForTimeout(2500);
    const pins = await page.locator('.cat-pin').count();
    if (pins === 0) throw new Error('Haritada hiç kedi işareti yok');
  });

  await step(page, 'Haritada yakınlaştır/uzaklaştır', async () => {
    await page.getByRole('button', { name: 'Yakınlaştır' }).click();
    await human(page);
    await page.getByRole('button', { name: 'Uzaklaştır' }).click();
    await human(page);
    // parmakla sürükleme
    const box = await page.locator('.map').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2 + 40, { steps: 8 });
    await page.mouse.up();
  });

  // Haritanın çizilmesi yetmez: merkez dışında, orta uzaklıkta da yer adı görünmeli.
  await step(page, 'Harita yazıları: merkez dışındaki ilçelerde yer adları görünüyor', async () => {
    const poor = [];
    for (const [name, center] of Object.entries(OUTER_DISTRICTS)) {
      for (const zoom of [13, 14]) {
        const names = await mapNamesAt(page, center, zoom);
        if (names.length < MIN_MAP_NAMES) poor.push(`${name} (zum ${zoom}): ${names.length} ad${names.length ? ' [' + names.join(', ') + ']' : ''}`);
        if (names.length < MIN_MAP_NAMES && poor.length === 1) await page.screenshot({ path: path.join(OUT, 'harita-yazisiz.png') });
      }
    }
    if (poor.length) throw new Error(`${poor.length} görünümde ${MIN_MAP_NAMES} addan az yazı var: ${poor.join('; ')}`);
  });

  await step(page, 'Konumuma git (izin açık) beni Galata’da gösteriyor', async () => {
    await page.getByRole('button', { name: 'Konumuma git' }).click();
    await page.locator('.you-marker').waitFor({ timeout: 15000 });
    const err = page.locator('.map-wrap [role=alert], .loc-error');
    if (await err.first().isVisible().catch(() => false)) throw new Error('Konum hatası görünüyor: ' + (await err.first().innerText()));
  });

  await step(page, 'Arama: "Moda" yazınca sonuç çıkıyor ve seçilebiliyor', async () => {
    const box = page.getByRole('combobox').first();
    await box.click();
    await box.pressSequentially('Moda', { delay: 90 });
    const first = page.locator('#msearch-list [role=option]').first();
    await first.waitFor({ timeout: 15000 });
    await first.click();
    await page.locator('.search-pin').first().waitFor({ state: 'attached', timeout: 8000 });
  });

  await step(page, 'Arama: saçma bir kelime "sonuç yok" diyor', async () => {
    const box = page.getByRole('combobox').first();
    await box.fill('');
    await box.pressSequentially('qzxqzxqzx', { delay: 60 });
    await page.getByText('Sonuç yok', { exact: false }).waitFor({ timeout: 15000 });
    await box.fill('');
    await page.keyboard.press('Escape');
  });

  let catName = '';
  await step(page, 'Kedi kartı: bir kediye dokununca kart açılıyor', async () => {
    const tray = page.locator('.nearby-tray button, .nearby-tray a').first();
    if (await tray.isVisible().catch(() => false)) await tray.click();
    else await page.locator('.cat-pin').first().click({ force: true });
    const sheet = page.locator('section.sheet').first();
    await sheet.waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    // Başlıkta isimden sonra "Doğrulandı / Ön keşif" rozeti var; yalnız ismi al.
    catName = (await sheet.locator('.cat-title').first().evaluate((el) => el.firstChild.textContent)).trim();
    const txt = await sheet.innerText();
    if (/undefined|NaN|\{\w+\}/.test(txt)) throw new Error('Kartta bozuk metin: ' + txt.match(/undefined|NaN|\{\w+\}/)[0]);
  });

  await step(page, 'Kedi kartı: Yorumlar bölümü görünüyor', async () => {
    // Yorum varsa başlıkta sayı da yazar: "Yorumlar 3"
    await page.locator('section.sheet').getByRole('heading', { name: /^Yorumlar/ }).waitFor({ timeout: 8000 });
  });

  await step(page, 'Yayındaki yorumlarda küfür ya da açık adres görünmüyor', async () => {
    const textProblem = loadTextFilter();
    await page.waitForTimeout(1000);
    const texts = await page.locator('section.sheet .ig-row .ig-text').allInnerTexts();
    const bad = texts.filter((x) => textProblem(x));
    if (bad.length) throw new Error(`${catName} kartında herkese görünüyor: ${bad.join(' | ')}`);
  });

  await step(page, 'Galeri: karttaki fotoğraf büyüyor ve kapanıyor', async () => {
    await page.locator('section.sheet .sheet-cat-row button').first().click();
    await lightboxPhotoLoaded(page);
    await page.locator('.gal-lightbox').getByRole('button', { name: 'Kapat' }).click();
    await page.locator('.gal-lightbox').waitFor({ state: 'detached', timeout: 5000 });
  });

  await step(page, 'Takip: karttan takip et', async () => {
    const btn = page.locator('section.sheet .follow-btn');
    await btn.scrollIntoViewIfNeeded();
    await btn.filter({ hasText: 'Takip et' }).click();
    await btn.filter({ hasText: 'Takiptesin' }).waitFor({ timeout: 10000 });
  });

  if (DO_COMMENT) {
    await step(page, 'Yorum yaz, gönder, sonra sil', async () => {
      const ta = page.locator('section.sheet textarea').first();
      await ta.scrollIntoViewIfNeeded();
      await ta.click();
      const note = 'Otomatik test notu ' + user;
      await ta.pressSequentially(note, { delay: 35 });
      await page.locator('section.sheet button.ig-send').click();
      const mine = page.locator('section.sheet li').filter({ hasText: note }).last();
      await mine.waitFor({ timeout: 15000 });
      await mine.locator('button.ig-link').filter({ hasText: /^Sil$/ }).first().click();
      await page.getByRole('button', { name: 'Evet, sil' }).click();
      await page.getByText(note).waitFor({ state: 'detached', timeout: 15000 });
    });
  }

  // Küfür canlıya hiç gitmez: gönderme isteği tarayıcıdan çıkmadan kesilir. İstek oluşmuşsa uygulama süzmüyor demektir.
  await step(page, 'Yorum süzgeci: küfür ve açık adres gönderilmiyor, uyarı çıkıyor', async () => {
    const sent = [];
    const catchComment = (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      sent.push(JSON.parse(route.request().postData() || '{}').body);
      return route.abort();
    };
    await page.route(/\/rest\/v1\/comments(\?|$)/, catchComment);
    const ta = page.locator('section.sheet textarea').first();
    await ta.scrollIntoViewIfNeeded();
    const silent = [];
    const before = consoleErrors.length;
    for (const text of ['mal kedi', 's1kt1r git', 'stupid cat', 'Lale Sokak no 12 kapısında']) {
      const n = sent.length;
      await ta.fill(text);
      await page.locator('section.sheet button.ig-send').click();
      await page.waitForTimeout(900);
      const warned = await page.locator('section.sheet .comments-panel').locator('.error, [role=alert]').first().isVisible().catch(() => false);
      if (sent.length === n && !warned) silent.push(text);
      await ta.fill('');
    }
    consoleErrors.splice(before, consoleErrors.length, ...consoleErrors.slice(before).filter((e) => !/rest\/v1\/comments|ERR_FAILED/.test(e)));
    await page.unroute(/\/rest\/v1\/comments(\?|$)/, catchComment);
    if (sent.length) throw new Error('Uygulama bunları yayınlamaya çalıştı (test engelledi): ' + sent.join(' | '));
    if (silent.length) throw new Error('Gönderilmedi ama uyarı da çıkmadı: ' + silent.join(' | '));
  });

  await step(page, 'Yorum süzgeci sunucuda da açık (0017)', async () => {
    const before = consoleErrors.length;
    const { error } = await supabaseGet(page, 'comments_public?select=hidden&limit=1');
    consoleErrors.splice(before, consoleErrors.length, ...consoleErrors.slice(before).filter((e) => !/select=hidden&limit=1/.test(e))); // bu isteği test attı
    if (error) throw new Error('Yorumları gizleyen sunucu kuralı veritabanında yok: ' + error);
  });

  // 24 Aralık: X'e basınca kart kapanmıyor, "Yakınındaki kediler" listesinin içinde kalıyordu ve test bunu görmüyordu.
  // Bu yüzden düğmeye basmak yetmez: kartın sayfadan gittiği ve listenin yalnız kaldığı da ölçülür, iki kez.
  await step(page, 'Kedi kartı X ile gerçekten kapanıyor, listede artık kalmıyor', async () => {
    const card = page.locator('.sheet-cat');
    for (let round = 1; round <= 2; round++) {
      if (round > 1) {
        await page.locator('.nearby-tray .nearby-cat').first().click();
        await page.locator('section.sheet .sheet-cat').first().waitFor({ timeout: 10000 });
        await page.waitForTimeout(800);
      }
      const open = await card.count();
      if (open !== 1) throw new Error(`Kart açıkken sayfada ${open} kart var (1 olmalı)`);
      await page.locator('.sheet-close').click();
      await page.locator('.nearby-tray').waitFor({ timeout: 5000 });
      await page.waitForTimeout(500);
      const left = await card.count();
      if (left) throw new Error(`X'e basıldı ama ${left} kedi kartı ekranda kaldı ("Yakınındaki kediler" ile iç içe)`);
    }
  });

  await step(page, "Harita en uzakta İstanbul'un tamamını gösteriyor", async () => {
    const minus = page.getByRole('button', { name: 'Uzaklaştır' });
    for (let i = 0; i < 12; i++) { await minus.click(); await page.waitForTimeout(350); }
    const v = await page.evaluate(() => { const b = window.__keddyMap().getBounds(); return { w: b.getWest(), e: b.getEast(), s: b.getSouth(), n: b.getNorth() }; });
    if (v.w > 28.0 || v.e < 29.9 || v.s > 40.8 || v.n < 41.58) throw new Error(`En uzakta görünen: boylam ${v.w.toFixed(2)}-${v.e.toFixed(2)}, enlem ${v.s.toFixed(2)}-${v.n.toFixed(2)}; İstanbul sığmıyor`);
  });

  await step(page, 'Harita sekmesine yeniden basınca harita ilk açılış hâline dönüyor', async () => {
    await page.locator('.nearby-tray .nearby-cat').first().click();
    await page.locator('.sheet-cat').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
    await nav(page, 'Harita').click();
    await page.waitForTimeout(1800);
    const cards = await page.locator('.sheet-cat').count();
    const zoom = await page.evaluate(() => window.__keddyMap().getZoom());
    if (cards || zoom < 14) throw new Error(`Kart sayısı ${cards} (0 olmalı), zum ${zoom.toFixed(1)} (en az 14 olmalı)`);
  });

  await step(page, 'Yakınındaki kediler: görmediğim kedinin fotoğrafı değil silüeti görünüyor', async () => {
    const leaked = await page.locator('.nearby-cat.mystery .nearby-photo').evaluateAll((all) => all.filter((e) => getComputedStyle(e).backgroundImage !== 'none').length);
    if (leaked) throw new Error(`${leaked} "?" kedisinin fotoğrafı listede görünüyor`);
  });

  await step(page, 'Keşfet: semtler ve rotalar açılıyor', async () => {
    await nav(page, 'Keşfet').click();
    await page.waitForURL(/#\/explore/, { timeout: 8000 });
    await human(page);
    for (const [tab, href] of [['Semtler', '#/explore/hood/'], ['Rotalar', '#/explore/route/']]) {
      await page.getByRole('tab', { name: tab }).click();
      const link = page.locator(`a[href^="${href}"]`).first();
      await link.waitFor({ timeout: 8000 });
      await link.click();
      await page.waitForURL((u) => u.hash.startsWith(href), { timeout: 8000 });
      await page.waitForTimeout(1500);
      const body = await page.locator('main, body').first().innerText();
      if (body.trim().length < 80) throw new Error(`${tab}: açılan sayfa boş görünüyor`);
      const back = page.locator('a.iconbtn[href^="#/explore"]').first();
      await back.waitFor({ timeout: 8000 });
      await back.click();
      await page.waitForURL(/#\/explore/, { timeout: 8000 });
      await human(page);
    }
  });

  await step(page, 'Keşfet görselleri: bütün kartlarda gerçek fotoğraf var, kırık görsel yok', async () => {
    const cards = [];
    for (const [path, group] of [['#/explore/all/hoods', 'Semtler'], ['#/explore/all/routes', 'Rotalar']]) {
      await page.goto(SITE + path);
      await page.locator('.hood-card, .route-card').first().waitFor({ timeout: 8000 });
      // Görseller görününce yükleniyor: her kartı bir kez ekrana getir.
      for (const card of await page.locator('.route-card, .hood-card').all()) await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      cards.push(...(await page.evaluate((group) =>
        [...document.querySelectorAll('.route-card, .hood-card')].map((c) => {
          const img = c.querySelector('.place-img img');
          return {
            group,
            title: (c.querySelector('.route-card-title, .hood-card-name') || c).textContent.trim(),
            state: !img ? 'çizim' : img.complete && img.naturalWidth === 0 ? 'kırık' : 'foto',
          };
        }), group)));
    }
    if (cards.length < 30) throw new Error(`Keşfet'te yalnız ${cards.length} kart var`);
    const broken = cards.filter((c) => c.state === 'kırık');
    if (broken.length) throw new Error('Yüklenmeyen fotoğraf: ' + broken.map((c) => c.title).join(', '));
    const drawn = cards.filter((c) => c.state === 'çizim');
    if (drawn.length) {
      const by = ['Rotalar', 'Semtler'].map((g) => `${g} ${drawn.filter((c) => c.group === g).length}/${cards.filter((c) => c.group === g).length}`);
      throw new Error(`Fotoğraf yerine çizim gösteren kartlar: ${by.join(', ')} (${drawn.map((c) => c.title).join(', ')})`);
    }
  });

  await step(page, 'Koleksiyon açılıyor', async () => {
    await nav(page, 'Koleksiyon').click();
    await page.waitForURL(/#\/collection/, { timeout: 8000 });
    await page.getByRole('tab', { name: /Kediler/ }).waitFor({ timeout: 8000 });
    // Test hesabının kedisi yok: çıkartma ızgarası yerine boş ekran ve "Yakala" düğmesi görünür.
    await page.locator('.empty-state, .stk-tile').first().waitFor({ timeout: 8000 });
  });

  let catId = '';
  await step(page, 'Takip: kedi, yenilemeden sonra da Takip listesinde', async () => {
    await page.goto(SITE + '#/collection/following');
    await page.reload({ waitUntil: 'networkidle' });
    const row = page.locator('a.follow-row').filter({ hasText: catName });
    await row.waitFor({ timeout: 15000 });
    catId = ((await row.getAttribute('href')) || '').replace(/^#\/(cat\/|map\/cat-)/, '');
    if (!/^[0-9a-f-]{36}$/.test(catId)) throw new Error('Takip satırının bağlantısı beklenmedik: ' + (await row.getAttribute('href')));
  });

  await step(page, 'Galeri: kedi sayfasında açılıyor', async () => {
    await page.goto(SITE + '#/cat/' + catId);
    const panel = page.locator('.gal-panel');
    await panel.waitFor({ timeout: 15000 });
    await panel.locator('.gal-thumb').first().click();
    await lightboxPhotoLoaded(page);
    await page.keyboard.press('Escape');
    await page.locator('.gal-lightbox').waitFor({ state: 'detached', timeout: 5000 });
  });

  await step(page, 'İsim tahtı: isim ve gün hakkı görünüyor, hakkı olmayan değiştiremiyor', async () => {
    const throne = page.locator('.name-throne');
    await throne.waitFor({ timeout: 10000 });
    const name = (await throne.locator('.nt-name').innerText()).trim();
    if (name !== catName) throw new Error(`İsim tahtında "${name}", haritada "${catName}" yazıyor`);
    await throne.getByText('İsim hakkı: 0/6 gün').first().waitFor({ timeout: 5000 });
    await throne.getByText('6 gün daha gör', { exact: false }).waitFor({ timeout: 5000 });
    if (await throne.getByRole('button', { name: 'İsmi değiştir' }).count()) throw new Error('Kediyi hiç görmemiş hesaba "İsmi değiştir" düğmesi çıktı');
    if (/undefined|NaN|\{\w+\}/.test(await throne.innerText())) throw new Error('İsim tahtında bozuk metin');
    await page.goto(SITE + '#/profile');
    await page.locator('.name-stats').getByText('Şu an 0 kedinin ismi senin').waitFor({ timeout: 10000 });
  });

  await step(page, 'Takip: bırakınca listeden çıkıyor', async () => {
    await page.goto(SITE + '#/cat/' + catId);
    const btn = page.locator('.pagebar .follow-btn');
    await btn.filter({ hasText: 'Takiptesin' }).click();
    await btn.filter({ hasText: 'Takip et' }).waitFor({ timeout: 10000 });
    await page.goto(SITE + '#/collection/following');
    await page.getByText('Henüz kimseyi takip etmiyorsun').waitFor({ timeout: 10000 });
  });

  await step(page, 'Kedi kontrolü: kedi fotoğrafı kabul ediliyor', async () => {
    await page.goto(SITE + '#/map');
    await page.waitForTimeout(1000);
    await fakeCamera(page, '/photos/kedi-kirmizi-kapi.webp');
    await nav(page, 'Yakala').click();
    const v = await snapAndCheck(page);
    if (v !== 'kedi') throw new Error('Kedi fotoğrafına verilen karar: ' + v);
    // Sıradaki adım (bu kedi mi / isim ver) açılmalı; hiçbir şey kaydedilmez.
    await page.locator('.catch-screen form.panel, .catch-screen .panel h2').first().waitFor({ timeout: 15000 });
  });

  await step(page, 'Kedi kontrolü: kedisiz fotoğraf durduruluyor', async () => {
    await fakeCamera(page, '/photos/kiz-kulesi.webp');
    await page.getByRole('button', { name: 'Yeniden çek' }).first().click();
    const v = await snapAndCheck(page);
    if (v !== 'kedi yok') throw new Error('Manzara fotoğrafına verilen karar: ' + v);
    if (await page.locator('.catch-screen form.panel').count()) throw new Error('Kedisiz fotoğrafta isim formu açık');
    await page.getByRole('button', { name: 'Fotoğrafta kedi var' }).click();
    await page.getByText('Fotoğrafta gerçekten kedi var mı?').waitFor({ timeout: 5000 });
    if (!(await page.getByRole('button', { name: 'Onayla, devam et' }).isDisabled())) throw new Error('Kutucuk işaretlenmeden onaylanabiliyor');
    await page.locator('.catch-top button').click();
    await page.waitForTimeout(800);
    if (/#\/catch/.test(page.url())) throw new Error('Yakala ekranı kapanmadı');
  });

  await step(page, 'Yardım: numaralar ve yakındaki veterinerler listesi', async () => {
    await page.goto(SITE + '#/help');
    await page.waitForTimeout(1500);
    if (!(await page.locator('.help-call').count())) skip('canlıda henüz eski Yardım ekranı var');
    await page.locator('.vet-list li').first().waitFor({ timeout: 20000 }); // izin verilmiş: liste kendiliğinden gelir
    const href = await page.locator('.vet-main').first().getAttribute('href');
    if (!/google\.[a-z.]+\/maps|maps\.apple/.test(href || '')) throw new Error('Veteriner bağlantısı beklenmedik: ' + href);
    if (/\d{2}\.\d{3}/.test(href)) throw new Error('Veteriner bağlantısında koordinat var: ' + href);
    if (!(await page.locator('a[href="tel:153"]').count())) throw new Error('Yardım sayfasında 153 yok');
  });

  await step(page, 'Dil İngilizce’ye geçiyor (alt menü, harita)', async () => {
    await page.goto(SITE + '#/');
    await page.waitForTimeout(1500);
    await dil(page, 'English');
    await nav(page, 'Explore').waitFor({ timeout: 5000 });
    await nav(page, 'Collection').waitFor();
    await page.getByPlaceholder(/^Search/).waitFor();
    const body = await page.locator('body').innerText();
    for (const tr of ['Koleksiyon', 'Yakınındaki kediler', 'Keşfet']) if (body.includes(tr)) throw new Error('İngilizcede Türkçe kalmış: ' + tr);
    await nav(page, 'Explore').click();
    await page.waitForTimeout(1500);
    const ex = await page.locator('body').innerText();
    if (/\{\w+\}|undefined/.test(ex)) throw new Error('İngilizce Keşfet’te bozuk metin');
    await page.goto(SITE + '#/');
    await page.waitForTimeout(1000);
    await dil(page, 'Türkçe');
    await nav(page, 'Keşfet').waitFor({ timeout: 5000 });
  });

  await step(page, 'Çıkış yapıp aynı hesapla geri giriş', async () => {
    await nav(page, 'Profil').click();
    await page.waitForTimeout(1200);
    const out = page.getByRole('button', { name: /Çıkış yap/ }).first();
    await out.scrollIntoViewIfNeeded();
    await out.click();
    const yes = page.getByRole('button', { name: /Evet|Çıkış yap/ }).last();
    if (await yes.isVisible().catch(() => false) && (await yes.innerText()) !== (await out.innerText().catch(() => ''))) await yes.click();
    await page.getByRole('button', { name: 'Giriş yap' }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'Giriş yap' }).click();
    const inputs = page.locator('.gate-form input');
    await inputs.nth(0).pressSequentially(user, { delay: 40 });
    await inputs.nth(1).pressSequentially(password, { delay: 25 });
    await page.locator('.gate-form button.btn-primary').click();
    await page.locator('.gate').waitFor({ state: 'detached', timeout: 20000 });
  });

  // Ana sayfa hesap silinene kadar açık kalıyor. Haritada dursa vapurlar ekran kartı olmayan makinede sürekli çizilir ve
  // sonraki sayfaların kare çizimini aç bırakır (28 Aralık: "Yeni sürüm" adımında düğme hiç durgunlaşmadı, işaretler 4 sn).
  await page.evaluate(() => { location.hash = '#/privacy'; }).catch(() => undefined);

  // ---------- 2) Telefon, konum izni KAPALI ----------
  const ctx2 = await browser.newContext({ ...devices['iPhone 13'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul', permissions: [] });
  const p2 = await ctx2.newPage();
  watch(p2, 'konum-kapalı');
  await step(p2, 'Konum izni kapalı: misafir olarak harita açılıyor', async () => {
    await p2.goto(SITE, { waitUntil: 'networkidle', timeout: 45000 });
    await p2.getByText('Hesap açmadan göz at').click();
    await p2.waitForTimeout(2500);
    await dismissWelcome(p2);
    await mapTilesLoaded(p2);
  });
  await step(p2, 'Konum izni kapalı: Konumuma git anlaşılır mesaj veriyor', async () => {
    await p2.getByRole('button', { name: 'Konumuma git' }).click();
    await p2.waitForTimeout(4000);
    const body = await p2.locator('body').innerText();
    if (!/konum|izin/i.test(body)) throw new Error('İzin yokken hiçbir mesaj çıkmadı');
    if (await p2.locator('.you-marker').count()) throw new Error('İzin yokken konum işareti çıktı');
  });
  await step(p2, 'Misafir (konum izni kapalı): Yakala kilitlenmiyor', async () => {
    await nav(p2, 'Yakala').click();
    await p2.waitForTimeout(3000);
    // Misafir kedi ekleyemez (0021): kamera yerine "hesap aç" penceresi çıkar, kapanınca haritada kalınır.
    const ask = p2.locator('.account-ask');
    if (await ask.count()) {
      await ask.getByRole('button', { name: 'Göz atmaya devam et' }).click();
      await ask.waitFor({ state: 'detached', timeout: 3000 });
      if (/#\/catch/.test(p2.url())) throw new Error('Misafirde kamera ekranı açıldı');
      return;
    }
    const body = await p2.locator('body').innerText();
    if (body.trim().length < 40) throw new Error('Yakala ekranı boş');
    if (/undefined|\{\w+\}/.test(body)) throw new Error('Yakala ekranında bozuk metin');
    await p2.locator('button').first().click(); // sol üstteki kapat (X)
    await p2.waitForTimeout(1200);
    if (/#\/catch/.test(p2.url())) throw new Error('Yakala ekranı kapat düğmesiyle kapanmadı');
  });
  await step(p2, 'Konum izni kapalı: ilçe seçince veterinerler listeleniyor', async () => {
    await p2.goto(SITE + '#/help');
    await p2.waitForTimeout(1500);
    if (!(await p2.locator('.help-call').count())) skip('canlıda henüz eski Yardım ekranı var');
    await p2.locator('.help select').selectOption({ label: 'Kadıköy' });
    await p2.locator('.vet-list li').first().waitFor({ timeout: 5000 });
  });
  await ctx2.close();

  // ---------- 3) Masaüstü 1280 ----------
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'tr-TR', geolocation: GALATA, permissions: ['geolocation'] });
  const p3 = await ctx3.newPage();
  watch(p3, 'masaüstü');
  await step(p3, 'Masaüstü: misafir girişi, harita, Keşfet, Koleksiyon', async () => {
    await p3.goto(SITE, { waitUntil: 'networkidle', timeout: 45000 });
    await p3.getByText('Hesap açmadan göz at').click();
    await p3.waitForTimeout(2500);
    await dismissWelcome(p3);
    await mapTilesLoaded(p3);
    for (const [label, re] of [['Keşfet', /explore/], ['Koleksiyon', /collection/], ['Harita', /#\/(map)?$/]]) {
      await nav(p3, label).click();
      await p3.waitForTimeout(1200);
      if (!re.test(p3.url())) throw new Error(label + ' sekmesi açılmadı: ' + p3.url());
    }
    // yatay taşma kontrolü
    const overflow = await p3.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 4) throw new Error('Sayfa yatay taşıyor: ' + overflow + 'px');
  });
  await ctx3.close();

  // ---------- 4) Canlı harita, haftalık özet, özel görevler, "Şimdi İstanbul'da" ----------
  await liveFeatureSteps({ browser, contextOptions: { ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul' }, site: SITE, step, skip, watch, dismissWelcome });

  // ---------- 5) Telefonda eski sürüm kalmışsa yenisine geçebiliyor mu ----------
  const ctx4 = await browser.newContext({ ...devices['Pixel 7'], locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  const p4 = await ctx4.newPage();
  await step(p4, 'Eski sürüm açık kalınca "Yeni sürüm" şeridi çıkıyor, Yenile yeni sürümü açıyor', () => staleUpdateCheck(p4, SITE));
  await ctx4.close();

  // ---------- 5b) Küçük iPhone ekranı: deklanşör, "kedi aranıyor", iki parmakla zum, çevrimdışı ----------
  await phoneSteps({ browser, devices, site: SITE, step, skip, watch, warnings, fakeCamera, guardWrites, storageState: registered ? await ctx.storageState() : null });

  // ---------- 6) Test hesabını sil ----------
  if (registered) {
    await step(page, 'Test hesabı uygulamadan siliniyor', async () => {
      await page.goto(SITE + '#/profile');
      await page.waitForTimeout(1500);
      const start = page.getByRole('button', { name: 'Hesabımı sil…' });
      await start.scrollIntoViewIfNeeded();
      await start.click();
      await page.getByLabel(/SİL yaz/).pressSequentially('SİL', { delay: 60 });
      await page.getByRole('button', { name: 'Kalıcı olarak sil' }).click();
      await page.getByRole('button', { name: 'Hesap oluştur' }).waitFor({ timeout: 25000 });
      // Silinen hesapla giriş artık olmamalı
      await page.getByRole('button', { name: 'Giriş yap' }).click();
      const inputs = page.locator('.gate-form input');
      await inputs.nth(0).pressSequentially(user, { delay: 30 });
      await inputs.nth(1).pressSequentially(password, { delay: 20 });
      await page.locator('.gate-form button.btn-primary').click();
      await page.locator('.gate-form [role=alert], .gate-form .error').first().waitFor({ timeout: 15000 });
    });
  }
  await ctx.close();
  await browser.close();

  if (blockedWrites.length) results.push({ name: 'Canlıya kedi yazma denemesi', ok: false, error: 'Engellendi: ' + blockedWrites.join(' | ') });
  const failed = results.filter((r) => !r.ok);
  const summary = { when: new Date().toISOString(), site: SITE, build: indexJs.split('/').pop(), testUser: user, accountDeleted: registered ? !failed.some((f) => f.name.startsWith('Test hesabı')) : null, passed: results.filter((r) => r.ok && !r.skipped).length, total: results.length, skipped: results.filter((r) => r.skipped).map((r) => `${r.name}: ${r.skipped}`), failed, consoleErrors, warnings, results };
  fs.writeFileSync(path.join(OUT, 'sonuc.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ build: summary.build, passed: summary.passed, total: summary.total, skipped: summary.skipped, failed: failed.map((f) => `${f.name}: ${f.error}`), consoleErrors, warnings, testUser: user, accountDeleted: summary.accountDeleted }, null, 2));
  process.exit(failed.length || consoleErrors.length ? 1 : 0);
})();
