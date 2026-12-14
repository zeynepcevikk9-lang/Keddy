import { useMemo } from 'react';

const COLORS = ['#FF8B6E', '#FFC44D', '#1FA89B', '#8ED3F5', '#B9A5F2', '#F2707F'];

/** Yakalama anı: kartın arkasından fışkıran konfeti ve yıldızlar (yalnızca bir kez oynar; hareket azaltmada görünmez). */
export function Celebrate({ seed = 1 }: { seed?: number }) {
  const bits = useMemo(() => {
    let x = seed * 9301 + 49297;
    const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: 34 }, (_, i) => {
      const angle = (i / 34) * Math.PI * 2 + rnd() * 0.4;
      const dist = 120 + rnd() * 120;
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist * 0.8 - 40,
        rot: Math.round(rnd() * 720 - 360),
        color: COLORS[i % COLORS.length],
        star: i % 4 === 0,
        delay: Math.round(rnd() * 120),
        size: 7 + Math.round(rnd() * 7),
      };
    });
  }, [seed]);
  return (
    <div className="celebrate-burst" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className={b.star ? 'cf star' : 'cf'}
          style={{
            ['--dx' as string]: `${b.dx}px`,
            ['--dy' as string]: `${b.dy}px`,
            ['--rot' as string]: `${b.rot}deg`,
            ['--c' as string]: b.color,
            ['--s' as string]: `${b.size}px`,
            animationDelay: `${b.delay}ms`,
          }}
        >
          {b.star ? '✦' : ''}
        </span>
      ))}
    </div>
  );
}
