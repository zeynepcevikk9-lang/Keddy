import { useId, useMemo } from 'react';
import { bosphorusSvg } from '../lib/bosphorus';

/**
 * Küçük İstanbul sahnesi (semt/rota kartları, sayfa başları): gün batımı göğü, duoton silüet
 * (Galata, Kız Kulesi, vapur; camiler uzakta soluk), martı ve dalga çizgileri. tint: göğün üst tonu.
 */
export function Scene({ tint, className, label, tower = false }: { variant?: 'dusk'; tint?: string; className?: string; label?: string; seed?: number; tower?: boolean }) {
  const id = `sc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const html = useMemo(() => bosphorusSvg({ id, sky: true, slice: true, tint, tower, attrs: label ? `role="img" aria-label="${label.replace(/"/g, '')}"` : 'aria-hidden="true"' }), [id, tint, label, tower]);
  return <div className={`scene ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Sayfa başı: küçük sinematik İstanbul şeridi ve üzerinde başlık. */
export function PageHero({ title, kicker, seed = 0, tint }: { title: string; kicker?: string; seed?: number; tint?: string }) {
  return (
    <section className="page-hero">
      <Scene variant="dusk" seed={seed} tint={tint} tower />
      <div className="page-hero-text">
        {kicker && <span className="kicker kicker-light">{kicker}</span>}
        <h1 className="display-sm">{title}</h1>
      </div>
    </section>
  );
}
