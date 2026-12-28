// Saatlik çağrılır. Canlı sitede yeni yükleme varsa ya da son tam testten ~2 saat geçtiyse
// qa/canli-test.cjs'yi çalıştırır. Hata çıkarsa bir kez daha dener; yalnız tekrarlayan hataları bildirir.
// Aradaki saatlerde qa/gezgin.cjs çalışır: bütün sayfalara girip her düğmeye basar, kaldığı yerden sürer.
// Aynı hata her saat yeniden bildirilmez: action yalnızca yeni bir hata çıkınca ya da biri düzelince 'sorun'/'duzeldi' olur.
// Durum ve hata kanıtları: $KEDDY_QA_DIR (varsayılan /mnt/project-files/keddy/otomatik-test).
// Çıktının son satırı JSON: { action: 'temiz' | 'sorun' | 'suruyor' | 'duzeldi', ... }
//  suruyor: bilinen sorunlar duruyor, yenisi yok (kimseye yazma). duzeldi: düzelenler var, yeni sorun yok.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SITE = process.env.KEDDY_URL || 'https://keddy.com.tr/';
const DIR = process.env.KEDDY_QA_DIR || '/mnt/project-files/keddy/otomatik-test';
const STATE = path.join(DIR, 'durum.json');
const FULL_EVERY_MIN = 115; // saatlik tetik + küçük pay = iki saatte bir
const CRAWL_MIN = 7; // gezginin bir çalıştırmadaki süresi; bitmezse sonraki seferde kaldığı yerden sürer
const CRAWL_STATE = path.join(DIR, 'gezgin-durum.json');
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

function crawl(out) {
  try {
    execFileSync('node', [path.join(__dirname, 'gezgin.cjs'), '--out', out, '--sure', String(CRAWL_MIN), '--durum', CRAWL_STATE], { stdio: ['ignore', 'pipe', 'pipe'], timeout: (CRAWL_MIN + 2.5) * 60 * 1000 });
  } catch {}
  try { return JSON.parse(fs.readFileSync(path.join(out, 'sonuc.json'), 'utf8')); }
  catch { return { failed: [{ name: 'Gezgin betiği çalışamadı' }], pages: 0, clicks: 0 }; }
}

