// Gezgin: uygulamanın bütün sayfalarına girer ve gördüğü her düğmeye basar.
// Kullanım: node qa/gezgin.cjs [--out <klasör>] [--sure <dakika>] [--durum <dosya>]
//  --sure  : süre dolunca durur (varsayılan 8). Kalanı --durum dosyasına yazar, sonraki çalıştırma oradan sürer.
// Bir telefon (test hesabıyla) ve bir masaüstü (misafir) aynı anda gezer. Her sayfada ve her basıştan sonra bakılanlar:
// JavaScript hatası, sunucu hatası, boş ekran, kırık görsel, bozuk metin, yana taşma, tepki vermeyen ya da üstü kapalı düğme.
// Canlıya hiçbir şey yazmaz: hesap açıldıktan sonra bütün yazma istekleri tarayıcıdan çıkmadan kesilir (ortak.cjs isWrite).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { BAD_TEXT, isWrite } = require('./ortak.cjs');

const SITE = process.env.KEDDY_URL || 'https://keddy.com.tr/';
const args = process.argv.slice(2);
const opt = (name, def) => (args.includes(name) ? args[args.indexOf(name) + 1] : def);
const OUT = opt('--out', '/tmp/keddy-gezgin');
const STATE = opt('--durum', null);
const DEADLINE = Date.now() + Number(opt('--sure', 8)) * 60000;
fs.mkdirSync(OUT, { recursive: true });

const START = ['/map', '/explore', '/explore/story', '/collection', '/collection/following', '/tasks', '/levels', '/profile', '/notifications', '/help', '/wrapped', '/wrapped/week', '/privacy', '/terms', '/catch', '/yok-boyle-sayfa'];
const NOISE = [/favicon/i, /photon\.komoot\.io/, /Failed to load resource/, /tiles\.openfreemap|openmaptiles/];
const CLICKABLE = 'a[href], button, [role=button], [role=tab], [role=switch], summary, input[type=checkbox], input[type=radio], .leaflet-marker-icon.leaflet-interactive';

/** Aynı kalıptaki sayfalar (21 rota…): hepsi açılır, ama aynı düğmeye kalıp başına bir kez basılır. */
const template = (route) => route.replace(/^\/map\/.+/, '/map/:kedi').replace(/^\/cat\/.+/, '/cat/:id').replace(/^\/(explore\/(?:route|hood))\/.+/, '/$1/:id');

/** Sayfadaki tıklanabilir öğeler. `hit`: ortasına basınca gerçekten o öğeye mi denk geliyor. */
function listClickable(selector) {
  const out = [];
  let i = 0;
  // Açık bir pencere varken arkasında kalan düğmelere basılamaması normaldir.
  const modal = [...document.querySelectorAll('[aria-modal=true]')].filter((m) => m.getClientRects().length).pop();
  // Açık kedi kartı harita düğmelerini bilerek örter; kart kapanınca (/map) onlara zaten basılır.
  const sheet = document.querySelector('section.sheet');
  const box = sheet && sheet.getBoundingClientRect();
  const underSheet = (el) => {
    if (!box || sheet.contains(el)) return false;
    const r = el.getBoundingClientRect();
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    return x > box.left && x < box.right && y > box.top && y < box.bottom;
  };
  document.querySelectorAll('[data-qa]').forEach((e) => e.removeAttribute('data-qa'));
  for (const found of document.querySelectorAll(selector)) {
    // Gizli onay kutusuna kullanıcı etiketinden basar.
    const label = found.matches('input') && found.getBoundingClientRect().width < 8 ? found.closest('label') : null;
    const el = label || found;
    const cs = getComputedStyle(el);
    if (!el.getClientRects().length || cs.visibility === 'hidden' || el.closest('[aria-hidden=true], [inert], .you-marker') || (modal && !modal.contains(el)) || underSheet(el)) continue;
    const id = String(i++);
    el.setAttribute('data-qa', id);
    const text = (el.getAttribute('aria-label') || el.innerText || el.title || el.value || '').replace(/\s+/g, ' ').trim();
    const nav = el.closest('.k-tabbar-wrap');
    const cls = [...el.classList].filter((c) => /^[a-z]+(-[a-z]+)*$/.test(c) && !['on', 'active', 'fresh'].includes(c)).slice(0, 2).join('.');
    out.push({
      id,
      text: text.slice(0, 60) || cls || el.tagName.toLowerCase(),
      // Renk/durum sınıfı anahtara girmez: seçilince rengi değişen çip aynı düğmedir.
      key: `${nav ? 'menü' : ''}|${el.tagName}|${text.replace(/\d+([.,]\d+)?/g, '#').slice(0, 60) || cls}`,
      kind: cls || 'bağlantı',
      nav: !!nav,
      href: el.tagName === 'A' ? el.getAttribute('href') : null,
      disabled: found.disabled || el.getAttribute('aria-disabled') === 'true',
      // Zaten seçili sekme ya da çipe basınca bir şey olmaması normaldir.
      selected: (el.tagName === 'A' && el.getAttribute('href') === (location.hash || '#/map')) || found.type === 'radio' && found.checked || el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || (el.getAttribute('role') === 'radio' && el.getAttribute('aria-checked') === 'true') || !!el.getAttribute('aria-current') || el.matches('.on, .active'),
    });
  }
  return out;
}

