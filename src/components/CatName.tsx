import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { type TKey, useT } from '../i18n';
import { type CatNames, isNameKing, NAME_KING_AT, NAME_MAX, nameProblem, type NameStats, RENAME_MIN_DAYS, renameBlock } from '../lib/catNames';
import { ruleError } from '../lib/matching';
import { useFmtDate } from './Postcard';
import './catnames.css';

function Crown({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="crown">
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/** Kedi kartındaki "İsim tahtı": şu anki ismi veren, önceki isimler, isim değiştirme. */
export function CatNamePanel({ cat }: { cat: Cat }) {
  const t = useT();
  const fmt = useFmtDate();
  const { session, refresh } = useApp();
  const [data, setData] = useState<CatNames | null>(null);
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  const load = useCallback(() => {
    let alive = true;
    store
      .catNames(cat.id)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [cat.id]);
  useEffect(load, [load, cat.name]);
  // Başka kediye geçince form ve mesajlar sıfırlanır; tebrik birkaç saniye sonra kaybolur.
  useEffect(() => {
    setOpen(false);
    setValue('');
    setErr('');
    setDone('');
    setShowAll(false);
  }, [cat.id]);
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(''), 4000);
    return () => window.clearTimeout(id);
  }, [done]);

  if (!data || data.history.length === 0) return null;
  const [current, ...earlier] = data.history;
  const renames = data.history.filter((h) => h.renamed).length;
  const block = data.status ? renameBlock(data.status, session.isGuest) : null;
  const who = (by: string | null) => by ?? t('names.unknown');
  const problem = value.trim() ? nameProblem(value) : null;

  const blockText = () => {
    if (!block) return '';
    const vars: Record<string, string | number> = { left: RENAME_MIN_DAYS - (data.status?.days ?? 0) };
    if (block.until) vars.date = fmt(block.until.toISOString(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    return t(`names.block.${block.code}` as TKey, vars);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || !value.trim()) return;
    setBusy(true);
    setErr('');
    try {
      const name = await store.renameCat(cat.id, value);
      setDone(t('names.done', { name }));
      setOpen(false);
      setValue('');
      await refresh();
      load();
    } catch (e2) {
      const code = ruleError(e2);
      setErr(code ? t(`rule.${code}` as TKey) : t('common.error', { msg: (e2 as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  const days = Math.min(data.status?.days ?? 0, RENAME_MIN_DAYS);
  const shown = showAll ? earlier : earlier.slice(0, 3);

  return (
    <section className="panel name-throne" aria-labelledby="name-throne-h">
      <div className="nt-head">
        <Crown size={22} />
        <h2 id="name-throne-h">{t('names.title')}</h2>
        {renames > 0 && <span className="chip chip-static nt-hands">{t('names.handsChanged', { n: renames })}</span>}
      </div>

      <div className="nt-current">
        <span className="muted small">{t('names.current')}</span>
        <strong className="nt-name">{current.name}</strong>
        <span className="small">
          {current.byMe ? t('names.byYou') : t('names.by', { who: who(current.by) })} · {t('names.since', { date: fmt(current.at) })}
        </span>
      </div>

      {earlier.length > 0 && (
        <div className="nt-history">
          <h3 className="small">{t('names.history', { n: earlier.length })}</h3>
          <ol>
            {shown.map((h) => (
              <li key={h.at + h.name}>
                <span className="nt-old">{h.name}</span>
                <span className="muted small">
                  {who(h.by)} · {h.renamed ? t('names.historyTook') : t('names.historyFirst')} · {fmt(h.at)}
                </span>
              </li>
            ))}
          </ol>
          {earlier.length > 3 && !showAll && (
            <button className="btn btn-ghost btn-small" onClick={() => setShowAll(true)}>
              {t('ig.showAll', { n: earlier.length })}
            </button>
          )}
        </div>
      )}

      <p className="muted small">{t('names.how')}</p>

      {data.status && (
        <>
          {!data.status.namer && (
            <div className="nt-progress" role="progressbar" aria-valuemin={0} aria-valuemax={RENAME_MIN_DAYS} aria-valuenow={days} aria-label={t('names.progress', { days, need: RENAME_MIN_DAYS })}>
              <div className="nt-dots" aria-hidden="true">
                {Array.from({ length: RENAME_MIN_DAYS }, (_, i) => (
                  <span key={i} className={i < days ? 'on' : ''} />
                ))}
              </div>
              <span className="small">{t('names.progress', { days, need: RENAME_MIN_DAYS })}</span>
            </div>
          )}
          {block ? (
            <p className="nt-block small">{blockText()}</p>
          ) : open ? (
            <form className="nt-form" onSubmit={submit}>
              <label className="field">
                <span>{t('names.newName')}</span>
                <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={NAME_MAX} placeholder={current.name} autoFocus required />
              </label>
              {problem && <p className="error small">{t(`names.problem.${problem}` as TKey)}</p>}
              <p className="muted small">{t('names.rules')}</p>
              <div className="actions">
                <button className="btn btn-primary btn-small" type="submit" disabled={busy || !!problem || !value.trim()}>
                  {busy ? t('names.saving') : t('names.save')}
                </button>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => setOpen(false)}>
                  {t('names.cancel')}
                </button>
              </div>
            </form>
          ) : (
            <button className="btn btn-primary nt-open" onClick={() => { setDone(''); setOpen(true); }}>
              <Crown /> {t('names.open')}
            </button>
          )}
        </>
      )}
      {done && <p className="toast" role="status">{done}</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}

/** Profilde: kaç kedinin ismini taşıyorsun, "İsim kralı" rozeti. */
export function NameStatsPanel() {
  const t = useT();
  const { cats } = useApp();
  const [s, setS] = useState<NameStats | null>(null);
  useEffect(() => {
    let alive = true;
    store
      .myNameStats()
      .then((x) => alive && setS(x))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cats]);
  if (!s) return null;
  const king = isNameKing(s);
  return (
    <section className={`panel name-stats ${king ? 'king' : ''}`}>
      <div className="nt-head">
        <Crown size={22} />
        <h2>{t('names.profileTitle')}</h2>
        {king && <span className="chip chip-static nt-king">{t('names.king')}</span>}
      </div>
      <p className="big">{t('names.held', { n: s.held })}</p>
      <p className="muted small">
        {t('names.taken', { n: s.taken })} · {t('names.lost', { n: s.lost })}
      </p>
      <p className="small">{king ? t('names.kingHint', { n: s.held }) : t('names.kingNext', { n: NAME_KING_AT })}</p>
    </section>
  );
}
