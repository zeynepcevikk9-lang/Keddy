// Küçük kedi detayları: seri patisi, boş ekran çizimleri, liste sonundaki kedi ve kaydırınca beliren pati izleri.
// Hepsi süs: ekran okuyucuya görünmez, "Animasyonları azalt" açıksa hareket etmez.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { isCalm } from '../lib/motion';
import { pawFill } from '../lib/pawStreak';
import './catdetails.css';

const PAW = [
  [20, 27.5, 9, 7.5],
  [8.5, 18, 3.6, 4.6],
  [15.5, 10.5, 3.7, 4.9],
  [24.5, 10.5, 3.7, 4.9],
  [31.5, 18, 3.6, 4.6],
];

/** Günlük seri: seri uzadıkça dolan pati (7 günde tam). */
export function StreakPaw({ days, size = 24 }: { days: number; size?: number }) {
  const full = pawFill(days);
  return (
    <svg className="streak-paw" width={size} height={size} viewBox="2 2 36 36" aria-hidden="true">
      {PAW.map(([cx, cy, rx, ry], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="currentColor" fillOpacity={i < full ? 1 : 0} stroke="currentColor" strokeWidth="1.8" />
      ))}
    </svg>
  );
}

/** sleep: kıvrılmış uyuyan kedi (boş ekran). peek: duvarın arkasından bakan kedi (bulunamadı, hata). */
export function CatDoodle({ pose }: { pose: 'sleep' | 'peek' }) {
  return pose === 'sleep' ? (
    <svg className="cat-doodle" width="132" height="72" viewBox="0 0 132 72" aria-hidden="true">
      <path fill="currentColor" d="M14 62C6 42 24 16 56 14c18-1 30 5 38 14l2-11 9 8c4-1 8-1 11 0l8-7 1 14c5 8 3 18-5 23-3 5-8 8-15 8H22c-4 0-7-1-8-1z" />
      <path className="cd-line" d="M101 43q4 3 8 0M115 42q3.5 3 7 0" />
      <path className="cd-line" d="M92 54C74 60 52 58 36 50" />
      <path className="cd-line" d="M58 30c-9 4-13 11-12 19" />
    </svg>
  ) : (
    <svg className="cat-doodle" width="132" height="72" viewBox="0 0 132 72" aria-hidden="true">
      <path fill="currentColor" d="M44 52c-4-12-3-22 1-29l1-17 13 9c5-1 9-1 14 0l13-9 1 17c4 7 5 17 1 29z" />
      <path className="cd-eye" d="M51.5 34a5 5 0 1 0 10 0 5 5 0 1 0-10 0M70.5 34a5 5 0 1 0 10 0 5 5 0 1 0-10 0" />
      <path fill="currentColor" d="M54.5 33.5a2.6 3.4 0 1 0 5.2 0 2.6 3.4 0 1 0-5.2 0M73.5 33.5a2.6 3.4 0 1 0 5.2 0 2.6 3.4 0 1 0-5.2 0" />
      <path className="cd-line" d="M64.5 42.5h3" />
      <path fill="currentColor" d="M4 54h124v4H4z" />
      <path fill="currentColor" d="M30 50h12a6 6 0 0 1 6 6v5a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4v-5a6 6 0 0 1 6-6zM90 50h12a6 6 0 0 1 6 6v5a4 4 0 0 1-4 4H88a4 4 0 0 1-4-4v-5a6 6 0 0 1 6-6z" />
      <path className="cd-line" d="M33 60v4M39 60v4M93 60v4M99 60v4" />
    </svg>
  );
}

/** Boş ya da hatalı ekran: küçük kedi, kısa cümle, en çok bir düğme. */
export function EmptyState({ pose = 'sleep', title, text, children }: { pose?: 'sleep' | 'peek'; title?: string; text?: string; children?: ReactNode }) {
  return (
    <section className="empty-state">
      <CatDoodle pose={pose} />
      {title && <h2>{title}</h2>}
      {text && <p className="muted">{text}</p>}
      {children}
    </section>
  );
}

/** Listenin sonu: arkası dönük küçük kedi, görününce birkaç kez kuyruk sallar. */
export function ListEnd() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.8 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`list-end${seen ? ' wag' : ''}`} aria-hidden="true">
      <svg width="52" height="52" viewBox="0 0 64 64">
        <path className="le-tail" d="M42 57C54 59 60 51 56 42c-2-5 0-9 4-9" />
        <path fill="currentColor" d="M22.5 13 22 3l7.5 5.3a14 14 0 0 1 5 0L42 3l-.5 10c2 5 .5 10-3 12.5C45 32 49 44 48 56c0 3-2 4-4 4H20c-2 0-4-1-4-4-1-12 3-24 9.5-30.5C22 23 20.5 18 22.5 13z" />
      </svg>
    </div>
  );
}

const STEP = 64; // iki pati arası (piksel)
const MAX_PAWS = 9;

/** Sayfa kaydıkça içeriğin arkasında yürüyen kedinin izleri: tek tek belirir ve silinir. */
export function PawTrail() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const screen = box?.closest('.screen');
    if (!box || !screen) return;
    let last = screen.scrollTop;
    let n = 0;
    const onScroll = () => {
      const top = screen.scrollTop;
      const moved = top - last;
      if (Math.abs(moved) < STEP) return;
      last = top;
      if (isCalm()) return;
      const down = moved > 0;
      const y = top + screen.clientHeight * (down ? 0.62 : 0.3);
      const sway = Math.cos(y / 150) * 18; // yolun eğimi (derece)
      const x = 70 + Math.sin(y / 150) * 10 + (n++ % 2 ? 3.5 : -3.5); // başlıkların sağındaki boşluk
      const paw = document.createElement('i');
      paw.style.cssText = `left:${x.toFixed(1)}%;top:${Math.round(y)}px;rotate:${Math.round(down ? 180 - sway : -sway)}deg`;
      paw.addEventListener('animationend', () => paw.remove());
      box.append(paw);
      while (box.childElementCount > MAX_PAWS) box.firstElementChild!.remove();
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => screen.removeEventListener('scroll', onScroll);
  }, []);
  return <div ref={ref} className="paw-trail" aria-hidden="true" />;
}
