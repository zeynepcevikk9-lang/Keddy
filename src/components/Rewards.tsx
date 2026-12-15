import { type TKey, useT } from '../i18n';
import { accessoryById, svgDataUrl } from '../lib/accessories';
import type { LevelReward } from '../lib/levels';

/** Ödülün kısa adı: "Kart teması: Leylak" gibi. */
export function useRewardLabel() {
  const t = useT();
  return (r: LevelReward) => {
    const name =
      r.kind === 'title' ? t(`lvtitle.${r.id}` as TKey) : r.kind === 'theme' ? t(`theme.${r.id}` as TKey) : r.kind === 'frame' ? t(`frame.${r.id}` as TKey) : t(`acc.${r.id}` as TKey);
    return t(`reward.${r.kind}` as TKey, { name });
  };
}

/** Ödülün küçük görseli: tema için kart rengi, süs için çizimi, çerçeve için halka, unvan için kurdele. */
export function RewardIcon({ r, size = 40 }: { r: LevelReward; size?: number }) {
  if (r.kind === 'accessory') {
    const a = accessoryById(r.id);
    return (
      <span className="rw-icon rw-acc" style={{ width: size, height: size }}>
        {a && <img src={svgDataUrl(a.svg)} alt="" />}
      </span>
    );
  }
  if (r.kind === 'theme') return <span className={`rw-icon rw-theme ct-${r.id}`} style={{ width: size, height: size }} aria-hidden="true" />;
  if (r.kind === 'frame') return <span className={`rw-icon rw-frame pf-${r.id}`} style={{ width: size, height: size }} aria-hidden="true" />;
  return (
    <span className="rw-icon rw-title" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <path d="M13 24 9 37l6-3 4 5 3-12M27 24l4 13-6-3-4 5-3-12" fill="#f2707f" />
        <circle cx="20" cy="17" r="12" fill="#ffc44d" stroke="#e0a21e" strokeWidth="2.5" />
        <path d="m20 10 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#fff" />
      </svg>
    </span>
  );
}
