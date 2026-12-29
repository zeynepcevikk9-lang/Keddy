// canli-test.cjs ve gezgin.cjs'nin ortak parçaları.

/** Ekranda görünmemesi gereken bozuk metinler (boş değişken, çevrilmemiş {ad} gibi). */
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]|\{\w+\}|Invalid Date/;

/** Supabase'e giden ama yalnızca okuyan POST istekleri. Listede olmayan her POST yazma sayılır. */
const READ_POSTS = [
  /\/rest\/v1\/rpc\/(cat_gallery|cat_hours|cat_names|comments_open|followed_cats|login_email|my_comment_events|my_deleted_photos|my_name_events|my_name_stats|popular_cats|recent_activity|resolve_cat|username_available|keddy_text_problem)(\?|$)/,
  /\/storage\/v1\/object\/(sign|list)\//,
  /\/auth\/v1\/token/,
];
function isWrite(method, url) {
  if (!/\/(rest|storage|auth|functions)\/v1\//.test(url)) return false;
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return false;
  return !(method === 'POST' && READ_POSTS.some((r) => r.test(url)));
}

/**
 * Tarayıcıda çalışır: sayfadaki Leaflet haritasını React ağacından bulur ve window.__keddyMap() olarak verir.
 * Haritadaki yazıların bir kısmı tuvale (canvas) çizildiği için ekrandaki metinden okunamaz.
 */
function installMapFinder() {
  window.__keddyMap = () => {
    const el = document.querySelector('.leaflet-container');
    for (let n = el; n; n = n.parentElement) {
      const key = Object.keys(n).find((k) => k.startsWith('__reactFiber$'));
      for (let f = key && n[key]; f; f = f.return) {
        for (let h = f.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) {
          const map = h.memoizedState && h.memoizedState.current;
          if (map && map.getContainer && map.getZoom && map.getContainer() === el) return map;
        }
      }
    }
    return null;
  };
}

/** Haritayı verilen yere götürür ve ekranda gerçekten görünen ilçe, mahalle, yer ve sokak adlarını döndürür. */
function mapNamesAt(page, center, zoom) {
  return page.evaluate(
    async ([c, z]) => {
      const map = window.__keddyMap && window.__keddyMap();
      if (!map) throw new Error('Harita nesnesi bulunamadı (test betiği güncellenmeli)');
      let gl = null;
      map.eachLayer((l) => { if (l.getMaplibreMap) gl = l.getMaplibreMap(); });
      if (!gl) throw new Error('Vektör harita yüklenmedi, yedek haritaya düşülmüş');
      const settled = new Promise((resolve) => {
        const limit = setTimeout(resolve, 12000);
        gl.once('idle', () => { clearTimeout(limit); setTimeout(resolve, 300); });
      });
      map.setView(c, z, { animate: false });
      await settled;
      const names = new Set([...document.querySelectorAll('.map-label-district:not(.map-label-hidden)')].map((e) => e.textContent.trim()));
      const layers = gl.getStyle().layers.filter((l) => l.type === 'symbol' && /^(place|street|poi)/.test(l.id)).map((l) => l.id);
      for (const f of gl.queryRenderedFeatures({ layers })) if (f.properties.name) names.add(f.properties.name);
      return [...names];
    },
    [center, zoom],
  );
}

/**
 * Uygulamanın kendi yorum süzgeci (src/lib/textFilter.ts). Saatlik görev yalnız qa/ klasörünü güncellediği için
 * dosya önce origin/main'den okunur; o da yoksa çalışma klasöründeki kullanılır.
 */
function loadTextFilter() {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const root = path.join(__dirname, '..');
  const file = 'src/lib/textFilter.ts';
  let source;
  try {
    source = require('child_process').execFileSync('git', ['show', `origin/main:${file}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    source = fs.readFileSync(path.join(root, file), 'utf8');
  }
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'keddy-suzgec-')), 'textFilter.mts');
  fs.writeFileSync(tmp, source);
  return require(tmp).textProblem; // Node 22.18+ TypeScript türlerini kendisi atar
}

/** Sitenin kendi anahtarı ve açık oturumuyla Supabase'den yalnızca okur. Dönüş: { rows } ya da { error }. */
function supabaseGet(page, query) {
  return page.evaluate(async (q) => {
    const src = [...document.scripts].map((x) => x.src).find((x) => /index-.*\.js/.test(x));
    const js = await (await fetch(src)).text();
    const url = js.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0];
    const apikey = js.match(/sb_publishable_[\w-]{10,}|eyJ[\w.-]{60,}/)[0];
    const session = localStorage.getItem(Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k)));
    const res = await fetch(`${url}/rest/v1/${q}`, { headers: { apikey, authorization: 'Bearer ' + JSON.parse(session).access_token } });
    const body = await res.json();
    return res.ok ? { rows: body } : { error: body.message };
  }, query);
}

module.exports = { BAD_TEXT, isWrite, installMapFinder, loadTextFilter, mapNamesAt, supabaseGet };