class Explorer {
  constructor(name, page, saved) {
    this.name = name;
    this.page = page;
    this.pressed = new Set(saved?.pressed || []);
    this.visited = new Set(saved?.visited || []);
    this.queue = [...(saved?.queue || START)];
    this.known = new Set([...this.visited, ...this.queue]);
    this.problems = new Map();
    this.disabled = new Set();
    this.external = new Set();
    this.stats = { pages: 0, clicks: 0, blocked: 0, unreachable: 0 };
    this.errors = [];
    this.activity = 0; // son basıştan beri istek, dosya seçici, indirme, yeni sekme
    this.snapshot = null;
    this.loads = 0;

    page.on('console', (m) => m.type() === 'error' && !NOISE.some((r) => r.test(m.text())) && this.errors.push(m.text().slice(0, 200)));
    page.on('pageerror', (e) => this.errors.push('Sayfa hatası: ' + String(e.message).slice(0, 200)));
    page.on('response', (r) => {
      if (r.status() >= 400 && /keddy\.com\.tr|pointcraft|supabase|localhost/.test(r.url())) this.errors.push(`HTTP ${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
    });
    for (const ev of ['request', 'filechooser', 'download', 'popup']) page.on(ev, (x) => { this.activity++; if (ev === 'popup') x.close().catch(() => {}); });
    page.on('dialog', (d) => { this.activity++; d.dismiss().catch(() => {}); });
  }

  get route() {
    return decodeURIComponent(new URL(this.page.url()).hash.replace(/^#/, '') || '/map');
  }

  /** Kesilen yazma isteklerinden sonra uygulamanın verdiği hata beklenir. */
  async blockWrites() {
    await this.page.route(/\/(rest|storage|auth|functions)\/v1\//, (route) => {
      const r = route.request();
      if (!isWrite(r.method(), r.url())) return route.fallback();
      this.stats.blocked++;
      this.justBlocked = true;
      return route.abort();
    });
  }

  async takeSnapshot() {
    this.snapshot = await this.page.evaluate(() => ({ l: { ...localStorage }, s: { ...sessionStorage } }));
  }

  /**
   * Sayfayı baştan açar; oturum ve dil her seferinde ilk hâline döner (çıkış yap, EN gibi düğmeler turu bozmaz).
   * Oturum ve dil değişmediyse uygulama yeniden yüklenmez, ekran başka bir adrese gidip dönerek sıfırlanır (5 kat hızlı).
   */
  async load(route) {
    const intact = this.loads > 0 && await this.page.evaluate((snap) => {
      const same = (k) => localStorage.getItem(k) === (snap.l[k] ?? null);
      return !document.querySelector('.gate') && !!document.querySelector('.k-tabbar-wrap, main.screen') && Object.keys(snap.l).filter((k) => /auth-token|lang/.test(k)).every(same) && same('catstanbul.lang');
    }, this.snapshot).catch(() => false);
    await this.page.evaluate((snap) => {
      localStorage.clear();
      sessionStorage.clear();
      for (const [k, v] of Object.entries(snap.l)) localStorage.setItem(k, v);
      for (const [k, v] of Object.entries(snap.s)) sessionStorage.setItem(k, v);
    }, this.snapshot);
    this.errors = [];
    this.justBlocked = false;
    if (intact) {
      await this.page.evaluate(() => { location.hash = '/sifirla'; });
      await this.page.waitForTimeout(120);
      await this.page.evaluate((x) => { location.hash = x; }, route);
      await this.page.waitForTimeout(650);
      return;
    }
    await this.page.goto(`${SITE}?qa=${++this.loads}#${route}`, { waitUntil: 'load', timeout: 30000 });
    await this.page.locator('main.screen, .legal, .gate').first().waitFor({ timeout: 15000 }).catch(() => {});
    await this.page.waitForFunction(() => !document.querySelector('#intro') || getComputedStyle(document.querySelector('#intro')).pointerEvents === 'none', null, { timeout: 5000 }).catch(() => {});
    await this.page.waitForTimeout(900);
  }

  async report(kind, where) {
    const key = `${kind} · ${where}`;
    if (this.problems.has(key)) return;
    const file = path.join(OUT, `${this.name}-${String(this.problems.size + 1).padStart(2, '0')}.jpg`);
    await this.page.screenshot({ path: file, type: 'jpeg', quality: 70 }).catch(() => {});
    this.problems.set(key, file);
  }

  /** Şu an ekranda bir bozukluk var mı? */
  async inspect(where) {
    const s = await this.page.evaluate(() => {
      const visible = (e) => e.getClientRects().length > 0;
      const text = document.body.innerText;
      return {
        text,
        blank: text.replace(/\s/g, '').length < 25 && !document.querySelector('canvas, video'),
        broken: [...document.images].filter((i) => visible(i) && i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.currentSrc.split('/').pop().split('?')[0]),
        // Seçili çip, seçili olmayan komşusuyla aynı görünüyorsa kullanıcı neyi seçtiğini anlayamaz.
        sameLook: [...document.querySelectorAll('.chip[aria-checked=true], .chip[aria-pressed=true]')].filter(visible).filter((on) => {
          const attr = on.hasAttribute('aria-checked') ? 'aria-checked' : 'aria-pressed';
          const off = [...on.parentElement.children].find((e) => e.matches('.chip') && e.getAttribute(attr) === 'false');
          const look = (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.boxShadow, c.borderColor, c.fontWeight].join(); };
          return off && look(off) === look(on);
        }).map((e) => e.innerText.trim()),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    }).catch(() => null);
    if (!s) return;
    if (s.blank) await this.report('Boş ekran', where);
    const bad = s.text.match(BAD_TEXT);
    if (bad) await this.report(`Bozuk metin "${bad[0]}"`, where);
    if (s.broken.length) await this.report(`Kırık görsel ${[...new Set(s.broken)].slice(0, 3).join(', ')}`, where);
    if (s.sameLook.length) await this.report('Seçili düğme seçili görünmüyor', template(this.route));
    if (s.overflow > 4) await this.report(`Sayfa yana taşıyor (${s.overflow}px)`, where);
    const errors = this.justBlocked ? [] : [...new Set(this.errors)];
    for (const e of errors) await this.report(e, where);
    this.errors = [];
    this.justBlocked = false;
  }

  enqueue(route) {
    const r = route.split('?')[0] || '/map';
    if (!r.startsWith('/') || this.known.has(r)) return;
    this.known.add(r);
    this.queue.push(r);
  }

  /** Öğeye basar. Dönüş: 'ok' | 'tepkisiz' | 'kapalı' (üstünde başka şey var) */
  async press(el) {
    const loc = this.page.locator(`[data-qa="${el.id}"]`);
    await loc.evaluate((e) => {
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      window.__qaChanges = 0;
      window.__qaScroll = [...document.querySelectorAll('*')].reduce((n, x) => n + x.scrollTop + x.scrollLeft, 0);
      window.__qaObserver?.disconnect();
      window.__qaObserver = new MutationObserver((list) => { window.__qaChanges += list.filter((m) => m.attributeName !== 'data-qa').length; });
      window.__qaObserver.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    }).catch(() => {});
    await this.page.waitForTimeout(80);
    const focusBefore = await this.page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)).catch(() => '');
    const urlBefore = this.page.url();
    this.activity = 0;
    try {
      await loc.click({ timeout: 1500 });
    } catch {
      return 'kapalı';
    }
    await this.page.waitForTimeout(450);
    const after = await this.page.evaluate(() => ({
      changes: window.__qaChanges ?? 1,
      moved: window.__qaScroll !== undefined && Math.abs([...document.querySelectorAll('*')].reduce((n, x) => n + x.scrollTop + x.scrollLeft, 0) - window.__qaScroll) > 2,
      focus: document.activeElement?.outerHTML.slice(0, 80),
      field: !!document.activeElement?.matches('input:not([type=checkbox]), textarea'),
    })).catch(() => ({ changes: 1 }));
    const reacted = after.changes > 0 || this.activity > 0 || this.page.url() !== urlBefore || after.moved || (after.field && after.focus !== focusBefore);
    return reacted ? 'ok' : 'tepkisiz';
  }

  async list() {
    return this.page.evaluate(listClickable, CLICKABLE).catch(() => []);
  }

  async explorePage(route) {
    const tpl = template(route);
    const keyOf = (el) => (el.nav ? '' : tpl) + el.key;
    /** Her düğmeye sayfanın ilk hâlinden götüren en kısa basış zinciri (ilk açılışta görünenler için boş). */
    const chain = new Map();
    const pathTo = (el) => [...(chain.get(keyOf(el)) || []), el];
    const where = (list) => {
      const last = list[list.length - 1];
      return [route, ...(last ? pathTo(last) : []).map((s) => s.text)].join(' › ');
    };
    /** Bir basıştan sonra ortaya çıkan düğmeler: anahtar → oraya götüren adımlar */
    const pending = new Map();
    const blocked = new Map();
    let steps = [];
    const fresh = async () => { await this.load(route); steps = []; };

    await fresh();
    this.stats.pages++;
    if (route !== this.route && this.route.split('/')[1] !== route.split('/')[1]) this.enqueue(this.route);
    await this.inspect(where([]));

    while (Date.now() < DEADLINE) {
      const all = await this.list();
      const todo = [];
      for (const el of all) {
        if (el.href !== null && !el.href.startsWith('#')) {
          if (/^(https?:|tel:|mailto:)/.test(el.href)) this.external.add(el.href);
          else if (el.href.startsWith('/')) {
            // Sitenin kendi sayfaları (ör. /semtler/, /rotalar/: Google için hazırlanan sayfalar, PR #88): açılıyorsa geçerli.
            const status = await this.page.evaluate((u) => fetch(u, { method: 'HEAD', cache: 'no-store' }).then((r) => r.status, () => 0), el.href);
            if (status !== 200) await this.report(`Açılmayan bağlantı "${el.href}" (HTTP ${status})`, where(steps) + ' › ' + el.text);
            else this.external.add(el.href);
          } else await this.report(`Geçersiz bağlantı "${el.href}"`, where(steps) + ' › ' + el.text);
          continue;
        }
        if (el.disabled) { this.disabled.add(`${tpl} › ${el.text}`); continue; }
        this.disabled.delete(`${tpl} › ${el.text}`);
        // Sayfa bağlantıları kuyruğa girer; hepsi tek tek açılır.
        if (el.href) this.enqueue(decodeURIComponent(el.href.slice(1)));
        if (this.pressed.has(keyOf(el)) || blocked.get(keyOf(el)) === steps.length) continue;
        todo.push(el);
        if (!chain.has(keyOf(el))) chain.set(keyOf(el), steps.length ? pathTo(steps[steps.length - 1]) : []);
        if (chain.get(keyOf(el)).length && !pending.has(keyOf(el))) pending.set(keyOf(el), chain.get(keyOf(el)));
      }

      // Kart bağlantıları zaten sayfa olarak geziliyor; aynı türden birine basmak yeter.
      const el = todo.find((x) => !x.href || x.nav || !this.pressed.has(`${tpl}|kart|${x.kind}`));
      if (!el) {
        if (steps.length) { await fresh(); continue; }
        // Ancak başka bir düğmeden sonra görünenler: adımları tekrarla.
        const next = [...pending].find(([k]) => !this.pressed.has(k));
        if (!next) break;
        pending.delete(next[0]);
        for (const s of next[1]) {
          const again = (await this.list()).find((x) => x.key === s.key);
          if (!again || (await this.press(again)) === 'kapalı') { this.stats.unreachable++; break; }
          steps.push(s);
        }
        const target = (await this.list()).find((x) => keyOf(x) === next[0]);
        if (!target) { await fresh(); continue; }
        await this.pressAndCheck(target, { route, steps, keyOf, where, pathTo, blocked, fresh });
        if (this.leftPage) await fresh();
        continue;
      }
      await this.pressAndCheck(el, { route, steps, keyOf, where, pathTo, blocked, fresh });
      if (this.leftPage) await fresh();
    }

    // İlk açılışta bile üstü kapalı kalan düğmelere kullanıcı da basamaz.
    if (Date.now() < DEADLINE) {
      if (!blocked.size) return true;
      await fresh();
      const now = await this.list();
      for (const [key] of blocked) {
        const el = now.find((x) => keyOf(x) === key);
        if (!el || this.pressed.has(key)) continue;
        this.pressed.add(key);
        if ((await this.press(el)) === 'kapalı') await this.report('Düğmeye basılamıyor (üstünde başka bir şey var)', where([el]));
        await fresh();
      }
      return true;
    }
    return false;
  }

  async pressAndCheck(el, { route, steps, keyOf, where, pathTo, blocked, fresh }) {
    this.leftPage = false;
    const before = this.page.url();
    const result = await this.press(el);
    if (result === 'kapalı') { blocked.set(keyOf(el), steps.length); return; }
    this.stats.clicks++;
    this.pressed.add(keyOf(el));
    if (el.href) this.pressed.add(`${template(route)}|kart|${el.kind}`);
    const trail = [...steps, el];
    await this.inspect(where(trail));
    if (result === 'tepkisiz' && !el.selected) {
      // Tesadüf olmasın: sayfayı baştan açıp en kısa yoldan bir kez daha dene.
      await fresh();
      let again = 'yok';
      for (const s of pathTo(el)) {
        const x = (await this.list()).find((y) => y.key === s.key);
        again = !x ? 'yok' : x.selected && s === el ? 'ok' : await this.press(x);
        if (again === 'yok') break;
      }
      if (again === 'tepkisiz') await this.report('Basınca hiçbir şey olmuyor', where([el]));
      this.leftPage = true;
      return;
    }
    const gate = await this.page.locator('.gate').isVisible().catch(() => false);
    // Dil değişince aynı düğmeler yeni adlarla görünür; sayfa İngilizce hâliyle yukarıda denetlendi, Türkçeden devam.
    const lang = await this.page.evaluate(() => document.documentElement.lang).catch(() => 'tr');
    if (this.page.url() !== before || gate || lang !== 'tr') {
      if (!gate) this.enqueue(this.route);
      this.leftPage = true;
      return;
    }
    steps.push(el);
  }

  async run() {
    while (this.queue.length && Date.now() < DEADLINE) {
      const route = this.queue[0];
      let done = true;
      try {
        done = await this.explorePage(route);
      } catch (e) {
        await this.report('Sayfa gezilemedi: ' + String(e.message).split('\n')[0].slice(0, 160), route);
      }
      if (!done) break;
      this.queue.shift();
      this.visited.add(route);
    }
  }

  result() {
    return {
      ...this.stats,
      finished: this.queue.length === 0,
      left: this.queue.length,
      problems: [...this.problems].map(([name, screenshot]) => ({ name: `[${this.name}] ${name}`, screenshot })),
      disabled: [...this.disabled],
      external: [...this.external],
      save: this.queue.length ? { pressed: [...this.pressed], visited: [...this.visited], queue: this.queue } : null,
    };
  }
}

async function closeWelcome(page) {
  await page.locator('.k-tabbar-wrap').waitFor({ timeout: 25000 });
  const start = page.getByRole('button', { name: 'Başla', exact: true });
  await start.waitFor({ timeout: 4000 }).then(() => start.click(), () => {});
  await page.waitForTimeout(800);
}

async function register(page, user, password) {
  await page.goto(SITE, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Hesap oluştur' }).click({ timeout: 20000 });
  const inputs = page.locator('.gate-form input');
  await inputs.nth(0).pressSequentially(user, { delay: 20 });
  await inputs.nth(1).fill(`${user}@example.com`);
  await inputs.nth(2).fill(password);
  await page.waitForTimeout(1500); // kullanıcı adı kontrolü
  await page.locator('.gate-form button.btn-primary').click();
  await page.locator('.gate').waitFor({ state: 'detached', timeout: 25000 });
}

async function removeAccount(page) {
  await page.goto(`${SITE}?qa=son#/profile`);
  await page.getByRole('button', { name: 'Hesabımı sil…' }).click({ timeout: 15000 });
  await page.getByLabel(/SİL yaz/).fill('SİL');
  await page.getByRole('button', { name: 'Kalıcı olarak sil' }).click();
  await page.getByRole('button', { name: 'Hesap oluştur' }).waitFor({ timeout: 25000 });
}

(async () => {
  let saved = {};
  if (STATE) try { saved = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const base = { locale: 'tr-TR', timezoneId: 'Europe/Istanbul', geolocation: { latitude: 41.0256, longitude: 28.9741 }, permissions: ['geolocation', 'camera', 'clipboard-write'], serviceWorkers: 'block', reducedMotion: 'reduce' };
  const open = async (options) => {
    const ctx = await browser.newContext({ ...base, ...options });
    // Harita karoları burada yüklenmez: yazılımla çizim her basışı saniyelerce yavaşlatıyor. Haritanın görüntüsüne canli-test.cjs bakar.
    await ctx.route(/tiles\.openfreemap\.org/, (r) => r.abort());
    return ctx.newPage();
  };

  const user = 'qa' + Date.now().toString(36).slice(-6);
  const password = 'Kd!' + Math.random().toString(36).slice(2, 12) + '9x';
  fs.writeFileSync(path.join(OUT, 'test-hesabi.json'), JSON.stringify({ user, password }));
  let accountDeleted = null;

  const phone = async () => {
    const page = await open({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
    const ex = new Explorer('telefon', page, saved.telefon);
    await register(page, user, password);
    accountDeleted = false;
    try {
      await closeWelcome(page);
      await ex.takeSnapshot();
      await ex.blockWrites();
      await ex.run();
    } finally {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await ex.load('/profile').catch(() => {});
      accountDeleted = await removeAccount(page).then(() => true, () => false);
    }
    return ex.result();
  };
  const desktop = async () => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    const ex = new Explorer('masaüstü', page, saved.masaustu);
    await page.goto(SITE, { waitUntil: 'load' });
    await page.getByText('Hesap açmadan göz at').click({ timeout: 20000 });
    await closeWelcome(page);
    await ex.takeSnapshot();
    await ex.blockWrites();
    await ex.run();
    return ex.result();
  };

  const [a, b] = await Promise.allSettled([phone(), desktop()]);
  await browser.close();
  const crashed = [[a, 'telefon'], [b, 'masaüstü']].filter(([r]) => r.status === 'rejected').map(([r, n]) => ({ name: `[${n}] Gezgin çalışamadı: ${String(r.reason?.message || r.reason).split('\n')[0]}` }));
  const runs = { telefon: a.value, masaustu: b.value };
  if (STATE) {
    const save = {};
    for (const [k, r] of Object.entries(runs)) save[k] = r ? r.save ?? { queue: [], visited: [], pressed: [] } : saved[k];
    const allDone = Object.values(runs).every((r) => r?.finished);
    fs.writeFileSync(STATE, JSON.stringify(allDone ? {} : save));
  }
  const both = [a.value, b.value].filter(Boolean);
  const sum = (k) => both.reduce((n, r) => n + r[k], 0);
  const summary = {
    when: new Date().toISOString(),
    site: SITE,
    testUser: user,
    accountDeleted,
    finished: both.length === 2 && both.every((r) => r.finished),
    pages: sum('pages'),
    clicks: sum('clicks'),
    pagesLeft: sum('left'),
    blockedWrites: sum('blocked'),
    failed: [...crashed, ...both.flatMap((r) => r.problems)],
    disabled: [...new Set(both.flatMap((r) => r.disabled))],
    external: [...new Set(both.flatMap((r) => r.external))],
  };
  fs.writeFileSync(path.join(OUT, 'sonuc.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ...summary, external: summary.external.length, failed: summary.failed.map((f) => f.name) }, null, 2));
  process.exit(summary.failed.length ? 1 : 0);
})();
