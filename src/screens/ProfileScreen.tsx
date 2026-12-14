import { useContext, useState } from 'react';
import { useApp } from '../AppContext';
import { Header, useXp } from '../components/Header';
import { BellIcon, SparkIcon } from '../components/Icons';
import { store } from '../data/store';
import { LangContext, type TKey, useT } from '../i18n';
import { userLevelNumber, userTitle } from '../lib/levels';

export function ProfileScreen() {
  const t = useT();
  const { lang, setLang } = useContext(LangContext);
  const { session } = useApp();
  const xp = useXp();
  const [nick, setNick] = useState(session.nickname ?? '');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setErr('');
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="page profile">
      <Header />
      <h1>{t('profile.title')}</h1>

      <section className="panel stat">
        <div className="big">{t(`title.${userTitle(xp)}` as TKey)}</div>
        <div className="muted">{t('level.short', { n: userLevelNumber(xp) })} · {t('profile.xp', { xp })}</div>
      </section>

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

      <section className="panel">
        {store.mode === 'local' ? (
          <p className="muted">{t('profile.localMode')}</p>
        ) : session.isGuest ? (
          <>
            <p>{t('profile.guest')}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => store.signInWithEmail(email), t('profile.emailSent'));
              }}
            >
              <label className="field">
                <span>{t('profile.email')}</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </label>
              <button className="btn btn-primary">{t('profile.emailSend')}</button>
            </form>
            <button className="btn btn-ghost" onClick={() => run(() => store.signInWithGoogle())}>{t('profile.google')}</button>
          </>
        ) : (
          <>
            <p>{t('profile.signedInAs', { email: session.email ?? '' })}</p>
            <button className="btn btn-ghost" onClick={() => run(() => store.signOut())}>{t('profile.signOut')}</button>
          </>
        )}
      </section>

      <section className="panel">
        <span className="field-label">{t('profile.language')}</span>
        <div className="inline">
          <button className={`chip ${lang === 'tr' ? 'chip-amber' : ''}`} aria-pressed={lang === 'tr'} onClick={() => setLang('tr')}>Türkçe</button>
          <button className={`chip ${lang === 'en' ? 'chip-amber' : ''}`} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        </div>
      </section>

      <a className="panel link-row" href="#/wrapped">
        <SparkIcon />
        <div className="grow">
          <div>{t('wrapped.profileLink')}</div>
          <div className="muted small">{t('wrapped.profileHint')}</div>
        </div>
        <span className="chev" aria-hidden="true">›</span>
      </a>

      <a className="panel link-row" href="#/notifications">
        <BellIcon />
        <div className="grow">
          <div>{t('notify.profileLink')}</div>
          <div className="muted small">{t('notify.profileHint')}</div>
        </div>
        <span className="chev" aria-hidden="true">›</span>
      </a>

      <p className="muted small">{t('profile.safety')}</p>
      {msg && <p className="toast" role="status">{msg}</p>}
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}
