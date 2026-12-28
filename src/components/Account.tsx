import { useState } from 'react';
import { navigate, useApp } from '../AppContext';
import { store } from '../data/store';
import { useT } from '../i18n';
import { isValidEmail, PASSWORD_MIN } from '../lib/username';
import { EmailField, PasswordField, useErrorText, useGoogleEnabled } from './AuthFields';
import './auth.css';

// Profil ekranındaki hesap bölümü. Misafire hesap açma/giriş, hesaplıya kurtarma e-postası ve şifre değişikliği.
export function AccountPanel({ onDone, onError }: { onDone: (msg: string) => void; onError: (msg: string) => void }) {
  const t = useT();
  const errText = useErrorText();
  const google = useGoogleEnabled();
  const { session, sightings } = useApp();
  const [editing, setEditing] = useState<'none' | 'email' | 'password'>('none');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    onError('');
    try {
      const msg = await fn();
      setEditing('none');
      setPassword('');
      onDone(msg);
    } catch (e) {
      onError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (session.isGuest) {
    return (
      <section className="panel account">
        {store.mode !== 'local' && <p>{t('account.guest')}{sightings.length > 0 && ` ${t('account.guestCards')}`}</p>}
        {store.mode === 'local' ? (
          <p className="muted small">{t('profile.localMode')}</p>
        ) : (
          <div className="account-actions">
            <button className="btn btn-primary" onClick={() => navigate('/auth/register')}>
              {t('gate.register')}
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('/auth/login')}>
              {t('gate.login')}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="panel account">
      {session.username && <div className="handle-big">@{session.username}</div>}
      <p className="muted">{t('auth.signedIn')}</p>

      <div className="account-email">
        <span className="field-label">{t('account.emailLabel')}</span>
        {session.email ? <span className="addr">{session.email}</span> : <p className="warning small">{t('account.emailNone')}</p>}
        {editing === 'email' ? (
          <form
            className="account-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!isValidEmail(email)) return;
              run(async () => ((await store.setEmail(email)) === 'ok' ? t('account.emailSaved') : t('account.emailConfirm', { email: email.trim() })));
            }}
          >
            <EmailField value={email} onChange={setEmail} hint={t('auth.emailWhy')} />
            <div className="account-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing('none')}>
                {t('account.cancel')}
              </button>
              <button className="btn btn-primary btn-small" disabled={busy || !isValidEmail(email)}>
                {t('account.emailSave')}
              </button>
            </div>
          </form>
        ) : (
          store.mode !== 'local' && (
            <button
              className="btn btn-ghost btn-small"
              onClick={() => {
                setEmail(session.email ?? '');
                setEditing('email');
              }}
            >
              {session.email ? t('account.emailChange') : t('account.emailAdd')}
            </button>
          )
        )}
      </div>

      {store.mode === 'local' ? (
        <p className="muted small">{t('auth.localNote')}</p>
      ) : (
        <>
          {editing === 'password' ? (
            <form
              className="account-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (password.length < PASSWORD_MIN) return;
                run(async () => {
                  await store.updatePassword(password);
                  return t('account.passwordSaved');
                });
              }}
            >
              <PasswordField value={password} onChange={setPassword} isNew label={t('reset.newPassword')} />
              <div className="account-actions">
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing('none')}>
                  {t('account.cancel')}
                </button>
                <button className="btn btn-primary btn-small" disabled={busy || password.length < PASSWORD_MIN}>
                  {t('reset.save')}
                </button>
              </div>
            </form>
          ) : (
            <button className="btn btn-ghost btn-small" onClick={() => setEditing('password')}>
              {t('account.passwordChange')}
            </button>
          )}
          {google && !session.googleLinked && !session.email && (
            <>
              <p className="small muted">{t('auth.recoveryHint')}</p>
              <button className="btn btn-ghost btn-small" onClick={() => run(async () => (await store.signInWithGoogle(), ''))} disabled={busy}>
                {t('auth.linkGoogle')}
              </button>
            </>
          )}
          <button className="btn btn-ghost" onClick={() => run(async () => (await store.signOut(), ''))} disabled={busy}>
            {t('profile.signOut')}
          </button>
        </>
      )}
    </section>
  );
}
