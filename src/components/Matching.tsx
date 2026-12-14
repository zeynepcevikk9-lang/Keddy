import { useEffect, useMemo, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import type { Cat, ReportKind } from '../data/types';
import { type TKey, useT } from '../i18n';
import { COATS, type Coat, mergeCandidates, ruleError } from '../lib/matching';
import './matching.css';

/** Renk/desen seçici. Aynı düğmeye yeniden basmak seçimi kaldırır. */
export function CoatPicker({ value, onChange, label }: { value: Coat | null; onChange: (c: Coat | null) => void; label?: string }) {
  const t = useT();
  return (
    <div className="coat-picker" role="group" aria-label={label ?? t('coat.label')}>
      {COATS.map((c) => (
        <button
          key={c}
          type="button"
          className={`chip coat-chip ${value === c ? 'chip-amber' : ''}`}
          aria-pressed={value === c}
          onClick={() => onChange(value === c ? null : c)}
        >
          <span className={`coat-dot coat-${c}`} aria-hidden="true" />
          {t(`coat.${c}` as TKey)}
        </button>
      ))}
    </div>
  );
}

export function CoatBadge({ coat }: { coat: Coat }) {
  const t = useT();
  return (
    <span className="coat-badge">
      <span className={`coat-dot coat-${coat}`} aria-hidden="true" />
      {t(`coat.${coat}` as TKey)}
    </span>
  );
}

/** Sunucu kural hatasını okunur metne çevirir. */
export function useRuleMessage() {
  const t = useT();
  return (e: unknown) => {
    const code = ruleError(e);
    return code ? t(`rule.${code}` as TKey) : t('common.error', { msg: (e as Error).message });
  };
}

function MiniCat({ cat, action, onPick, busy }: { cat: Cat; action: string; onPick: () => void; busy: boolean }) {
  const url = usePhoto(cat.photoPath);
  return (
    <li className="candidate">
      <div className="candidate-photo" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <div className="grow">
        <div className="cat-title small-title">{cat.name}</div>
        <div className="muted small">{cat.area}</div>
        {cat.coat && <CoatBadge coat={cat.coat} />}
      </div>
      <button className="btn btn-small btn-ghost" onClick={onPick} disabled={busy}>
        {action}
      </button>
    </li>
  );
}

/** Kart sayfasındaki renk etiketi + "Bir yanlışlık mı var?" bölümü. Yalnızca kediyi görmüş kişiye gösterilir. */
export function CatFixPanel({ cat }: { cat: Cat }) {
  const t = useT();
  const ruleMsg = useRuleMessage();
  const { cats, session, refresh } = useApp();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    store.matchingEnabled().then(setEnabled);
  }, []);
  const nearby = useMemo(() => mergeCandidates(cats, cat).slice(0, 8), [cats, cat]);
  if (!enabled) return null;

  const canSetCoat = !cat.coat || cat.firstDiscovererId === session.userId;
  const canReport = store.mode === 'local' || !session.isGuest;

  const setCoat = async (c: Coat | null) => {
    if (!c) return;
    setErr('');
    try {
      await store.setCatCoat(cat.id, c);
      await refresh();
    } catch (e) {
      setErr(ruleMsg(e));
    }
  };

  const send = async (k: ReportKind, duplicateOf?: string) => {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await store.reportCat(cat.id, k, duplicateOf);
      await refresh();
      setMsg(t(`report.${res}` as TKey));
      setKind(null);
      if (res === 'merged') {
        const to = await store.resolveCatId(cat.id);
        navigate(to ? `/cat/${to}` : '/collection');
      } else if (res === 'hidden') navigate('/collection');
    } catch (e) {
      setErr(ruleMsg(e));
    }
    setBusy(false);
  };

  return (
    <section className="panel fix-panel">
      {canSetCoat && (
        <div className="field">
          <span>{cat.coat ? t('coat.label') : t('coat.add')}</span>
          {!cat.coat && <p className="muted tiny">{t('coat.addHint')}</p>}
          <CoatPicker value={cat.coat ?? null} onChange={setCoat} />
        </div>
      )}
      {!open ? (
        <button className="linkbtn muted small" onClick={() => setOpen(true)}>
          {t('report.open')}
        </button>
      ) : (
        <div className="report-box">
          <h2>{t('report.title')}</h2>
          {!canReport ? (
            <p className="muted small"><a href="#/profile">{t('report.needAccount')}</a></p>
          ) : (
            <>
              {store.mode === 'local' && <p className="muted tiny">{t('report.local')}</p>}
              <div className="report-kinds">
                {(['duplicate', 'not_a_cat', 'inappropriate'] as const).map((k) => (
                  <button key={k} className={`chip ${kind === k ? 'chip-amber' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)} disabled={busy}>
                    {t(k === 'duplicate' ? 'report.dup' : k === 'not_a_cat' ? 'report.notCat' : 'report.inappropriate')}
                  </button>
                ))}
              </div>
              {kind === 'duplicate' && (
                <>
                  <p className="muted small">{t('report.dupHint')}</p>
                  {nearby.length === 0 ? (
                    <p className="muted small">{t('report.noNearby')}</p>
                  ) : (
                    <ul className="candidates">
                      {nearby.map((c) => (
                        <MiniCat key={c.id} cat={c} action={t('report.pick')} busy={busy} onPick={() => send('duplicate', c.id)} />
                      ))}
                    </ul>
                  )}
                </>
              )}
              {kind && kind !== 'duplicate' && (
                <button className="btn btn-primary btn-small" onClick={() => send(kind)} disabled={busy}>
                  {t('report.send')}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {msg && <p className="ok small" role="status">{msg}</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}
