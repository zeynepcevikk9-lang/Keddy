import { useCallback, useContext, useState } from 'react';
import { store } from '../data/store';
import { LangContext, useT } from '../i18n';
import { isValidEmail, normalizeUsername, PASSWORD_MIN, usernameBlocked, usernameProblem } from '../lib/username';
import { Bosphorus } from './Bosphorus';
import { Postmark } from './Scene';
import { GATE_PHOTOS } from '../data/heroPhotos';
import { PinIcon } from './Icons';
import { EmailField, type NameCheck, PasswordField, UsernameField, useErrorText, useGoogleEnabled } from './AuthFields';
import { LogoMark } from './Logo';
import './auth.css';

export type GateView = 'home' | 'register' | 'login' | 'forgot';

/**
 * Twitter/X gibi açılış ekranı: uygulamadan önce "Hesap oluştur" ve "Giriş yap".
 * Misafir olarak göz atma küçük bir bağlantı olarak durur. Profil'den açıldığında kapatılabilir.
 */
export function AuthGate({
  initial = 'home',
  guestCards,
  onGuest,
  onClose,
  onDone,
}: {
  initial?: GateView;
  /** Misafirken toplanmış kart var mı (varsa taşınıp taşınmayacağı söylenir). */
  guestCards: boolean;
  onGuest?: () => Promise<void>;
  onClose?: () => void;
  onDone: (msg: string | null) => void;
}) {
  const t = useT();
  const google = useGoogleEnabled();
  const errText = useErrorText();
  const { lang, setLang } = useContext(LangContext);
  const [view, setView] = useState<GateView>(store.authRedirect === 'expired' ? 'forgot' : initial);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [check, setCheck] = useState<NameCheck>('idle');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState(store.authRedirect === 'expired' ? t('reset.expired') : '');
  const onCheck = useCallback((c: NameCheck) => setCheck(c), []);

  const go = (v: GateView) => {
    setErr('');
    setNote('');
    setPassword('');
    setView(v);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr('');
    setNote('');
    try {
      await fn();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const handle = normalizeUsername(name);
  const canRegister = !!name && !usernameProblem(handle) && !usernameBlocked(handle) && check !== 'taken' && isValidEmail(email) && password.length >= PASSWORD_MIN;
  const canLogin = login.trim().length > 0 && password.length > 0;

  const top = (
    <div className="gate-top">
      {view !== 'home' ? (
        <button type="button" className="gate-back" onClick={() => go(view === 'forgot' ? 'login' : 'home')}>
          <span aria-hidden="true">‹</span> {t('gate.back')}
        </button>
      ) : onClose ? (
        <button type="button" className="gate-back" onClick={onClose}>
          <span aria-hidden="true">×</span> {t('gate.close')}
        </button>
      ) : (
        <span />
      )}
      <div className="gate-langs" role="group" aria-label={t('profile.language')}>
        <button type="button" className={lang === 'tr' ? 'on' : ''} aria-pressed={lang === 'tr'} onClick={() => setLang('tr')}>
          TR
        </button>
        <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
          EN
        </button>
      </div>
    </div>
  );

  const messages = (
    <>
      {note && (
        <p className="warning small" role="status">
          {note}
        </p>
      )}
      {err && (
        <p className="error small" role="alert">
          {err}
        </p>
      )}
    </>
  );

  if (view === 'home') {
    return (
      <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
        <GateSide />
        <div className="gate-main">
        {top}
        <div className="gate-art">
          <Bosphorus scene={{ ...GATE_PHOTOS[0], credit: `${GATE_PHOTOS[0].credit} / ${GATE_PHOTOS[1].credit.replace(/^Foto: /, '')}` }} />
          <Postmark className="gate-stamp" />
          <figure className="polaroid gate-mini-polaroid">
            <img src={import.meta.env.BASE_URL + GATE_PHOTOS[1].src} alt="" style={{ objectPosition: GATE_PHOTOS[1].focus }} />
          </figure>
        </div>
        <div className="gate-hero">
          <div className="gate-brand"><LogoMark size={40} className="gate-mark" />Keddy</div>
          <h1 id="gate-title">{t('gate.title')}</h1>
          <p className="muted">{t('gate.tagline')}</p>
        </div>
        <div className="gate-actions">
          <button className="btn btn-primary" onClick={() => go('register')} autoFocus>
            {t('gate.register')}
          </button>
          <p className="gate-or">{t('gate.haveAccount')}</p>
          <button className="btn btn-ghost" onClick={() => go('login')}>
            {t('gate.login')}
          </button>
          {onGuest && (
            <button className="gate-guest" disabled={busy} onClick={() => run(onGuest)}>
              {t('gate.guest')}
            </button>
          )}
          {messages}
        </div>
        </div>
      </div>
    );
  }

  if (view === 'register') {
    return (
      <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
        <GateSide />
        <div className="gate-main">
        {top}
        <form
          className="gate-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canRegister) return;
            run(async () => {
              const res = await store.register(handle, email, password);
              if (res === 'checkEmail') setNote(t('auth.checkEmail', { email: email.trim() }));
              else onDone(t('auth.registered', { name: handle }));
            });
          }}
        >
          <h1 id="gate-title">{t('gate.registerTitle')}</h1>
          <UsernameField value={name} onChange={setName} onCheck={onCheck} />
          <EmailField value={email} onChange={setEmail} hint={email && !isValidEmail(email) ? t('auth.emailBad') : t('auth.emailWhy')} />
          <PasswordField value={password} onChange={setPassword} isNew />
          {guestCards && <p className="hint">{t('gate.guestCards')}</p>}
          {messages}
          <p className="hint legal-note">
            {t('legal.signupNote', { terms: '\u0001', privacy: '\u0002' })
              .split(/(\u0001|\u0002)/)
              .map((part, i) =>
                part === '\u0001' ? <a key={i} href="#/terms">{t('legal.termsShort')}</a> : part === '\u0002' ? <a key={i} href="#/privacy">{t('legal.privacyShort')}</a> : part,
              )}
          </p>
          <button className="btn btn-primary" disabled={busy || !canRegister}>
            {t('auth.register')}
          </button>
          <button type="button" className="gate-link" onClick={() => go('login')}>
            {t('gate.toLogin')}
          </button>
        </form>
        </div>
      </div>
    );
  }

  if (view === 'login') {
    return (
      <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
        <GateSide />
        <div className="gate-main">
        {top}
        <form
          className="gate-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canLogin) return;
            run(async () => {
              await store.signIn(login, password);
              onDone(null); // karşılama mesajını uygulama, hesabın kullanıcı adıyla gösterir
            });
          }}
        >
          <h1 id="gate-title">{t('gate.loginTitle')}</h1>
          <label className="field">
            <span>{t('auth.loginId')}</span>
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              placeholder={t('auth.loginIdPlaceholder')}
              required
            />
          </label>
          <PasswordField value={password} onChange={setPassword} />
          <button type="button" className="gate-link gate-forgot" onClick={() => go('forgot')}>
            {t('auth.forgot')}
          </button>
          {guestCards && <p className="hint">{t('auth.guestCardsStay')}</p>}
          {messages}
          <button className="btn btn-primary" disabled={busy || !canLogin}>
            {t('auth.login')}
          </button>
          {google && (
            <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => run(() => store.signInWithGoogle())}>
              {t('profile.google')}
            </button>
          )}
          <button type="button" className="gate-link" onClick={() => go('register')}>
            {t('gate.toRegister')}
          </button>
        </form>
        </div>
      </div>
    );
  }

  // Şifremi unuttum
  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <GateSide />
      <div className="gate-main">
      {top}
      <form
        className="gate-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValidEmail(email)) return;
          run(async () => {
            await store.requestPasswordReset(email);
            setNote(t('reset.sent', { email: email.trim() }));
          });
        }}
      >
        <h1 id="gate-title">{t('reset.title')}</h1>
        <p className="muted">{t('reset.body')}</p>
        <EmailField value={email} onChange={setEmail} />
        {messages}
        <button className="btn btn-primary" disabled={busy || !isValidEmail(email)}>
          {t('reset.send')}
        </button>
        <p className="hint">{t('reset.noEmail')}</p>
      </form>
      </div>
    </div>
  );
}

