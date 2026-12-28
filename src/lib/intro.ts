// index.html içindeki açılış animasyonunu (#intro, src/intro/eye.js) kaldırır.
// İlk açılışta kedi gözü bütünüyle oynar (~3,2 sn); sonraki açılışlarda yalnızca gözler açılır.
// Dokununca hemen geçilir. Hareket azaltma tercihinde hiç beklenmez.

import { INTRO_SEEN_KEY } from './introKey';
import { isCalm } from './motion';

declare global {
  interface Window {
    /** src/intro/eye.js bırakır: animasyonun kendi saati (takılmada durur) ve erken dokunma. */
    keddyIntro?: { skipped: boolean; played: () => number };
  }
}

/** Animasyon hiç ilerlemese bile (arka plandaki sekme) uygulama bundan uzun kapalı kalmaz. */
const MAX_WAIT = 5000;
let done = false;

/** Ne kadar süre gösterileceği (ms). Saf fonksiyon, test edilir. */
export function introDuration(opts: { firstTime: boolean; reducedMotion: boolean }): number {
  if (opts.reducedMotion) return 0;
  return opts.firstTime ? 3200 : 700;
}

function removeIntro(el: HTMLElement) {
  if (done) return;
  done = true;
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* gizli sekme: önemli değil */
  }
  el.classList.add('intro-out');
  const remove = () => el.remove();
  el.addEventListener('transitionend', remove, { once: true });
  setTimeout(remove, 600); // transitionend gelmezse
}

/** Uygulama hazır olunca çağrılır; gerekirse animasyonun bitmesini bekler. */
export function hideIntro() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('intro');
  if (!el || done) return;
  let firstTime = true;
  try {
    firstTime = !localStorage.getItem(INTRO_SEEN_KEY);
  } catch {
    /* yoksay */
  }
  const duration = introDuration({ firstTime, reducedMotion: isCalm() });
  const deadline = performance.now() + MAX_WAIT;
  el.addEventListener('click', () => removeIntro(el), { once: true });
  const step = () => {
    if (done) return;
    const intro = window.keddyIntro;
    const left = !intro || intro.skipped ? 0 : duration - intro.played();
    if (left <= 0 || performance.now() >= deadline) removeIntro(el);
    else setTimeout(step, Math.min(left, 200));
  };
  step();
}