/** GitHub'da birleşmiş ama canlıya yüklenmemiş uygulama değişiklikleri ("bende hâlâ bozuk"un en sık nedeni). */
async function waitingForUpload() {
  try {
    const res = await fetch(SITE, { method: 'HEAD', cache: 'no-store' });
    const since = new Date(res.headers.get('last-modified')).toISOString();
    const log = execFileSync('git', ['log', 'origin/main', '--merges', '--first-parent', `--since=${since}`, '--format=%s | %b', '--', 'src', 'public', 'supabase', 'index.html'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
    return log.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('Merge pull request')).map((l) => l.replace(/^Merge pull request (#\d+) from \S+ \|\s*/, 'PR $1: '));
  } catch {
    return null;
  }
}

/** Bilinen sorunlarla karşılaştırır. Adlardaki sayılar yok sayılır (ör. "Rotalar 13/21"). */
function compare(state, kind, current, complete) {
  const id = (n) => n.replace(/\d+/g, '#');
  const before = (state.sorunlar || {})[kind] || [];
  const now = new Set(current.map(id));
  const fresh = current.filter((n) => !before.some((b) => id(b) === id(n)));
  // Gezgin turu yarımsa listede olmayan sorun "düzeldi" sayılmaz: o sayfaya henüz sıra gelmemiş olabilir.
  const solved = complete ? before.filter((b) => !now.has(id(b))) : [];
  state.sorunlar = { ...state.sorunlar, [kind]: complete ? current : [...before.filter((b) => !now.has(id(b))), ...current] };
  return { fresh, solved, action: fresh.length ? 'sorun' : solved.length ? 'duzeldi' : state.sorunlar[kind].length ? 'suruyor' : 'temiz' };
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
  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 16);
  if (!force && !newBuild && minsSince < FULL_EVERY_MIN) {
    const out = `/tmp/keddy-gezgin-${stamp}`;
    const g = crawl(out);
    const names = g.failed.map((f) => f.name);
    // Tur birkaç çalıştırmaya bölünür; bulunanlar tur bitene kadar biriktirilir.
    const round = [...new Set([...(state.turSorunlari || []), ...names])];
    const c = compare(state, 'gezgin', g.finished ? round : names, !!g.finished);
    state.turSorunlari = g.finished ? [] : round;
    const left = g.accountDeleted === false;
    let evidence = null;
    if (c.fresh.length || left) {
      evidence = path.join(DIR, 'gezgin-' + stamp);
      fs.cpSync(out, evidence, { recursive: true });
    }
    fs.writeFileSync(STATE, JSON.stringify({ ...state, lastCrawl: now.toISOString() }, null, 2));
    console.log(JSON.stringify({
      action: left ? 'sorun' : c.action,
      test: 'gezgin',
      build: live.build,
      pages: g.pages,
      clicks: g.clicks,
      roundFinished: !!g.finished,
      pagesLeft: g.pagesLeft,
      failed: c.fresh,
      solved: c.solved,
      stillOpen: state.sorunlar.gezgin.filter((n) => !c.fresh.includes(n)),
      waitingForUpload: c.fresh.length ? await waitingForUpload() : undefined,
      testAccountLeftOver: left ? [g.testUser] : [],
      evidence,
    }));
    return;
  }
  if (newBuild) {
    // Yeni sürümde gezgin baştan başlar.
    fs.rmSync(CRAWL_STATE, { force: true });
    state.turSorunlari = [];
  }

  const tmp = `/tmp/keddy-qa-${stamp}`;
  let r = runOnce(tmp + '-a', newBuild);
  let problems = (r.failed || []).length + (r.consoleErrors || []).length;
  let confirmed = r;
  // Hepsi zaten bilinen sorunlarsa ikinci tura gerek yok: tam test ~10 dk sürüyor, iki tur saatlik 15 dk sınırını aşıyordu (28 Aralık).
  const norm = (x) => String(x).replace(/\d+/g, '#');
  const known = new Set(((state.sorunlar && state.sorunlar.test) || []).map(norm));
  const onlyKnown = problems && !(r.consoleErrors || []).length && (r.failed || []).every((f) => known.has(norm(f.name)));
  // Tam test ~9-10 dk; ikinci tur saatlik 15 dk sınırına sığmıyor ve yarıda kesilince test hesabı canlıda kalıyordu.
  // Süre yetmiyorsa ikinci tura girme: bulguları tek turla bildir, gözle doğrulansın.
  const elapsedMin = (Date.now() - now.getTime()) / 60000;
  const roomForSecond = elapsedMin < 4;
  if (problems && !onlyKnown && roomForSecond) {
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

  const c = compare(state, 'test', [...confirmed.failed.map((f) => f.name), ...confirmed.consoleErrors], true);
  const fresh = new Set(c.fresh);

  let evidence = null;
  if (fresh.size || accountLeft) {
    evidence = path.join(DIR, 'sorun-' + stamp);
    fs.mkdirSync(evidence, { recursive: true });
    for (const d of [tmp + '-a', tmp + '-b']) {
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d)) fs.copyFileSync(path.join(d, f), path.join(evidence, path.basename(d).slice(-1) + '-' + f));
    }
  }

  state = { ...state, lastBuild: live.build, lastFullRun: now.toISOString(), lastResult: problems ? 'sorun' : 'temiz', lastPassed: `${r.passed}/${r.total}` };
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));

  console.log(JSON.stringify({
    action: accountLeft ? 'sorun' : c.action,
    test: 'canli-test',
    build: live.build,
    newBuild,
    commentTested: newBuild,
    passed: `${r.passed}/${r.total}`,
    skipped: r.skipped || [],
    failed: confirmed.failed.filter((f) => fresh.has(f.name)).map((f) => `${f.name}: ${f.error}`),
    consoleErrors: confirmed.consoleErrors.filter((e) => fresh.has(e)),
    solved: c.solved,
    stillOpen: state.sorunlar.test.filter((n) => !fresh.has(n)),
    waitingForUpload: problems ? await waitingForUpload() : undefined,
    warnings: r.warnings || [],
    testAccountLeftOver: accountLeft ? [r.testUser, confirmed.secondRunUser].filter(Boolean) : [],
    evidence,
  }));
})();