/** Sıfırlama bağlantısıyla gelen kullanıcı burada yeni şifresini belirler. */
export function NewPasswordScreen({ onDone }: { onDone: (msg: string) => void }) {
  const t = useT();
  const errText = useErrorText();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <GateSide />
      <div className="gate-main">
      <div className="gate-top">
        <span />
      </div>
      <form
        className="gate-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (password.length < PASSWORD_MIN) return;
          setBusy(true);
          setErr('');
          try {
            await store.updatePassword(password);
            onDone(t('reset.saved'));
          } catch (e2) {
            setErr(errText(e2));
          } finally {
            setBusy(false);
          }
        }}
      >
        <LogoMark size={56} className="gate-mark" />
        <h1 id="gate-title">{t('reset.newTitle')}</h1>
        <p className="muted">{t('reset.newBody')}</p>
        <PasswordField value={password} onChange={setPassword} isNew label={t('reset.newPassword')} />
        {err && (
          <p className="error small" role="alert">
            {err}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy || password.length < PASSWORD_MIN}>
          {t('reset.save')}
        </button>
      </form>
      </div>
    </div>
  );
}

/**
 * Geniş ekranda giriş ekranının sol yarısı: sahilde güneşlenen gerçek bir İstanbul kedisi,
 * yanında iki küçük kartpostal (kırmızı kapının önündeki kedi, Kız Kulesi). Telefonda gizli.
 */
function GateSide() {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  const [main, ...cards] = GATE_PHOTOS;
  const base = import.meta.env.BASE_URL;
  return (
    <aside className="gate-side" aria-hidden="true">
      <img className="gate-side-photo" src={base + main.src} alt="" style={main.focus ? { objectPosition: main.focus } : undefined} />
      <span className="bz-place"><PinIcon size={13} />{main.place[L]}</span>
      <Postmark className="gate-side-stamp" />
      <div className="gate-polaroids">
        {cards.map((c) => (
          <figure key={c.src} className="polaroid">
            <img src={base + c.src} alt="" style={c.focus ? { objectPosition: c.focus } : undefined} />
            <figcaption>{c.place[L]}</figcaption>
          </figure>
        ))}
      </div>
      <p className="gate-side-credit">{GATE_PHOTOS.map((c) => c.credit.replace(/^Foto: /, '')).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</p>
    </aside>
  );
}
