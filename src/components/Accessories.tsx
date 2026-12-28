import { type TKey, useT } from '../i18n';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../AppContext';
import { bondLevel } from '../lib/levels';
import { isCalm } from '../lib/motion';
import { ChevronIcon, LockIcon } from './Icons';
import { ACCESSORIES, accessoryById, isUnlocked, SLOTS, type Slot, svgDataUrl, type Worn } from '../lib/accessories';

/** Fotoğrafın üstündeki aksesuarlar (yalnızca dijital kart). */
export function AccessoryLayer({ worn, active }: { worn: Worn[]; active?: string | null }) {
  return (
    <>
      {worn.map((w) => {
        const def = accessoryById(w.id);
        if (!def) return null;
        return (
          <img
            key={w.id}
            className={`acc ${active === w.id ? 'acc-active' : ''}`}
            src={svgDataUrl(def.svg)}
            alt=""
            draggable={false}
            style={{ left: `${w.x}%`, top: `${w.y}%`, width: `${w.size}%`, ['--r' as string]: `${w.rot ?? 0}deg` }}
          />
        );
      })}
    </>
  );
}

/** Aksesuar bölümleri kapalı başlar: yalnızca başlık satırı görünür, dokununca açılır. */
function FoldPanel({ className, title, count, children }: { className: string; title: string; count: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`panel ${className}`}>
      <h2 className="acc-fold">
        <button type="button" className="acc-head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="grow">{title}</span>
          <span className="chip chip-static">{count}</span>
          <ChevronIcon />
        </button>
      </h2>
      {open && children}
    </section>
  );
}

