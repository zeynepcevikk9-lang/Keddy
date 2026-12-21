import { useEffect, useMemo, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { type TKey, useT } from '../i18n';
import { type FollowedCat, seenLabel, withNews } from '../lib/follows';
import { CatSilhouette } from './Art';
import './follow.css';

export function BellIcon({ on, size = 18 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 1.8 6.2 2.5 7H3.5c.7-.8 2.5-2.5 2.5-7z" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" fill="none" />
    </svg>
  );
}

/** "Yeniden görüldü · 2 kişi · 3 saat önce" */
function useNewsLine() {
  const t = useT();
  const seen = useSeenText();
  return (f: FollowedCat) => t(f.fresh === 1 ? 'follow.newsLineOne' : 'follow.newsLineMany', { n: f.fresh, when: seen(f.lastSeen ?? f.seenAt) });
}

/** "Son görülme" metni (saat yuvarlanmış). */
export function useSeenText() {
  const t = useT();
  return (iso: string) => {
    const l = seenLabel(iso);
    return t(l.key as TKey, { n: l.n });
  };
}

/** Takip et / takiptesin düğmesi. Sunucu desteklemiyorsa (0014 yok) hiç görünmez. */
export function FollowButton({ catId, name, compact }: { catId: string; name: string; compact?: boolean }) {
  const t = useT();
  const { follows, followsOn, toggleFollow } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const on = follows.some((f) => f.catId === catId);
  useEffect(() => {
    if (!err) return;
    const id = window.setTimeout(() => setErr(''), 4000);
    return () => window.clearTimeout(id);
  }, [err]);
  if (!followsOn) return null;
  const click = async () => {
    setBusy(true);
    setErr('');
    try {
      await toggleFollow(catId, !on);
    } catch (e) {
      const m = (e as Error).message;
      setErr(m === 'follow_limit' ? t('follow.limit') : m === 'cat_gone' ? t('rule.cat_gone') : t('common.error', { msg: m }));
    } finally {
      setBusy(false);
    }
  };
  const label = on ? t('follow.unfollowAria', { name }) : t('follow.followAria', { name });
  return (
    <span className={`follow-wrap${compact ? ' compact' : ''}`}>
      <button
        type="button"
        className={`btn ${on ? 'follow-on' : 'btn-ghost'} follow-btn${compact ? ' iconish' : ''}`}
        aria-pressed={on}
        aria-label={label}
        title={on ? t('follow.onHint') : t('follow.hint')}
        disabled={busy}
        onClick={click}
      >
        <BellIcon on={on} />
        {!compact && <span>{on ? t('follow.following') : t('follow.follow')}</span>}
      </button>
      {err && (
        <span className="follow-err" role="alert">
          {err}
        </span>
      )}
    </span>
  );
}

/** Takip edilen kedinin haberi: "Yeniden görüldü · 2 kişi · 3 saat önce". */
export function FollowNews({ catId }: { catId: string }) {
  const t = useT();
  const seen = useSeenText();
  const line = useNewsLine();
  const { follows } = useApp();
  const f = follows.find((x) => x.catId === catId);
  if (!f) return null;
  if (f.fresh > 0 && f.lastSeen)
    return (
      <p className="follow-news fresh" role="status">
        <span className="follow-dot" aria-hidden="true" />
        {line(f)}
      </p>
    );
  if (f.lastSeen) return <p className="follow-news muted small">{t('follow.lastSeen', { when: seen(f.lastSeen) })}</p>;
  return <p className="follow-news muted small">{t('follow.waiting')}</p>;
}

function FollowRow({ f, cat, mine }: { f: FollowedCat; cat: Cat | null; mine: boolean }) {
  const t = useT();
  const seen = useSeenText();
  const line = useNewsLine();
  const photo = usePhoto(cat?.photoPath);
  const name = cat?.name ?? '…';
  return (
    <li>
      <a className={`follow-row${f.fresh > 0 ? ' fresh' : ''}`} href={mine ? `#/cat/${f.catId}` : `#/map/cat-${f.catId}`}>
        <span className="follow-avatar" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          {!photo && <CatSilhouette size={26} />}
        </span>
        <span className="grow">
          <strong>{name}</strong>
          <span className="muted small">
            {[cat?.area, f.fresh > 0 ? line(f) : f.lastSeen ? t('follow.lastSeen', { when: seen(f.lastSeen) }) : t('follow.waiting')]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        {f.fresh > 0 && <span className="follow-new">{t('follow.new')}</span>}
        <span aria-hidden="true">›</span>
      </a>
    </li>
  );
}

/** Koleksiyon › Takip: takip edilen kediler, haberi olanlar üstte. */
export function FollowingList() {
  const t = useT();
  const { follows, cats, sightings } = useApp();
  const known = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);
  // Listede olmayan (uzak/eski) kediler için tek tek getir.
  const [extra, setExtra] = useState<Record<string, Cat | null>>({});
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  useEffect(() => {
    let alive = true;
    for (const f of follows) {
      if (byId.has(f.catId) || f.catId in extra) continue;
      store
        .getCat(f.catId)
        .catch(() => null)
        .then((c) => alive && setExtra((x) => ({ ...x, [f.catId]: c })));
    }
    return () => {
      alive = false;
    };
  }, [follows, byId, extra]);
  const sorted = useMemo(() => {
    const news = withNews(follows);
    return [...news, ...follows.filter((f) => f.fresh === 0)];
  }, [follows]);

  if (follows.length === 0)
    return (
      <section className="empty-state follow-empty">
        <div className="empty-art follow-empty-art">
          <BellIcon on={false} size={54} />
        </div>
        <h2>{t('follow.emptyTitle')}</h2>
        <p className="muted">{t('follow.emptyBody')}</p>
        <a className="btn btn-primary" href="#/map">
          {t('follow.emptyCta')}
        </a>
      </section>
    );
  return (
    <section className="panel follow-list">
      <p className="muted small">{t('follow.listIntro')}</p>
      <ul>
        {sorted.map((f) => (
          <FollowRow key={f.catId} f={f} cat={byId.get(f.catId) ?? extra[f.catId] ?? null} mine={known.has(f.catId)} />
        ))}
      </ul>
      <p className="muted tiny">{t('follow.privacy')}</p>
    </section>
  );
}
