import { type TKey, useT } from '../i18n';
import { ACCESSORIES, accessoryById, isUnlocked, svgDataUrl, type Worn } from '../lib/accessories';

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
  return (
    <section className="panel acc-panel">
      <h2>{t('acc.title')}</h2>
      <p className="muted small">{t('acc.intro')}</p>
      <div className="acc-grid">
        {ACCESSORIES.map((a) => {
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
