import { useEffect, useState } from 'react';
import { useApp } from '../AppContext';
import { UserError } from '../data/errors';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import { normalizeUsername, PASSWORD_MIN, USERNAME_MAX, usernameProblem } from '../lib/username';

type Tab = 'register' | 'login';
type Check = 'idle' | 'checking' | 'free' | 'taken';

// Profil ekranındaki hesap bölümü: Twitter gibi benzersiz kullanıcı adı + şifre. E-posta istenmez.
export function AccountPanel({ onDone, onError }: { onDone: (msg: string) => void; onError: (msg: string) => void }) {
  const t = useT();
  const { session, sightings } = useApp();
  const [tab, setTab] = useState<Tab>('register');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<Check>('idle');
  const [email, setEmail] = useState('');

  const handle = normalizeUsername(name);
  const problem = name ? usernameProblem(handle) : null;

  // Yazarken "bu ad boş mu?" kontrolü (kısa bir beklemeyle).
  useEffect(() => {
    if (tab !== 'register' || !name || problem) {
      setCheck('idle');
      return;
    }
    setCheck('checking');
    let alive = true;
    const id = setTimeout(() => {
      store
        .usernameAvailable(handle)
        .then((ok) => alive && setCheck(ok ? 'free' : 'taken'))
        .catch(() => alive && setCheck('idle'));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [handle, name, problem, tab]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    onError('');
    try {
      await fn();
      setPassword('');
      onDone(ok);
    } catch (e) {
      onError(e instanceof UserError ? t(`auth.err.${e.code}` as TKey) : t('common.error', { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  if (!session.isGuest) {
    return (
      <section className="panel account">
        {session.username && <div className="handle-big">@{session.username}</div>}
        <p className="muted">
          {session.username ? t('auth.signedIn') : t('profile.signedInAs', { email: session.email ?? '' })}
        </p>
        {store.mode === 'local' ? (
          <p className="muted small">{t('auth.localNote')}</p>
        ) : (
          <>
            {session.username && !session.googleLinked && (
              <>
                <p className="small">{t('auth.recoveryHint')}</p>
                <button className="btn btn-ghost" onClick={() => run(() => store.signInWithGoogle(), '')} disabled={busy}>
                  {t('auth.linkGoogle')}
                </button>
              </>
            )}
            <button className="btn btn-ghost" onClick={() => run(() => store.signOut(), '')} disabled={busy}>
              {t('profile.signOut')}
            </button>
          </>
        )}
      </section>
    );
  }

  const canRegister = !problem && handle.length > 0 && check !== 'taken' && password.length >= PASSWORD_MIN;
  const canLogin = handle.length > 0 && password.length > 0;

  return (
    <section className="panel account">
      <p>{t('profile.guest')}</p>
      {store.mode !== 'local' && (
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'register'} className={`chip ${tab === 'register' ? 'chip-amber' : ''}`} onClick={() => setTab('register')}>
            {t('auth.tabRegister')}
          </button>
          <button role="tab" aria-selected={tab === 'login'} className={`chip ${tab === 'login' ? 'chip-amber' : ''}`} onClick={() => setTab('login')}>
            {t('auth.tabLogin')}
          </button>
        </div>
      )}

      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (tab === 'register' && canRegister) run(() => store.registerWithUsername(handle, password), t('auth.registered', { name: handle }));
          if (tab === 'login' && canLogin) run(() => store.signInWithUsername(handle, password), t('auth.loggedIn', { name: handle }));
        }}
      >
        <label className="field">
          <span>{t('auth.username')}</span>
          <div className="handle-input">
            <span aria-hidden="true">@</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={USERNAME_MAX + 4}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              placeholder={t('auth.usernamePlaceholder')}
              required
            />
          </div>
          {tab === 'register' && (
            <span className={`hint ${problem || check === 'taken' ? 'bad' : check === 'free' ? 'good' : ''}`} aria-live="polite">
              {problem
                ? t(`auth.rule.${problem}` as TKey)
                : check === 'taken'
                  ? t('auth.taken', { name: handle })
                  : check === 'free'
                    ? t('auth.free', { name: handle })
                    : name && handle !== name.trim()
                      ? t('auth.willBe', { name: handle })
                      : t('auth.rules')}
            </span>
          )}
        </label>

        <label className="field">
          <span>{t('auth.password')}</span>
          <div className="inline">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={tab === 'register' ? PASSWORD_MIN : undefined}
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
              required
            />
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setShow((v) => !v)} aria-pressed={show}>
              {show ? t('auth.hide') : t('auth.show')}
            </button>
          </div>
          {tab === 'register' && <span className="hint">{t('auth.passwordRule', { n: PASSWORD_MIN })}</span>}
        </label>

        {tab === 'register' ? (
          <p className="warning small">{t('auth.noReset')}</p>
        ) : (
          sightings.length > 0 && <p className="warning small">{t('auth.guestCardsStay')}</p>
        )}

        <button className="btn btn-primary" disabled={busy || (tab === 'register' ? !canRegister : !canLogin)}>
          {tab === 'register' ? t('auth.register') : t('auth.login')}
        </button>
      </form>

      {store.mode === 'local' ? (
        <p className="muted small">{t('profile.localMode')}</p>
      ) : (
        <details className="other-ways">
          <summary>{t('auth.otherWays')}</summary>
          <button className="btn btn-ghost" onClick={() => run(() => store.signInWithGoogle(), '')} disabled={busy}>
            {t('profile.google')}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => store.signInWithEmail(email), t('profile.emailSent'));
            }}
          >
            <label className="field">
              <span>{t('profile.email')}</span>
              <div className="inline">
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                <button className="btn btn-small btn-ghost" disabled={busy}>{t('profile.emailSend')}</button>
              </div>
            </label>
          </form>
        </details>
      )}
    </section>
  );
}