export function AccessoryPanel({
  level,
  userLevel = 1,
  worn,
  active,
  onToggle,
  onSelect,
}: {
  level: number;
  userLevel?: number;
  worn: Worn[];
  active: string | null;
  onToggle: (id: string) => void;
  onSelect: (id: string | null) => void;
}) {
  const t = useT();
  const [cat, setCat] = useState<Slot | 'all'>('all');
  const openCount = ACCESSORIES.filter((a) => isUnlocked(a, level, userLevel)).length;
  const shown = cat === 'all' ? ACCESSORIES : ACCESSORIES.filter((a) => a.slot === cat);
  // açık olanlar önce, sonra açılacağı sıraya göre
  const order = (a: (typeof ACCESSORIES)[number]) => (isUnlocked(a, level, userLevel) ? 0 : 1000) + (a.minUserLevel ?? 0) * 10 + a.minLevel;
  return (
    <FoldPanel className="acc-panel" title={t('acc.title')} count={t('acc.count', { open: openCount, total: ACCESSORIES.length })}>
      <p className="muted small">{t('acc.intro')}</p>
      <div className="acc-tabs" role="tablist">
        {(['all', ...SLOTS] as const).map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} className={`acc-tab ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
            {t(`acc.cat.${c}` as TKey)}
          </button>
        ))}
      </div>
      <div className="acc-grid">
        {[...shown].sort((x, y) => order(x) - order(y)).map((a) => {
          const open = isUnlocked(a, level, userLevel);
          const userLocked = !!a.minUserLevel && userLevel < a.minUserLevel;
          const on = worn.some((w) => w.id === a.id);
          return (
            <button
              key={a.id}
              type="button"
              className={`acc-item ${on ? 'on' : ''} ${open ? '' : 'locked'}`}
              aria-pressed={on}
              disabled={!open}
              onClick={() => {
                onToggle(a.id);
                onSelect(on ? null : a.id);
              }}
            >
              <img src={svgDataUrl(a.svg)} alt="" />
              {!open && <span className="acc-lock" role="img" aria-label={t('acc.locked')}><LockIcon size={13} /></span>}
              <span className="acc-name">{t(`acc.${a.id}` as TKey)}</span>
              <span className="acc-sub">{open ? (on ? t('acc.wearing') : t('acc.wear')) : userLocked ? t('acc.opensUser', { n: a.minUserLevel! }) : t('acc.opensBond', { n: a.minLevel })}</span>
            </button>
          );
        })}
      </div>
      {worn.length > 0 && !active && (
        <div className="tagrow">
          {worn.map((w) => (
            <button key={w.id} type="button" className="chip" onClick={() => onSelect(w.id)}>
              {t('acc.move', { name: t(`acc.${w.id}` as TKey) })}
            </button>
          ))}
        </div>
      )}
    </FoldPanel>
  );
}

/** Seçili süsün ayarları: ekranın altında sabit durur, kart fotoğrafı hemen üstünde görünür kalır. */
export function AccessoryDock({
  item,
  onResize,
  onRotate,
  onDone,
}: {
  item: Worn;
  onResize: (id: string, size: number) => void;
  onRotate: (id: string, rot: number) => void;
  onDone: () => void;
}) {
  const t = useT();
  const name = t(`acc.${item.id}` as TKey);
  return createPortal(
    <section className="acc-dock" aria-label={name}>
      <div className="acc-dock-head">
        <div className="grow">
          <strong>{name}</strong>
          <p className="muted small">{t('acc.dragHint')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={onDone}>{t('acc.done')}</button>
      </div>
      <label className="acc-size">
        <span className="small">{t('acc.size')}</span>
        <input type="range" min={8} max={90} value={item.size} onChange={(e) => onResize(item.id, Number(e.target.value))} />
      </label>
      <label className="acc-size">
        <span className="small">{t('acc.rotate')}</span>
        <input type="range" min={-180} max={180} value={item.rot ?? 0} onChange={(e) => onRotate(item.id, Number(e.target.value))} />
      </label>
    </section>,
    document.querySelector('.app-frame') ?? document.body,
  );
}

/** Fotoğrafı, alttaki ayar panelinin üstünde kalan boşluğa getirir; zaten tamamı görünüyorsa dokunmaz. */
function showAboveDock(photo: HTMLElement) {
  const scroller = photo.closest('.screen');
  if (!scroller) return;
  const view = scroller.getBoundingClientRect();
  const r = photo.getBoundingClientRect();
  const free = view.height - (document.querySelector<HTMLElement>('.acc-dock')?.offsetHeight ?? 0);
  const top = r.top - view.top;
  if (top >= 0 && top + r.height <= free) return;
  scroller.scrollBy({ top: top - Math.max(12, (free - r.height) / 2), behavior: isCalm() ? 'auto' : 'smooth' });
}

/** Profildeki aksesuar dolabı: bütün süsler, açılanlar renkli, kilitliler hangi seviyede açılacağıyla. */
export function AccessoryCloset({ userLevel }: { userLevel: number }) {
  const t = useT();
  const { sightings } = useApp();
  // Bağ seviyesi kedi başına: dolapta senin en yüksek bağın sayılır. Kaşif ödülleri kullanıcı seviyesine bağlı.
  const maxBond = useMemo(() => {
    const by = new Map<string, typeof sightings>();
    for (const s of sightings) by.set(s.catId, [...(by.get(s.catId) ?? []), s]);
    let m = 0;
    for (const list of by.values()) m = Math.max(m, bondLevel(list));
    return m;
  }, [sightings]);
  const userOk = (a: (typeof ACCESSORIES)[number]) => !a.minUserLevel || userLevel >= a.minUserLevel;
  const open = (a: (typeof ACCESSORIES)[number]) => userOk(a) && maxBond >= a.minLevel;
  const openCount = ACCESSORIES.filter(open).length;
  // Kilit açmaya kalan yol: kaşif seviyesi farkı ya da bağ seviyesi farkı (kaba sıralama için)
  const gap = (a: (typeof ACCESSORIES)[number]) => Math.max(0, (a.minUserLevel ?? 0) - userLevel) + Math.max(0, a.minLevel - maxBond);
  return (
    <FoldPanel className="closet" title={t('acc.closet')} count={t('acc.count', { open: openCount, total: ACCESSORIES.length })}>
      <p className="muted small">{t('acc.closetHint')}</p>
      {SLOTS.map((slot) => (
        <div key={slot} className="closet-row">
          <span className="closet-cat">{t(`acc.cat.${slot}` as TKey)}</span>
          <div className="closet-items">
            {ACCESSORIES.filter((a) => a.slot === slot)
              // açılanlar önce; kilitliler açılmaya en yakın olandan uzağa
              .sort((x, y) => Number(open(y)) - Number(open(x)) || gap(x) - gap(y))
              .map((a) => (
                <span key={a.id} className={`closet-item ${open(a) ? '' : 'locked'}`} title={t(`acc.${a.id}` as TKey)}>
                  <img src={svgDataUrl(a.svg)} alt={t(`acc.${a.id}` as TKey)} />
                  {!open(a) && <span className="acc-lock" role="img" aria-label={t('acc.locked')}><LockIcon size={12} /></span>}
                  <span className="closet-name">{t(`acc.${a.id}` as TKey)}</span>
                  <small>{open(a) ? t('acc.ready') : !userOk(a) ? t('acc.opensUser', { n: a.minUserLevel! }) : t('acc.opensBond', { n: a.minLevel })}</small>
                </span>
              ))}
          </div>
        </div>
      ))}
      {sightings.length === 0 ? (
        <a className="btn btn-primary btn-small" href="#/catch">{t('acc.firstCat')}</a>
      ) : (
        <a className={`btn ${openCount > 0 ? 'btn-primary' : 'btn-ghost'} btn-small`} href="#/collection">{t('acc.toCollection')}</a>
      )}
    </FoldPanel>
  );
}

type Gesture = {
  id: string;
  mode: 'drag' | 'pinch' | 'handle';
  base: Worn;
  px: number;
  py: number;
  dist: number;
  ang: number;
};

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (a: { x: number; y: number }, b: { x: number; y: number }) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/**
 * Kart fotoğrafının üstünde elle düzenleme: süsü parmakla sürükle, iki parmakla büyüt/küçült ve
 * döndür, masaüstünde köşedeki tutamaçla aynısını yap. Boş yere dokunmak seçili süsü oraya taşır.
 */
export function AccessoryEditor({
  worn,
  active,
  onSelect,
  onChange,
}: {
  worn: Worn[];
  active: string | null;
  onSelect: (id: string | null) => void;
  onChange: (id: string, w: Worn) => void;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<Gesture | null>(null);
  const latest = useRef(worn);
  latest.current = worn;

  const rect = () => box.current!.getBoundingClientRect();
  const centerOf = (w: Worn) => {
    const r = rect();
    return { x: r.left + (w.x / 100) * r.width, y: r.top + (w.y / 100) * r.height };
  };
  const startDrag = (id: string, p: { x: number; y: number }) => {
    const base = latest.current.find((w) => w.id === id);
    if (base) g.current = { id, mode: 'drag', base, px: p.x, py: p.y, dist: 0, ang: 0 };
  };
  const startPinch = (id: string) => {
    const base = latest.current.find((w) => w.id === id);
    const [a, b] = [...pts.current.values()];
    if (base && a && b) g.current = { id, mode: 'pinch', base, px: 0, py: 0, dist: dist(a, b), ang: angle(a, b) };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!pts.current.has(e.pointerId) || !g.current || !box.current) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const G = g.current;
      const r = rect();
      const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
      if (G.mode === 'drag') {
        const p = pts.current.get(e.pointerId)!;
        onChange(G.id, { ...G.base, x: clamp(G.base.x + ((p.x - G.px) / r.width) * 100, 0, 100), y: clamp(G.base.y + ((p.y - G.py) / r.height) * 100, 0, 100) });
      } else {
        let d: number;
        let a: number;
        if (G.mode === 'pinch') {
          const [p1, p2] = [...pts.current.values()];
          if (!p1 || !p2) return;
          d = dist(p1, p2);
          a = angle(p1, p2);
        } else {
          const c = centerOf(G.base);
          const p = pts.current.get(e.pointerId)!;
          d = dist(c, p);
          a = angle(c, p);
        }
        const size = clamp((G.base.size * d) / Math.max(1, G.dist), 8, 90);
        let rot = (G.base.rot ?? 0) + (a - G.ang);
        rot = ((((rot + 180) % 360) + 360) % 360) - 180;
        onChange(G.id, { ...G.base, size: Math.round(size * 10) / 10, rot: Math.round(rot * 10) / 10 });
      }
    };
    const up = (e: PointerEvent) => {
      if (!pts.current.delete(e.pointerId)) return;
      const G = g.current;
      if (G?.mode === 'pinch' && pts.current.size === 1) {
        // iki parmaktan biri kalktı: kalan parmakla sürüklemeye devam
        startDrag(G.id, [...pts.current.values()][0]);
      } else if (pts.current.size === 0) g.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange]);

  // Listeden seçilince fotoğraf görünür yere gelir. Fotoğrafın üstünden seçildiyse parmak kalkana kadar
  // beklenir: sürüklerken sayfa kayarsa süs parmaktan kaçar.
  useEffect(() => {
    if (!active) return;
    const show = () => box.current && showAboveDock(box.current);
    if (pts.current.size === 0) {
      show();
      return;
    }
    window.addEventListener('pointerup', show, { once: true });
    return () => window.removeEventListener('pointerup', show);
  }, [active]);

  const down = (e: React.PointerEvent, id: string | null, handle = false) => {
    e.stopPropagation();
    e.preventDefault();
    const p = { x: e.clientX, y: e.clientY };
    pts.current.set(e.pointerId, p);
    const target = id ?? active;
    if (!target) return;
    if (id) onSelect(id);
    if (pts.current.size >= 2) return startPinch(target);
    if (handle) {
      const base = latest.current.find((w) => w.id === target);
      if (!base) return;
      const c = centerOf(base);
      g.current = { id: target, mode: 'handle', base, px: 0, py: 0, dist: dist(c, p), ang: angle(c, p) };
      return;
    }
    if (!id) {
      // boş yere dokunuş: seçili süs oraya gelir, sürükleme oradan sürer
      const r = rect();
      const base = latest.current.find((w) => w.id === target);
      if (!base) return;
      const moved = { ...base, x: ((p.x - r.left) / r.width) * 100, y: ((p.y - r.top) / r.height) * 100 };
      onChange(target, moved);
      g.current = { id: target, mode: 'drag', base: moved, px: p.x, py: p.y, dist: 0, ang: 0 };
      return;
    }
    startDrag(target, p);
  };

  return (
    <div ref={box} className={`acc-edit-layer ${active ? 'editing' : ''}`} onPointerDown={active ? (e) => down(e, null) : undefined}>
      {worn.map((w) => {
        const def = accessoryById(w.id);
        if (!def) return null;
        const on = active === w.id;
        return (
          <div
            key={w.id}
            className={`acc-h ${on ? 'on' : ''}`}
            style={{ left: `${w.x}%`, top: `${w.y}%`, width: `${w.size}%`, ['--r' as string]: `${w.rot ?? 0}deg` }}
            onPointerDown={(e) => down(e, w.id)}
            role="button"
            aria-label={t('acc.move', { name: t(`acc.${w.id}` as TKey) })}
            aria-pressed={on}
          >
            <img src={svgDataUrl(def.svg)} alt="" draggable={false} />
            {on && (
              <span className="acc-handle" onPointerDown={(e) => down(e, w.id, true)} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></svg>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
