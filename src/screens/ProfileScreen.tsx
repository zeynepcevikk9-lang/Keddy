import { List, ListItem, Segmented, SegmentedButton } from 'konsta/react';
import { PageHero } from '../components/Scene';
import { useContext, useState } from 'react';
import { useApp } from '../AppContext';
import { AccountPanel } from '../components/Account';
import { Header, useXp } from '../components/Header';
import { BellIcon, HeartPlusIcon, SparkIcon } from '../components/Icons';
import { store } from '../data/store';
import { LangContext, type TKey, useT } from '../i18n';
import { userLevelNumber, userTitle } from '../lib/levels';

export function ProfileScreen() {
  const t = useT();
  const { lang, setLang } = useContext(LangContext);
  const { session } = useApp();
  const xp = useXp();
  const [nick, setNick] = useState(session.nickname ?? '');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setErr('');
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setErr(t('common.error', { msg: (e as Error).message }));
    }
  };

  return (
    <div className="page profile">
      <Header />
      <PageHero title={t('profile.title')} seed={7} tint="#6E2A5C" />

      <section className="panel stat">
        <div className="big">{t(`title.${userTitle(xp)}` as TKey)}</div>
        <div className="muted">{t('level.short', { n: userLevelNumber(xp) })} · {t('profile.xp', { xp })}</div>
      </section>

      <AccountPanel onDone={setMsg} onError={setErr} />

      {!session.username && (
        <section className="panel">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nick.trim().length >= 2) run(() => store.setNickname(nick), '✓');
            }}
          >
            <label className="field">
              <span>{t('profile.nickname')}</span>
              <div className="inline">
                <input value={nick} onChange={(e) => setNick(e.target.value)} minLength={2} maxLength={24} />
                <button className="btn btn-small btn-ghost">{t('profile.save')}</button>
              </div>
            </label>
          </form>
        </section>
      )}

      <section className="panel">
        <span className="field-label">{t('profile.language')}</span>
        <Segmented strong rounded>
          <SegmentedButton active={lang === 'tr'} aria-pressed={lang === 'tr'} onClick={() => setLang('tr')}>Türkçe</SegmentedButton>
          <SegmentedButton active={lang === 'en'} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</SegmentedButton>
        </Segmented>
      </section>

      <List strong inset className="k-list-card">
        <ListItem link href="#/wrapped" chevron media={<SparkIcon />} title={t('wrapped.profileLink')} text={t('wrapped.profileHint')} />
        <ListItem link href="#/notifications" chevron media={<BellIcon />} title={t('notify.profileLink')} text={t('notify.profileHint')} />
        <ListItem link href="#/help" chevron media={<HeartPlusIcon />} title={t('help.short')} />
      </List>

      <p className="muted small">{t('profile.safety')}</p>
      {msg && <p className="toast" role="status">{msg}</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
