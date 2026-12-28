// Açılış animasyonu: karanlıkta iki kedi gözü açılır, göz bebeği Boğaz'a dönüşür, harita ve kediler belirir.
// vite.config.ts bu dosyayı index.html'e satır içi basar: uygulama paketi inmeden oynamaya başlar.
// Kaldırmayı src/lib/intro.ts yapar; ne kadar oynadığını window.keddyIntro'dan okur.
(function () {
  const box = document.getElementById('intro');
  const canvas = box && box.querySelector('canvas');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;

  const END = 3; // saniye: ilk açılışın son karesi
  const OPEN = 0.7; // gözlerin açık durduğu an: sonraki açılışlar burada kalır
  let first = true;
  let calm = false;
  try {
    first = !localStorage.getItem('%SEEN_KEY%');
    calm = localStorage.getItem('keddy.calm') === '1';
  } catch (e) {
    /* gizli sekme */
  }
  calm = calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

  const C = {
    dark: '#1d1310', head: '#2f201a', pupil: '#120b09', iris: ['#f0d3a8', '#c9784f', '#7d3222'],
    land: '#e8dccb', sea: '#64727a', street: '#cbb9a5', brick: '#98402b', cream: '#f8f2e7',
  };
  const CAT = new Path2D('%CAT_BODY%');
  const TAIL = new Path2D('%CAT_TAIL%');

  // ---- ölçü: sahne 390x844 çizilir ve ekrana sığdırılır; artan yerlere de çizim taşar ----
  const W = 390;
  const H = 844;
  let left = 0;
  let top = 0;
  let vw = W;
  let vh = H;
  function resize() {
    const w = innerWidth || W;
    const h = innerHeight || H;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const s = Math.min(w / W, h / H);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    vw = w / s;
    vh = h / s;
    left = (W - vw) / 2;
    top = (H - vh) / 2;
    ctx.setTransform(s * dpr, 0, 0, s * dpr, -left * s * dpr, -top * s * dpr);
  }
  const fill = (color) => {
    ctx.fillStyle = color;
    ctx.fillRect(left, top, vw, vh);
  };

  // ---- zamanlama ----
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (t, a, b) => {
    const x = clamp((t - a) / (b - a));
    // Kayan nokta yuvarlaması 1'i az farkla aşabiliyor (1.000000000000002): horn() bir parça fazla çizip çöküyordu.
    return clamp(x * x * x * (x * (x * 6 - 15) + 10));
  };
  const pop = (t, a) => {
    const x = clamp((t - a) / 0.4);
    return x ? 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2) : 0;
  };
  const mix = (a, b, k) => {
    const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return `rgb(${[1, 3, 5].map((i) => Math.round(lerp(ch(a, i), ch(b, i), k))).join()})`;
  };

  // ---- harita: Boğaz kıyıları (boylam, enlem), kabaca gerçek yerlerinde ----
  const geo = (pts) => pts.map(([lng, lat]) => [195 + (lng - 29.045) * 2310, (41.235 - lat) * 3070 + 12]);
  function smooth(a) {
    const out = [];
    for (let i = 0; i < a.length - 1; i++) {
      const [p, q, r, s] = [a[Math.max(0, i - 1)], a[i], a[i + 1], a[Math.min(a.length - 1, i + 2)]];
      for (let j = 0; j < 5; j++) {
        const u = j / 5;
        out.push([0, 1].map((k) => 0.5 * (2 * q[k] + (r[k] - p[k]) * u + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * u * u + (3 * q[k] - p[k] - 3 * r[k] + s[k]) * u * u * u)));
      }
    }
    out.push(a[a.length - 1]);
    return out;
  }
  // Yumuşatmadan sonra kıyı uçları uzağa çekilir ki geniş ekranda da kenara kadar sürsün.
  function coast(pts, from, to) {
    const out = smooth(geo(pts));
    [out[0]] = geo([from]);
    [out[out.length - 1]] = geo([to]);
    return out;
  }
  // İki kıyının nokta sayısı eşit olmalı: göz bebeğinin iki kenarı bunlara dönüşür.
  const WEST = coast([[28.93, 41.3], [29.06, 41.245], [29.111, 41.235], [29.108, 41.213], [29.075, 41.18], [29.057, 41.167], [29.043, 41.158], [29.05, 41.146], [29.057, 41.137], [29.072, 41.122], [29.058, 41.113], [29.057, 41.102], [29.056, 41.085], [29.044, 41.077], [29.043, 41.066], [29.027, 41.047], [29.008, 41.041], [28.993, 41.033], [28.978, 41.023], [28.986, 41.015], [28.984, 41.005], [28.96, 41.002], [28.92, 40.99], [28.86, 40.975]], [28.93, 41.3], [28.3, 40.968]);
  const EAST = coast([[29.32, 41.27], [29.2, 41.232], [29.152, 41.219], [29.128, 41.203], [29.09, 41.176], [29.082, 41.16], [29.094, 41.145], [29.096, 41.132], [29.091, 41.117], [29.082, 41.107], [29.067, 41.1], [29.067, 41.083], [29.059, 41.074], [29.053, 41.054], [29.043, 41.044], [29.03, 41.036], [29.013, 41.027], [29.007, 41.02], [29.01, 41.01], [29.018, 40.997], [29.023, 40.98], [29.037, 40.967], [29.07, 40.957], [29.13, 40.93]], [29.7, 41.3], [29.6, 40.86]);
  const HORN = geo([[28.985, 41.019], [28.973, 41.021], [28.962, 41.027], [28.949, 41.035], [28.943, 41.043], [28.934, 41.049]]);
  const PINS = geo([[29.002, 41.062], [29.075, 41.018], [29.115, 41.075], [29.02, 41.125], [29.075, 40.985]]);
  const STREETS = [];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 230; i++) {
    const x = lerp(-600, 990, rnd());
    const y = lerp(-120, 960, rnd());
    const a = rnd() * 3;
    const l = 60 + rnd() * 120;
    STREETS.push([x, y, x + Math.cos(a) * l * 0.5 + rnd() * 40 - 20, y + Math.sin(a) * l * 0.5, x + Math.cos(a + 0.4) * l, y + Math.sin(a + 0.4) * l]);
  }

  function head() {
    ctx.fillStyle = C.head;
    ctx.fill(new Path2D('M-138 20C-150-40-150-110-132-178C-100-150-74-122-56-104Q0-122 56-104C74-122 100-150 132-178C150-110 150-40 138 20C126 96 60 132 0 134C-60 132-126 96-138 20'));
    ctx.fillStyle = ctx.strokeStyle = C.dark;
    ctx.fill(new Path2D('M-13 62Q0 57 13 62Q8 74 0 77Q-8 74-13 62'));
    ctx.lineWidth = 2.4;
    ctx.stroke(new Path2D('M0 77V87Q-10 98-24 92M0 87Q10 98 24 92'));
  }

  /** Bir göz: side -1 sol, 1 sağ. open: kapak açıklığı, tilt: eğiklik, slit: göz bebeği burada mı çizilsin. */
  function eye(side, open, tilt, slit, fibers) {
    ctx.save();
    ctx.rotate(-side * 0.14 * tilt);
    const up = -54 * open;
    const down = 46 * open;
    const lid = new Path2D();
    lid.moveTo(-side * 50, 10);
    lid.bezierCurveTo(-side * 30, up, side * 24, up - 6 * open, side * 52, -6);
    lid.bezierCurveTo(side * 38, down, -side * 18, down + 8 * open, -side * 50, 10);
    lid.closePath();
    if (open > 0.02) {
      ctx.save();
      ctx.clip(lid);
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 53);
      C.iris.forEach((c, i) => g.addColorStop(i / 2, c));
      ctx.fillStyle = g;
      ctx.fillRect(-60, -60, 120, 120);
      ctx.lineWidth = 0.7;
      ctx.globalAlpha = 0.38 * fibers;
      for (let i = 0; i < 72; i++) {
        const a = (i * Math.PI) / 36 + 0.03 * Math.sin(i * 5);
        const r1 = 13 + 5 * Math.sin(i * 7.3);
        const r2 = 36 + 9 * Math.sin(i * 3.1);
        ctx.strokeStyle = C.iris[i % 2 ? 2 : 0];
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a + 0.05) * r2, Math.sin(a + 0.05) * r2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (slit) {
        ctx.rotate(side * 0.14 * tilt);
        ctx.fillStyle = C.pupil;
        ctx.fill(new Path2D('M0-40Q18 0 0 40Q-18 0 0-40'));
      }
      ctx.restore();
    }
    ctx.strokeStyle = C.pupil;
    ctx.lineWidth = 3;
    ctx.stroke(lid);
    ctx.restore();
  }

  function horn(extra, color, k) {
    ctx.strokeStyle = color;
    const n = (HORN.length - 1) * k;
    for (let i = 0; i < n && i < HORN.length - 1; i++) {
      const f = Math.min(1, n - i);
      ctx.lineWidth = extra + 9 - i * 1.5;
      ctx.beginPath();
      ctx.moveTo(HORN[i][0], HORN[i][1]);
      ctx.lineTo(lerp(HORN[i][0], HORN[i + 1][0], f), lerp(HORN[i][1], HORN[i + 1][1], f));
      ctx.stroke();
    }
  }

  function pin([x, y], k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.fillStyle = C.brick;
    ctx.beginPath();
    ctx.arc(0, -26, 19, 0, 7);
    ctx.fill();
    ctx.fill(new Path2D('M-9-11L0 1L9-11'));
    ctx.translate(-15.3, -42.7);
    ctx.scale(0.066, 0.066);
    ctx.fillStyle = ctx.strokeStyle = C.cream;
    ctx.lineWidth = 15;
    ctx.fill(CAT);
    ctx.stroke(TAIL);
    ctx.restore();
  }

  function word(t) {
    ctx.font = "700 66px KeddyWord, 'Playfair Display', Georgia, serif";
    ctx.fillStyle = C.brick;
    let x = 128 - ctx.measureText('Keddy').width / 2;
    [...'Keddy'].forEach((ch, i) => {
      const k = 1 - Math.pow(1 - clamp((t - 2.2 - i * 0.07) / 0.45), 3);
      ctx.globalAlpha = k;
      ctx.fillText(ch, x, 150 + (1 - k) * 23);
      x += ctx.measureText(ch).width;
    });
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const EX = 74; // gözlerin ortadan uzaklığı
    const zoom = Math.pow(11.5, ease(t, 1, 1.95));
    const morph = ease(t, 1.42, 2.05); // göz bebeği -> Boğaz
    const map = ease(t, 1.55, 2.1); // iris -> kara
    const fx = lerp(0, EX, ease(t, 0.95, 1.45));
    const cy = lerp(400, 422, morph);
    const lid = ease(t, 0.2, 0.62) * (1 - 0.92 * Math.sin(Math.PI * clamp((t - 0.74) / 0.2)));
    ctx.lineCap = ctx.lineJoin = 'round';
    fill(C.dark);
    if (map < 1) {
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(zoom, zoom);
      ctx.translate(-fx, 0);
      ctx.globalAlpha = ease(t, 0, 0.55);
      head();
      ctx.globalAlpha = 1;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * EX, 0);
        eye(side, lid, 1 - morph, side < 0 || t < 1, 1 - map);
        ctx.restore();
      }
      ctx.restore();
    }
    if (map > 0) {
      ctx.globalAlpha = map;
      fill(C.land);
      ctx.strokeStyle = C.street;
      STREETS.forEach((s, i) => {
        if (Math.max(s[0], s[4]) < left - 40 || Math.min(s[0], s[4]) > left + vw + 40) return;
        ctx.lineWidth = i % 6 ? 1 : 2.2;
        ctx.beginPath();
        ctx.moveTo(s[0], s[1]);
        ctx.quadraticCurveTo(s[2], s[3], s[4], s[5]);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    if (t >= 1) {
      const n = WEST.length - 1;
      const sx = W / 2 + (EX - fx) * zoom;
      const halfW = lerp(9, 5.5, ease(t, 1, 1.35)) * zoom;
      const halfH = 40 * zoom * lerp(1, 2.6, ease(t, 1.42, 1.68));
      const strait = new Path2D();
      const edge = (coast, dir, i) => {
        const s = (i / n) * 2 - 1;
        strait.lineTo(lerp(sx + dir * halfW * (1 - s * s), coast[i][0], morph), lerp(cy + s * halfH, coast[i][1], morph));
      };
      for (let i = 0; i <= n; i++) edge(WEST, -1, i);
      for (let i = n; i >= 0; i--) edge(EAST, 1, i);
      strait.closePath();
      const sea = mix(C.pupil, C.sea, map);
      const h = ease(t, 1.95, 2.3);
      horn(4, C.brick, h);
      ctx.globalAlpha = map;
      ctx.strokeStyle = C.brick;
      ctx.lineWidth = 4;
      ctx.stroke(strait);
      ctx.globalAlpha = 1;
      ctx.fillStyle = sea;
      ctx.fill(strait);
      horn(0, sea, h);
    }
    if (morph < 1 && lid > 0.5) {
      // gözdeki parıltı
      ctx.globalAlpha = (1 - morph) * clamp(lid * 2 - 1);
      ctx.fillStyle = '#fff';
      for (const x of [-EX, EX]) {
        ctx.beginPath();
        ctx.arc(W / 2 + (x - fx - 11) * zoom, cy - 15 * zoom, 4.6 * zoom, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    PINS.forEach((p, i) => {
      const k = pop(t, 2.05 + i * 0.07);
      if (k > 0) pin(p, k);
    });
    if (t > 2.2) word(t);
  }

  // ---- oynatma ----
  let played = 0;
  let last = 0;
  const state = (window.keddyIntro = { first, calm, skipped: false, played: () => played * 1000 });
  box.addEventListener('click', () => (state.skipped = true));
  const still = () => draw(first ? END : OPEN);
  addEventListener('resize', () => {
    if (!box.isConnected) return;
    resize();
    if (calm) still();
    else render();
  });
  const render = () => {
    // Sonraki açılışlarda gözler açılır ve uygulama gelene kadar arada bir kırpılır.
    const t = first ? Math.min(played, END) : played < OPEN ? played : OPEN + Math.max(0, ((played - OPEN) % 2.4) - 2.15);
    draw(t);
  };
  function tick(now) {
    if (!box.isConnected) return;
    // Uygulama paketi yüklenirken takılma olursa animasyon atlamasın: kare başına en çok 60 ms ilerler.
    if (last) played += Math.min(0.06, (now - last) / 1000);
    last = now;
    render();
    requestAnimationFrame(tick);
  }
  resize();
  if (document.fonts) document.fonts.load('700 66px KeddyWord', 'Keddy').then(() => calm && box.isConnected && still(), () => {});
  if (calm) still();
  else requestAnimationFrame(tick);
})();
