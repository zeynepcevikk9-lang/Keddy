import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { type TKey, useT } from '../i18n';
import { catchReward } from '../lib/catchReward';
import { hoodRaised } from '../lib/cardRarity';
import { levelProgress } from '../lib/levels';
import { atlasFound, catAtlas } from '../lib/catAtlas';
import { buzz } from '../lib/feel';
import { isCalm } from '../lib/motion';
import './catchreward.css';

const COUNT_MS = 900;

/** 0'dan hedefe sayan rakam; hareket azaltılmışsa doğrudan hedefi gösterir. */
function useCountUp(to: number): number {
  const [n, setN] = useState(() => (isCalm() ? to : 0));
  useEffect(() => {
    if (isCalm()) {
      setN(to);
      return;
    }
    let id = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setN(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return n;
}

/** Yakalamadan hemen sonra: kazanılan puan, dolan seviye çubuğu ve bu kareyle biten görev. */
export function CatchRewardStrip({ catId, quiet = false }: { catId: string; quiet?: boolean }) {
  const t = useT();
  const { cats, sightings, session } = useApp();
  const r = useMemo(() => catchReward(sightings, cats, session.userId, catId), [sightings, cats, session.userId, catId]);
  const gained = r?.gained ?? 0;
  const [silent] = useState(quiet); // kart açılışı varsa titreşim kart dönerken gelir
  const n = useCountUp(gained);
  const now = levelProgress(r?.after ?? 0);
  const was = levelProgress(r?.before ?? 0);
  // Seviye atlandıysa çubuk yeni seviyenin başından dolar.
  const from = was.level === now.level ? was.frac : 0;
  const [frac, setFrac] = useState(() => (isCalm() ? now.frac : from));
  useEffect(() => {
    const id = window.setTimeout(() => setFrac(now.frac), 250);
    return () => window.clearTimeout(id);
  }, [now.frac]);
  useEffect(() => {
    if (gained > 0 && !silent) buzz([18, 60, 30]);
  }, [gained, silent]);
  const slots = catAtlas(cats, sightings);
  const slot = slots.find((s) => s.mine === 1 && s.firstCat?.id === catId);
  const raised = useMemo(() => hoodRaised(cats, sightings, catId), [cats, sightings, catId]);
  const area = cats.find((c) => c.id === catId)?.area ?? '';
  if (!r || gained <= 0) return null;
  return (
    <section className="catch-reward" aria-label={t('catchReward.label', { n: gained })}>
      <div className="cr-row" aria-hidden="true">
        <strong className="cr-points">+{n}</strong>
        <span className="grow">
          <span className="cr-level">
            <b>{t('level.short', { n: now.level })}</b>
            {!now.max && <span className="muted">{t('catchReward.left', { xp: now.left })}</span>}
          </span>
          <span className="cr-bar"><span style={{ width: `${Math.round(frac * 100)}%` }} /></span>
        </span>
      </div>
      {slot && (
        <a className="cr-task" href="#/collection">
          <span className={`coat-dot coat-${slot.coat}`} aria-hidden="true" />
          <span className="grow">{t('atlas.new', { coat: t(`coat.${slot.coat}` as TKey) })}</span>
          <span className="muted">{atlasFound(slots)}/{slots.length}</span>
        </a>
      )}
      {raised && (
        <a className="cr-task" href="#/collection">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /></svg>
          <span>{t('catchReward.rarity', { area, rarity: t(`kc.rarity.${raised}` as TKey) })}</span>
        </a>
      )}
      {r.tasksDone.length > 0 && (
        <a className="cr-task" href="#/tasks">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          <span>{t('catchReward.task')}: {t(`tasks.${r.tasksDone[0]}` as TKey)}{r.tasksDone.length > 1 ? ` +${r.tasksDone.length - 1}` : ''}</span>
        </a>
      )}
    </section>
  );
}
