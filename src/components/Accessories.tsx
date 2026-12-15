import { type TKey, useT } from '../i18n';
import { useState } from 'react';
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
            style={{ left: `${w.x}%`, top: `${w.y}%`, width: `${w.size}%` }}
          />
        );
      })}
    </>
  );
}

export function AccessoryPanel({
  level,
  userLevel = 1,
  worn,
  active,
  onToggle,
  onSelect,
  onResize,
}: {
  level: number;
  userLevel?: number;
  worn: Worn[];
  active: string | null;
  onToggle: (id: string) => void;
  onSelect: (id: string | null) => void;
  onResize: (id: string, size: number) => void;
}) {
  const t = useT();
  const activeWorn = worn.find((w) => w.id === active);
  const [cat, setCat] = useState<Slot | 'all'>('all');
  const openCount = ACCESSORIES.filter((a) => isUnlocked(a, level, userLevel)).length;
  const shown = cat === 'all' ? ACCESSORIES : ACCESSORIES.filter((a) => a.slot === cat);
  // açık olanlar önce, sonra açılacağı sıraya göre
  const order = (a: (typeof ACCESSORIES)[number]) => (isUnlocked(a, level, userLevel) ? 0 : 1000) + (a.minUserLevel ?? 0) * 10 + a.minLevel;
  return (
    <section className="panel acc-panel">
      <div className="acc-head">
        <h2>{t('acc.title')}</h2>
        <span className="chip chip-static">{t('acc.count', { open: openCount, total: ACCESSORIES.length })}</span>
      </div>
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
              <span className="acc-name">{t(`acc.${a.id}` as TKey)}</span>
              <span className="acc-sub">{open ? (on ? t('acc.wearing') : t('acc.wear')) : userLocked ? t('acc.lockedUser', { n: a.minUserLevel! }) : t('acc.lockedAt', { n: a.minLevel })}</span>
            </button>
          );
        })}
      </div>
      {activeWorn && (
        <div className="acc-edit">
          <p className="small">{t('acc.placeHint', { name: t(`acc.${activeWorn.id}` as TKey) })}</p>
          <label className="acc-size">
            <span className="small">{t('acc.size')}</span>
            <input
              type="range"
              min={10}
              max={70}
              value={activeWorn.size}
              onChange={(e) => onResize(activeWorn.id, Number(e.target.value))}
            />
          </label>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onSelect(null)}>{t('acc.done')}</button>
        </div>
      )}
      {worn.length > 0 && !activeWorn && (
        <div className="tagrow">
          {worn.map((w) => (
            <button key={w.id} type="button" className="chip" onClick={() => onSelect(w.id)}>
              {t('acc.move', { name: t(`acc.${w.id}` as TKey) })}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Profildeki aksesuar dolabı: bütün süsler, açılanlar renkli, kilitliler hangi seviyede açılacağıyla. */
export function AccessoryCloset({ userLevel }: { userLevel: number }) {
  const t = useT();
  // dolapta bağ seviyesi kedi başına değiştiği için en yüksek bağ (6) varsayılır; kaşif ödülleri seviyeye bağlı
  const open = (a: (typeof ACCESSORIES)[number]) => !a.minUserLevel || userLevel >= a.minUserLevel;
  const openCount = ACCESSORIES.filter(open).length;
  return (
    <section className="panel closet">
      <div className="acc-head">
        <h2>{t('acc.closet')}</h2>
        <span className="chip chip-static">{t('acc.count', { open: openCount, total: ACCESSORIES.length })}</span>
      </div>
      <p className="muted small">{t('acc.closetHint')}</p>
      {SLOTS.map((slot) => (
        <div key={slot} className="closet-row">
          <span className="closet-cat">{t(`acc.cat.${slot}` as TKey)}</span>
          <div className="closet-items">
            {ACCESSORIES.filter((a) => a.slot === slot).map((a) => (
              <span key={a.id} className={`closet-item ${open(a) ? '' : 'locked'}`} title={t(`acc.${a.id}` as TKey)}>
                <img src={svgDataUrl(a.svg)} alt={t(`acc.${a.id}` as TKey)} />
                <small>{open(a) ? (a.minLevel > 1 ? t('acc.lockedAt', { n: a.minLevel }) : '') : t('acc.lockedUser', { n: a.minUserLevel! })}</small>
              </span>
            ))}
          </div>
        </div>
      ))}
      <a className="btn btn-ghost btn-small" href="#/collection">{t('acc.toCollection')}</a>
    </section>
  );
}
