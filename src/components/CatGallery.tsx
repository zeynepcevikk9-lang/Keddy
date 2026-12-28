import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { type TKey, useT } from '../i18n';
import { coverOnly, type GalleryPhoto, step } from '../lib/gallery';
import { ruleError } from '../lib/matching';
import { useFmtDate } from './Postcard';
import './gallery.css';

export type Gallery = { items: GalleryPhoto[]; urls: Record<string, string>; ready: boolean; reload: () => void; setItems: (f: (g: GalleryPhoto[]) => GalleryPhoto[]) => void };

/** Bir kedinin galerisi. Sunucuda galeri yoksa (0015) yalnızca kapak döner. */
export function useGallery(cat: Pick<Cat, 'id' | 'photoPath'> | null | undefined): Gallery {
  const { sightings } = useApp();
  const id = cat?.id ?? '';
  const cover = cat?.photoPath ?? null;
  // Bu kediyi yeniden görünce (yeni fotoğraf) galeri yenilensin.
  const mineCount = sightings.filter((s) => s.catId === id).length;
  const [items, setItemsState] = useState<GalleryPhoto[]>(() => coverOnly(cover));
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setReady(false);
    store
      .catGallery(id)
      .catch(() => null)
      .then((g) => {
        if (!alive) return;
        setItemsState(g ?? coverOnly(cover));
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [id, cover, mineCount, tick]);
  useEffect(() => {
    let alive = true;
    const missing = items.filter((p) => !urls[p.path]);
    if (!missing.length) return;
    Promise.all(missing.map(async (p) => [p.path, await store.photoUrl(p.path, true).catch(() => '')] as const)).then((pairs) => {
      if (alive) setUrls((u) => ({ ...u, ...Object.fromEntries(pairs.filter(([, url]) => url)) }));
    });
    return () => {
      alive = false;
    };
  }, [items, urls]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { items, urls, ready, reload, setItems: setItemsState };
}

function useFmtDay() {
  const fmt = useFmtDate();
  return (day: string | null) => (day ? fmt(`${day}T12:00:00Z`) : '');
}

/** Yatay kaydırmalı küçük fotoğraflar. */
export function GalleryStrip({ g, name, onOpen, compact }: { g: Gallery; name: string; onOpen: (i: number) => void; compact?: boolean }) {
  const t = useT();
  return (
    <ul className={`gal-strip ${compact ? 'compact' : ''}`} aria-label={t('gal.stripLabel', { name })}>
      {g.items.map((p, i) => (
        <li key={p.path}>
          <button
            type="button"
            className={`gal-thumb ${p.hidden && !p.cover ? 'is-hidden' : ''}`}
            onClick={() => onOpen(i)}
            aria-label={t('gal.open', { n: i + 1, total: g.items.length, name })}
          >
            {g.urls[p.path] ? <img src={g.urls[p.path]} alt="" loading="lazy" decoding="async" /> : <span className="shimmer" />}
            {p.cover && <span className="gal-tag">{t('gal.cover')}</span>}
            {!p.cover && p.mine && <span className="gal-tag mine">{p.hidden ? t('gal.hiddenTag') : t('gal.mineTag')}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Tam ekran galeri: kaydır, oklar ya da klavyeyle gez; kendi fotoğrafını gizle, başkasınınkini bildir. */
export function GalleryLightbox({ g, name, start, onClose }: { g: Gallery; name: string; start: number; onClose: () => void }) {
  const t = useT();
  const fmtDay = useFmtDay();
  const { needAccount } = useApp();
  const [index, setIndex] = useState(() => step(start, 0, g.items.length));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [confirmReport, setConfirmReport] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const items = g.items;
  const cur = items[index];
  // Tam ekranda küçük kopya değil, asıl fotoğraf.
  const [full, setFull] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    Promise.all(items.map(async (p) => [p.path, await store.photoUrl(p.path).catch(() => '')] as const)).then((all) => alive && setFull(Object.fromEntries(all)));
    return () => {
      alive = false;
    };
  }, [items]);

  const go = useCallback(
    (i: number, smooth = true) => {
      const el = trackRef.current;
      const next = step(i, 0, items.length);
      setIndex(next);
      setNote('');
      setConfirmReport(false);
      el?.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    },
    [items.length],
  );
  // Açılışta seçilen kareye atla.
  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = index * el.clientWidth;
    // yalnızca ilk çizimde
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, onClose]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => prev?.focus();
  }, []);
  useEffect(() => {
    if (!cur && items.length) setIndex(items.length - 1);
    if (!items.length) onClose();
  }, [cur, items.length, onClose]);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) {
      setIndex(step(i, 0, items.length));
      setNote('');
      setConfirmReport(false);
    }
  };

  const fail = (e: unknown) => {
    const code = ruleError(e);
    setNote(code ? t(`rule.${code}` as TKey) : t('common.error', { msg: (e as Error).message }));
  };
  const toggleHidden = async () => {
    if (!cur?.id) return;
    setBusy(true);
    try {
      await store.setPhotoHidden(cur.id, !cur.hidden);
      const path = cur.path;
      g.setItems((all) => all.map((p) => (p.path === path ? { ...p, hidden: !p.hidden } : p)));
      setNote(cur.hidden ? t('gal.shownNow') : t('gal.hiddenNow'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const report = async () => {
    if (!cur?.id) return;
    setBusy(true);
    try {
      const r = await store.reportPhoto(cur.id);
      setConfirmReport(false);
      if (r === 'hidden') {
        const path = cur.path;
        g.setItems((all) => all.filter((p) => p.path !== path));
      }
      setNote(r === 'hidden' ? t('gal.reportHidden') : t('gal.reported'));
    } catch (e) {
      setConfirmReport(false);
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  if (!cur) return null;
  const alt = t('sheet.photoAlt', { name });
  const who = cur.cover ? t('gal.coverLong') : cur.mine ? t('gal.mineLong') : t('gal.someone');
  return createPortal(
    <div className="lightbox gal-lightbox" role="dialog" aria-modal="true" aria-label={t('gal.title', { name })}>
      <div className="gal-track" ref={trackRef} onScroll={onScroll} onClick={(e) => e.target === e.currentTarget && onClose()}>
        {items.map((p, i) => (
          <div className="gal-slide" key={p.path} onClick={(e) => e.target === e.currentTarget && onClose()} aria-hidden={i !== index}>
            {Math.abs(i - index) <= 1 && full[p.path] ? <img src={full[p.path]} alt={alt} decoding="async" /> : <span className="shimmer" />}
          </div>
        ))}
      </div>
      <button ref={closeRef} className="iconbtn lightbox-close" onClick={onClose} aria-label={t('common.close')}>
        ×
      </button>
      {items.length > 1 && (
        <>
          <button className="iconbtn gal-nav prev" onClick={() => go(index - 1)} disabled={index === 0} aria-label={t('gal.prev')}>
            ‹
          </button>
          <button className="iconbtn gal-nav next" onClick={() => go(index + 1)} disabled={index === items.length - 1} aria-label={t('gal.next')}>
            ›
          </button>
        </>
      )}
      <div className="gal-caption" aria-live="polite">
        <div className="gal-caption-row">
          <span className="gal-count">{t('gal.counter', { n: index + 1, total: items.length })}</span>
          <span className="grow">
            {who}
            {cur.day ? ` · ${fmtDay(cur.day)}` : ''}
          </span>
          {cur.mine && cur.id && !cur.cover && (
            <button className="btn btn-small gal-act" onClick={toggleHidden} disabled={busy}>
              {cur.hidden ? t('gal.show') : t('gal.hide')}
            </button>
          )}
          {!cur.mine && cur.id && !confirmReport && (
            // Galeri bütün ekranı örter: misafirde önce kapanır, pencere arkada kalmasın.
            <button className="btn btn-small gal-act ghost" onClick={() => (needAccount() ? onClose() : setConfirmReport(true))} disabled={busy}>
              {t('gal.report')}
            </button>
          )}
        </div>
        {cur.mine && cur.hidden && !cur.cover && <p className="gal-note">{t('gal.hiddenHint')}</p>}
        {cur.mine && cur.cover && <p className="gal-note">{t('gal.coverHint')}</p>}
        {confirmReport && (
          <div className="gal-confirm">
            <span className="grow">{t('gal.reportAsk')}</span>
            <button className="btn btn-small gal-act" onClick={report} disabled={busy}>
              {t('gal.reportYes')}
            </button>
            <button className="btn btn-small gal-act ghost" onClick={() => setConfirmReport(false)}>
              {t('gal.cancel')}
            </button>
          </div>
        )}
        {note && <p className="gal-note">{note}</p>}
      </div>
    </div>,
    document.body,
  );
}

/** Kedi sayfasındaki galeri bölümü. */
export function CatGalleryPanel({ cat, name }: { cat: Cat; name: string }) {
  const t = useT();
  const g = useGallery(cat);
  const [open, setOpen] = useState<number | null>(null);
  if (!g.items.length) return null;
  const hiddenMine = g.items.filter((p) => p.mine && p.hidden && !p.cover).length;
  const hasMine = g.items.some((p) => p.mine);
  return (
    <section className="panel gal-panel">
      <h2>
        {t('gal.heading')} <span className="gal-total">{t('gal.photos', { n: g.items.length })}</span>
      </h2>
      <p className="muted small">{g.items.length > 1 ? t('gal.sub') : t('gal.empty')}</p>
      <GalleryStrip g={g} name={name} onOpen={setOpen} />
      {hasMine && <p className="muted tiny">{hiddenMine ? t('gal.privacyHidden', { n: hiddenMine }) : t('gal.privacy')}</p>}
      {open !== null && <GalleryLightbox g={g} name={name} start={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
