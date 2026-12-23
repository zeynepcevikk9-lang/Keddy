import { useEffect, useState } from 'react';
import { UserError } from '../data/errors';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import { normalizeUsername, PASSWORD_MIN, USERNAME_MAX, usernameBlocked, usernameProblem } from '../lib/username';

export type NameCheck = 'idle' | 'checking' | 'free' | 'taken';

/** Google girişi sunucuda açık mı? Kapalıyken düğme hiç gösterilmez (tıklayınca hata vermesin). */
export function useGoogleEnabled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    store.googleEnabled().then((v) => alive && setOn(v));
    return () => {
      alive = false;
    };
  }, []);
  return on;
}

/** Hatayı kullanıcının dilinde kısa bir cümleye çevirir. */
export function useErrorText() {
  const t = useT();
  return (e: unknown) => (e instanceof UserError ? t(`auth.err.${e.code}` as TKey) : t('common.error', { msg: (e as Error).message }));
}

/** Kayıtta kullanıcı adı: kurallar ve yazarken "bu ad boş mu?" kontrolü. */
export function UsernameField({ value, onChange, onCheck }: { value: string; onChange: (v: string) => void; onCheck: (c: NameCheck) => void }) {
  const t = useT();
  const [check, setCheck] = useState<NameCheck>('idle');
  const handle = normalizeUsername(value);
  const problem = value ? (usernameProblem(handle) ?? (usernameBlocked(handle) ? 'blocked' : null)) : null;

  useEffect(() => {
    if (!value || problem) {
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
  }, [handle, value, problem]);
  useEffect(() => onCheck(check), [check, onCheck]);

  return (
    <label className="field">
      <span>{t('auth.username')}</span>
      <div className="handle-input">
        <span aria-hidden="true">@</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={USERNAME_MAX + 4}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          placeholder={t('auth.usernamePlaceholder')}
          required
        />
      </div>
      <span className={`hint ${problem || check === 'taken' ? 'bad' : check === 'free' ? 'good' : ''}`} aria-live="polite">
        {problem
          ? t(`auth.rule.${problem}` as TKey)
          : check === 'taken'
            ? t('auth.taken', { name: handle })
            : check === 'free'
              ? t('auth.free', { name: handle })
              : value && handle !== value.trim()
                ? t('auth.willBe', { name: handle })
                : t('auth.rules')}
      </span>
    </label>
  );
}

export function PasswordField({
  value,
  onChange,
  isNew,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  isNew?: boolean;
  label?: string;
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{label ?? t('auth.password')}</span>
      <div className="inline">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={isNew ? PASSWORD_MIN : undefined}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          required
        />
        <button type="button" className="btn btn-small btn-ghost" onClick={() => setShow((v) => !v)} aria-pressed={show}>
          {show ? t('auth.hide') : t('auth.show')}
        </button>
      </div>
      {isNew && <span className="hint">{t('auth.passwordRule', { n: PASSWORD_MIN })}</span>}
    </label>
  );
}

export function EmailField({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint?: string }) {
  const t = useT();
  return (
    <label className="field">
      <span>{t('auth.email')}</span>
      <input
        type="email"
        inputMode="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="email"
        placeholder={t('auth.emailPlaceholder')}
        maxLength={254}
        required
      />
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}
