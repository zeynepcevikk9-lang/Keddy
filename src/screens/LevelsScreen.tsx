import { useApp } from '../AppContext';
import { Header, useXp } from '../components/Header';
import { RewardIcon, useRewardLabel } from '../components/Rewards';
import { PageHero } from '../components/Scene';
import { type TKey, useT } from '../i18n';
import { useCardTheme } from '../lib/cardTheme';
import { LEVEL_REWARDS, LEVEL_XP, levelProgress, nextReward, profileFrame, rewardsAt, userTitle } from '../lib/levels';

/** Kart teması seçici: açılmış temalar seçilebilir, kilitliler hangi seviyede açılacağını söyler. */
function ThemePicker({ level, value, onChange }: { level: number; value: string; onChange: (id: string) => void }) {
  const t = useT();
  const all = LEVEL_REWARDS.filter((r) => r.kind === 'theme');
  return (
    <section className="theme-pick">
      <div className="theme-pick-head">
        <h2>{t('collection.theme')}</h2>
      </div>
      <div className="theme-row" role="radiogroup" aria-label={t('collection.theme')}>
        {all.map((r) => {
          const open = r.level <= level;
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={value === r.id}
              disabled={!open}
              className={`theme-chip ${value === r.id ? 'on' : ''} ${open ? '' : 'locked'}`}
              onClick={() => onChange(r.id)}
            >
              <span className={`theme-swatch ct-${r.id}`} aria-hidden="true" />
              <span className="theme-name">{t(`theme.${r.id}` as TKey)}</span>
              {!open && <span className="theme-lock">{t('level.short', { n: r.level })}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Kaşif yolu: 20 seviye, her birinin ödülü; açılanlar renkli, sıradaki öne çıkar. */
export function LevelsScreen() {
  const t = useT();
  const label = useRewardLabel();
  const { session } = useApp();
  const xp = useXp();
  const p = levelProgress(xp);
  const next = nextReward(p.level);
  const frame = profileFrame(p.level);
  const [theme, setTheme] = useCardTheme(p.level);

  return (
    <div className="page levels">
      <Header />
      <PageHero kicker={t('levels.kicker')} title={t('levels.title')} />

      <section className="lv-hero">
        <span className={`lv-ring ${frame ? `pf-${frame}` : ''}`} style={{ ['--p' as string]: `${Math.round(p.frac * 100)}%` }}>
          <b>{p.level}</b>
        </span>
        <div className="grow">
          <div className="lv-name">{session.username ? `@${session.username}` : t(`lvtitle.${userTitle(xp)}` as TKey)}</div>
          <div className="muted small">
            {t(`lvtitle.${userTitle(xp)}` as TKey)} · {t('levels.xp', { xp })}
          </div>
          <div className="bar">
            <div style={{ width: `${Math.max(4, p.frac * 100)}%` }} />
          </div>
          <div className="muted small">{p.max ? t('levels.max') : t('levels.nextIn', { n: p.level + 1, xp: p.left })}</div>
        </div>
      </section>

      {next && (
        <section className="lv-next">
          <div className="kicker">{t('levels.next')}</div>
          {next.rewards.map((r) => (
            <div key={r.id} className="lv-next-row">
              <RewardIcon r={r} size={54} />
              <div className="grow">
                <div className="lv-next-name">{label(r)}</div>
                <div className="muted small">{t('level.short', { n: next.level })}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      <ThemePicker level={p.level} value={theme} onChange={setTheme} />

      <ol className="lv-road">
        {LEVEL_XP.map((min, i) => {
          const n = i + 1;
          const state = n < p.level ? 'done' : n === p.level ? 'now' : 'locked';
          return (
            <li key={n} className={`lv-step ${state}`}>
              <span className="lv-num">{n}</span>
              <div className="lv-rewards">
                {rewardsAt(n).map((r) => (
                  <div key={`${r.kind}-${r.id}`} className="lv-reward">
                    <RewardIcon r={r} size={34} />
                    <span>{label(r)}</span>
                  </div>
                ))}
              </div>
              <span className="lv-state">{state === 'now' ? t('levels.now') : state === 'done' ? t('levels.open') : t('levels.xp', { xp: min })}</span>
            </li>
          );
        })}
      </ol>

      <section className="panel lv-how">
        <h2>{t('levels.how')}</h2>
        <p className="muted">{t('levels.howText')}</p>
      </section>
    </div>
  );
}
