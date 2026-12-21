import { useContext, useState } from 'react';
import { HELP_ENTRIES } from '../data/help';
import { LangContext, useT } from '../i18n';
import { Header } from '../components/Header';
import { getCurrentPosition, type LatLng, locationErrorKind, locationMessageKey } from '../lib/geo';
import { vetsUrl } from '../lib/vets';

export function HelpScreen() {
  const t = useT();
  const { lang } = useContext(LangContext);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [status, setStatus] = useState('');
  const [msg, setMsg] = useState('');

  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState('');
  const useLoc = async () => {
    if (locating) return;
    setMsg('');
    setLocErr('');
    setLocating(true);
    try {
      setPos(await getCurrentPosition());
    } catch (e) {
      // Kısa süreli bildirim yerine kalıcı ve açık bir mesaj: veteriner bağlantısı İstanbul geneline düşer.
      setLocErr(`${t(locationMessageKey(locationErrorKind(e)))} ${t('help.vetsFallback')}`);
    } finally {
      setLocating(false);
    }
  };

  const infoText = () => {
    const parts = [];
    if (pos) parts.push(`Konum / Location: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)} (https://www.google.com/maps?q=${pos.lat.toFixed(5)},${pos.lng.toFixed(5)})`);
    if (status.trim()) parts.push(`Durum / Status: ${status.trim()}`);
    parts.push('Sokak kedisi / Street cat');
    return parts.join('\n');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(infoText());
      setMsg(t('help.copied'));
    } catch (e) {
      setMsg(t('common.error', { msg: (e as Error).message }));
    }
  };

  // Tam konum yalnızca kullanıcının isteğiyle, yalnızca açtığı harita servisine gider.
  // Konum yoksa İstanbul geneli açılır.
  const vets = vetsUrl(pos);

  return (
    <div className="page help">
      <Header />
      <h1>{t('help.title')}</h1>
      <p>{t('help.intro')}</p>
      <p className="warning" role="note">{t('help.noMedical')}</p>

      <section className="panel">
        <button className="btn btn-ghost" onClick={useLoc} disabled={locating}>
          {locating ? <><span className="spinner" aria-hidden="true" /> {t('loc.locating')}</> : t('help.useLocation')}
        </button>
        <p className="muted small">{t('help.locationNote')}</p>
        {pos && <p className="small">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}</p>}
        {locErr && <p className="hint bad" role="alert">{locErr}</p>}
        <label className="field">
          <span>{t('help.statusPh')}</span>
          <input value={status} onChange={(e) => setStatus(e.target.value)} maxLength={200} />
        </label>
      </section>

      <ol className="help-list">
        {HELP_ENTRIES.map((h) => (
          <li key={h.id} className="panel">
            <h2>{h.title[lang]}</h2>
            <p>{h.body[lang]}</p>
            {!h.verified && <p className="unverified">{t('help.unverified')}</p>}
            {h.source && (
              <p className="muted small">
                {h.sourceUrl ? (
                  <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer">{t('help.source', { src: h.source })}</a>
                ) : (
                  t('help.source', { src: h.source })
                )}
                {h.checkedAt ? ` · ${h.checkedAt}` : ''}
              </p>
            )}
            <div className="actions">
              {h.action === 'copyInfo' && (
                <button className="btn btn-ghost btn-small" onClick={copy}>{t('help.copyInfo')}</button>
              )}
              {h.phone && h.verified && (
                <a className="btn btn-primary btn-small" href={`tel:${h.phone}`}>{t('help.call')} {h.phone}</a>
              )}
              {h.action === 'findVets' && (
                <>
                  <a className="btn btn-ghost btn-small" href={vets} target="_blank" rel="noopener noreferrer">{pos ? t('help.findVets') : t('help.findVetsCity')}</a>
                  {!pos && (
                    <button className="btn btn-ghost btn-small" onClick={useLoc} disabled={locating}>{t('help.useLocation')}</button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="muted small">{t('help.night')}</p>
      {msg && <p className="toast" role="status">{msg}</p>}
    </div>
  );
}
