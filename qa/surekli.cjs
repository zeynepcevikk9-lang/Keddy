// Saatlik çağrılır. Canlı sitede yeni yükleme varsa ya da son tam testten ~2 saat geçtiyse
// qa/canli-test.cjs'yi çalıştırır. Hata çıkarsa bir kez daha dener; yalnız tekrarlayan hataları bildirir.
// Durum ve hata kanıtları: $KEDDY_QA_DIR (varsayılan /mnt/project-files/keddy/otomatik-test).
// Çıktının son satırı JSON: { action: 'atlandi' | 'temiz' | 'sorun', ... }
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SITE = process.env.KEDDY_URL || 'https://keddy.pointcraft.com.tr/';
const DIR = process.env.KEDDY_QA_DIR || '/mnt/project-files/keddy/otomatik-test';
const STATE = path.join(DIR, 'durum.json');
const FULL_EVERY_MIN = 115; // saatlik tetik + küçük pay = iki saatte bir
const force = process.argv.includes('--force');

async function currentBuild() {
  const res = await fetch(SITE, { cache: 'no-store' });
  const html = await res.text();
  const m = html.match(/index-[\w-]+\.js/);
  return { status: res.status, build: m ? m[0] : null };
}

function runOnce(out, comment) {
  const args = [path.join(__dirname, 'canli-test.cjs'), '--out', out];
  if (comment) args.push('--comment');
  try {
    execFileSync('node', args, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 12 * 60 * 1000 });
  } catch {}
  try { return JSON.parse(fs.readFileSync(path.join(out, 'sonuc.json'), 'utf8')); }
  catch { return { failed: [{ name: 'Test betiği çalışamadı', error: 'sonuc.json yok' }], consoleErrors: [], passed: 0, total: 0 }; }
}

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
  const now = new Date();

  let live;
  try { live = await currentBuild(); } catch (e) { live = { status: 0, build: null, err: String(e.message) }; }
  if (live.status !== 200 || !live.build) {
    // Site hiç açılmıyorsa iki kez daha bak, sonra bildir.
    await new Promise((r) => setTimeout(r, 60000));
    try { live = await currentBuild(); } catch (e) { live = { status: 0, build: null, err: String(e.message) }; }
    if (live.status !== 200 || !live.build) {
      console.log(JSON.stringify({ action: 'sorun', siteDown: true, status: live.status, err: live.err || null }));
      return;
    }
  }

  const newBuild = live.build !== state.lastBuild;
  const minsSince = state.lastFullRun ? (now - new Date(state.lastFullRun)) / 60000 : Infinity;
  if (!force && !newBuild && minsSince < FULL_EVERY_MIN) {
    console.log(JSON.stringify({ action: 'atlandi', build: live.build, minsSinceFull: Math.round(minsSince) }));
    return;
  }

  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 16);
  const tmp = `/tmp/keddy-qa-${stamp}`;
  let r = runOnce(tmp + '-a', newBuild);
  let problems = (r.failed || []).length + (r.consoleErrors || []).length;
  let confirmed = r;
  if (problems) {
    // Ağ dalgalanmasını elemek için bir kez daha (yorumsuz) dene; yalnız ikisinde de olanları say.
    const r2 = runOnce(tmp + '-b', false);
    const again = new Set((r2.failed || []).map((f) => f.name));
    const errs2 = new Set((r2.consoleErrors || []).map((e) => e.replace(/\d+/g, '#')));
    confirmed = {
      ...r,
      failed: (r.failed || []).filter((f) => again.has(f.name) || f.name.startsWith('Yorum')),
      consoleErrors: (r.consoleErrors || []).filter((e) => errs2.has(e.replace(/\d+/g, '#'))),
      secondRunUser: r2.testUser,
      secondRunAccountDeleted: r2.accountDeleted,
    };
    problems = confirmed.failed.length + confirmed.consoleErrors.length;
  }
  const accountLeft = [r, confirmed].some((x) => x.accountDeleted === false || x.secondRunAccountDeleted === false);

  let evidence = null;
  if (problems || accountLeft) {
    evidence = path.join(DIR, 'sorun-' + stamp);
    fs.mkdirSync(evidence, { recursive: true });
    for (const d of [tmp + '-a', tmp + '-b']) {
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d)) fs.copyFileSync(path.join(d, f), path.join(evidence, path.basename(d).slice(-1) + '-' + f));
    }
  }

  state = { lastBuild: live.build, lastFullRun: now.toISOString(), lastResult: problems ? 'sorun' : 'temiz', lastPassed: `${r.passed}/${r.total}` };
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));

  console.log(JSON.stringify({
    action: problems || accountLeft ? 'sorun' : 'temiz',
    build: live.build,
    newBuild,
    commentTested: newBuild,
    passed: `${r.passed}/${r.total}`,
    failed: confirmed.failed.map((f) => `${f.name}: ${f.error}`),
    consoleErrors: confirmed.consoleErrors,
    warnings: r.warnings || [],
    testAccountLeftOver: accountLeft ? [r.testUser, confirmed.secondRunUser].filter(Boolean) : [],
    evidence,
  }));
})();
