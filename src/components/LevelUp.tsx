import { useEffect, useState } from 'react';
import { useApp } from '../AppContext';
import { useT } from '../i18n';
import { rewardsAt, userLevelNumber } from '../lib/levels';
import { Celebrate } from './Celebrate';
import { useXp } from './Header';
import { RewardIcon, useRewardLabel } from './Rewards';

// Hesap başına saklanır: çıkış/giriş ya da misafir hesabı başka bir kullanıcının seviyesini bozmasın.
const key = (userId: string) => `catstanbul.seenLevel.${userId}`;

function readSeen(userId: string): number | null {
  try {
    const v = Number(localStorage.getItem(key(userId)));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function writeSeen(userId: string, n: number) {
  try {
    localStorage.setItem(key(userId), String(n));
  } catch {
    // saklanamazsa kutlama bu oturumda bir kez görünür
  }
}

/**
 * Seviye atlayınca bir kez çıkan kutlama: konfeti, yeni seviye ve açılan ödüller.
 * İlk açılışta (daha önce hiç seviye görülmemişse) sessizce mevcut seviyeyi kaydeder.
 * Birden çok seviye birden atlanırsa aradaki bütün ödüller listelenir.
 */
export function LevelUp({ paused }: { paused?: boolean }) {
  const t = useT();
  const label = useRewardLabel();
  const level = userLevelNumber(useXp());
  const { session } = useApp();
  const uid = session.userId;
  const [from, setFrom] = useState<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const seen = readSeen(uid);
    if (seen === null) writeSeen(uid, level);
    else if (level > seen) setFrom(seen);
  }, [level, paused, uid]);

  if (from === null || paused) return null;
  // `paused` yalnızca yakalama ekranında ya da veri yüklenirken; kutlama sonra gösterilir.
  const close = () => {
    writeSeen(uid, level);
    setFrom(null);
  };
  const rewards = Array.from({ length: level - from }, (_, i) => rewardsAt(from + 1 + i)).flat();
  return (
    <div className="welcome-backdrop levelup-backdrop" onClick={close}>
      <section className="levelup" role="dialog" aria-modal="true" aria-labelledby="levelup-title" onClick={(e) => e.stopPropagation()}>
        <Celebrate seed={level} />
        <div className="levelup-badge" aria-hidden="true">
          <span>{level}</span>
        </div>
        <h1 id="levelup-title">{t('levelup.title')}</h1>
        <p className="muted">{t('levelup.sub', { n: level })}</p>
        {rewards.length > 0 && (
          <>
            <div className="kicker">{t('levelup.got')}</div>
            <ul className="levelup-list">
              {rewards.map((r) => (
                <li key={`${r.kind}-${r.id}`}>
                  <RewardIcon r={r} size={38} />
                  <span>{label(r)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <button className="btn btn-primary btn-block" onClick={close} autoFocus>
          {t('levelup.ok')}
        </button>
        <a className="linkbtn" href="#/levels" onClick={close}>
          {t('levelup.all')}
        </a>
      </section>
    </div>
  );
}
