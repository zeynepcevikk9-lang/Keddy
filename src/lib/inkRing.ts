// Dokunulan yerde suya damlamış boya gibi yayılan ebru halkası. Yalnızca düğme ve bağlantılarda; haritada ve
// kamera ekranında yoktur. "Animasyonları azalt" açıksa hiç oluşmaz.
import { isCalm } from './motion';

export function watchInkRings(root: Document = document) {
  root.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target as Element | null;
      const frame = el?.closest?.('.app-frame');
      if (!frame || !el?.closest('a, button') || el.closest('.map, .catch-screen') || isCalm()) return;
      const box = frame.getBoundingClientRect();
      frame.querySelector('.ink-ring')?.remove();
      const ring = root.createElement('span');
      ring.className = 'ink-ring';
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = `${e.clientX - box.left}px`;
      ring.style.top = `${e.clientY - box.top}px`;
      ring.innerHTML = '<i></i><i></i><i></i>';
      frame.append(ring);
      window.setTimeout(() => ring.remove(), 900);
    },
    { passive: true },
  );
}
