import { useState } from 'react';
import { store } from '../data/store';
import { useT } from '../i18n';
import { useErrorText } from './AuthFields';

/** Profil'in en altında: hesabı ve bütün veriyi kalıcı olarak silme (yazarak onay). */
export function DeleteAccount() {
  const t = useT();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const word = t('delete.word');
  const ok = typed.trim().toLocaleUpperCase('tr-TR') === word.toLocaleUpperCase('tr-TR');
  return (
    <section className="panel danger-zone" aria-labelledby="delete-title">
      <h2 id="delete-title">{t('delete.title')}</h2>
      <p className="small muted">{store.mode === 'local' ? t('delete.bodyLocal') : t('delete.body')}</p>
      {!open ? (
        <button className="btn btn-ghost btn-small btn-danger" onClick={() => setOpen(true)}>{t('delete.start')}</button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ok || busy) return;
            setBusy(true);
            setErr('');
            store.deleteAccount().catch((x) => {
              setErr(errorText(x));
              setBusy(false);
            });
          }}
        >
          <label className="field">
            <span>{t('delete.confirmLabel', { word })}</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          <div className="account-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => { setOpen(false); setTyped(''); }} disabled={busy}>
              {t('delete.cancel')}
            </button>
            <button className="btn btn-primary btn-small btn-danger" disabled={!ok || busy}>
              {busy ? t('delete.busy') : t('delete.confirm')}
            </button>
          </div>
          {err && <p className="error" role="alert">{err}</p>}
        </form>
      )}
    </section>
  );
}
