import { useEffect, useId, useMemo, useRef } from 'react';
import { bosphorusSvg } from '../lib/bosphorus';

/**
 * Hareketli "Boğaz'da gün batımı" sahnesi. Ekranda görünmüyorsa ya da sekme gizliyse
 * animasyonlar durur (pil dostu); "hareketi azalt" tercihinde hiç oynamaz (SVG'nin kendi stili).
 */
export function Bosphorus({ className, cat = true, label }: { className?: string; cat?: boolean; label?: string }) {
  const id = `bz${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const html = useMemo(
    () => bosphorusSvg({ id, cat, attrs: label ? `role="img" aria-label="${label.replace(/"/g, '')}"` : 'aria-hidden="true"' }),
    [id, cat, label],
  );
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = el.current;
    const svg = box?.querySelector('svg');
    if (!box || !svg) return;
    let onScreen = true;
    const apply = () => svg.classList.toggle('paused', !onScreen || document.hidden);
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([e]) => {
          onScreen = e.isIntersecting;
          apply();
        })
      : null;
    io?.observe(box);
    document.addEventListener('visibilitychange', apply);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', apply);
    };
  }, [html]);
  return <div ref={el} className={`bosphorus ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
