// index.html içindeki açılış animasyonunu (#intro) kaldırır.
// İlk açılışta Boğaz sahnesi bütünüyle görünür (~2,4 sn); sonraki açılışlarda kısa tutulur.
// Dokununca hemen geçilir. Hareket azaltma tercihinde hiç beklenmez.

const SEEN_KEY = 'catstanbul.introSeen';
const start = typeof performance !== 'undefined' ? performance.now() : 0;
let done = false;

/** Ne kadar süre gösterileceği (ms). Saf fonksiyon, test edilir. */
export function introDuration(opts: { firstTime: boolean; reducedMotion: boolean }): number {
  if (opts.reducedMotion) return 0;
  return opts.firstTime ? 2400 : 700;
}

function removeIntro(el: HTMLElement) {
  if (done) return;
  done = true;
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* gizli sekme: önemli değil */
  }
  el.classList.add('intro-out');
  const remove = () => el.remove();
  el.addEventListener('transitionend', remove, { once: true });
  setTimeout(remove, 600); // transitionend gelmezse
}

/** Uygulama hazır olunca çağrılır; gerekirse en kısa gösterim süresini bekler. */
export function hideIntro() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('intro');
  if (!el || done) return;
  let firstTime = true;
  try {
    firstTime = !localStorage.getItem(SEEN_KEY);
  } catch {
    /* yoksay */
  }
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const wait = Math.max(0, introDuration({ firstTime, reducedMotion }) - (performance.now() - start));
  el.addEventListener('click', () => removeIntro(el), { once: true });
  setTimeout(() => removeIntro(el), wait);
}
