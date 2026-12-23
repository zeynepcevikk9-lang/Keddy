import { useContext, useEffect, useMemo, useState } from 'react';
import { HELP_ENTRIES } from '../data/help';
import { DISTRICTS, districtFor } from '../data/istanbulDistricts';
import { VETS } from '../data/vets';
import { LangContext, useT } from '../i18n';
import { Header } from '../components/Header';
import { approxDistance, getCurrentPosition, inIstanbul, isMobileDevice, type LatLng, type LocationErrorKind, locationErrorKind, locationMessageKey, locationPermission } from '../lib/geo';
import { districtCenter, nearestVets, vetsUrl, vetUrl } from '../lib/vets';
import './help.css';

const BY_NAME = [...DISTRICTS].sort((a, b) => a.name.localeCompare(b.name, 'tr'));

export function HelpScreen() {
  const t = useT();
  const { lang } = useContext(LangContext);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [districtId, setDistrictId] = useState('');
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState<LocationErrorKind | 'outside' | null>(null);
  const [msg, setMsg] = useState('');

  const locate = async (quiet = false) => {
    setLocating(true);
    setLocErr(null);
    try {
      const p = await getCurrentPosition();
      if (inIstanbul(p)) setPos(p);
      else if (!quiet) setLocErr('outside');
    } catch (e) {
      if (!quiet) setLocErr(locationErrorKind(e));
    } finally {
      setLocating(false);
    }
  };
  // Konum izni zaten verilmişse liste kendiliğinden gelir; izin burada sorulmaz.
  useEffect(() => {
    let alive = true;
    locationPermission().then((s) => {
      if (alive && s === 'granted') void locate(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), 5000);
    return () => clearTimeout(id);
  }, [msg]);

  const district = DISTRICTS.find((d) => d.id === districtId);
  const at = pos ?? (district ? districtCenter(district) : null);
  const vets = useMemo(() => (at ? nearestVets(at, VETS) : []), [at?.lat, at?.lng]);

  // Bilgisayarda "tel:" bağlantısı çoğu zaman hiçbir şey yapmaz: numara kopyalanır ve söylenir.
  const call = (phone: string) => {
    if (isMobileDevice()) return;
    setMsg(t('help.dial', { phone }));
    navigator.clipboard?.writeText(phone).then(() => setMsg(t('help.numberCopied', { phone })), () => {});
  };

  return (
    <div className="page help">
      <Header />
      <h1>{t('help.title')}</h1>

      {HELP_ENTRIES.map((h) => (
        <section key={h.id} className="panel help-call">
          <div className="grow">
            <h2>{h.title[lang]}</h2>
            <p>{h.body[lang]}</p>
            <a className="help-source" href={h.sourceUrl} target="_blank" rel="noopener noreferrer">{t('help.source', { src: h.source })}</a>
          </div>
          <a className="btn btn-primary" href={`tel:${h.phone}`} onClick={() => call(h.phone)}>{t('help.call')} {h.phone}</a>
        </section>
      ))}

      <section className="panel">
        <h2>{t('help.vets')}</h2>
        {!pos && (
          <>
            <button className="btn btn-ghost" onClick={() => locate()} disabled={locating}>
              {locating ? <><span className="spinner" aria-hidden="true" /> {t('loc.locating')}</> : t('help.useLocation')}
            </button>
            {locErr && <p className="hint bad" role="alert">{t(locationMessageKey(locErr))}</p>}
            <select className="help-select" value={districtId} onChange={(e) => setDistrictId(e.target.value)} aria-label={t('help.pickDistrict')}>
              <option value="">{t('help.pickDistrict')}</option>
              {BY_NAME.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </>
        )}
        {at && (
          <>
            <ul className="vet-list">
              {vets.map((v) => (
                <li key={`${v.name}-${v.lat}`}>
                  <a className="vet-main" href={vetUrl(v)} target="_blank" rel="noopener noreferrer" aria-label={t('help.openVet', { name: v.name })}>
                    <strong>{v.name}</strong>
                    <svg className="vet-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                    <span className="muted small">
                      {[v.district, pos && (approxDistance(v.m) ?? t('map.near'))].filter(Boolean).join(' · ')}
                      {v.always && <span className="vet-always">{t('help.always')}</span>}
                    </span>
                  </a>
                  {v.phone && <a className="btn btn-ghost btn-small" href={`tel:${v.phone}`} onClick={() => call(v.phone)} aria-label={`${t('help.call')}: ${v.name}`}>{t('help.call')}</a>}
                </li>
              ))}
            </ul>
            <a className="btn btn-ghost" href={vetsUrl(districtFor(at).name)} target="_blank" rel="noopener noreferrer">{t('help.findVets')}</a>
            <p className="muted small">
              {t('help.vetsNote')} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
            </p>
          </>
        )}
      </section>
      {msg && <p className="toast" role="status">{msg}</p>}
    </div>
  );
}
