import { useEffect, useMemo, useState } from 'react';
import { loadSeen, useSeen } from '../lib/lastSeen';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import { liveItems, type RecentSighting } from '../lib/liveFeed';
import { isCalm } from '../lib/motion';
import './live.css';

const TURN_MS = 5000;
const NONE: RecentSighting[] = [];

/** Keşfet açılmadan önce de çağrılır (App.tsx). */
export const loadRecent = () => loadSeen('recent', () => store.recentActivity());

/** Tek satır: sırayla değişen küçük haberler. Haber yoksa hiç görünmez; dokununca kedi haritada açılır. */
export function LiveLine() {
  const t = useT();
  const { cats, session } = useApp();
  const recent = useSeen('recent', () => store.recentActivity()) ?? NONE;
  const items = useMemo(() => liveItems(recent, cats, session.userId), [recent, cats, session.userId]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2 || isCalm()) return;
    const id = window.setInterval(() => setI((n) => n + 1), TURN_MS);
    return () => window.clearInterval(id);
  }, [items.length]);
  if (!items.length) return null;
  const { cat, kind } = items[i % items.length];
  return (
    <a className="live-line" href={`#/map/cat-${cat.id}`}>
      <span className="live-dot" aria-hidden="true" />
      <span key={cat.id} className="live-text">{t(`live.${kind}` as TKey, { name: cat.name, area: cat.area })}</span>
    </a>
  );
}
