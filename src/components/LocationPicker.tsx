import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { addBaseLayer, closeMap, PINCH_OPTIONS } from '../lib/baseMap';
import { inIstanbul, lastKnownPosition, type LatLng, pickerStart } from '../lib/geo';

/** Konum alınamadığında kedinin yerini haritada elle seçtirir: harita kayar, iğne ortada sabit durur. */
export function LocationPicker({ start, onPick, onClose }: { start?: LatLng | null; onPick: (p: LatLng) => void; onClose: () => void }) {
  const t = useT();
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [outside, setOutside] = useState(false);

  useEffect(() => {
    if (!el.current) return;
    const c = pickerStart(start, lastKnownPosition());
    const map = L.map(el.current, { zoomControl: false, attributionControl: true, ...PINCH_OPTIONS }).setView([c.lat, c.lng], 17);
    mapRef.current = map;
    addBaseLayer(map, () => mapRef.current === map);
    const check = () => {
      const m = map.getCenter();
      setOutside(!inIstanbul({ lat: m.lat, lng: m.lng }));
    };
    map.on('moveend', check);
    return () => {
      closeMap(map);
      mapRef.current = null;
    };
  }, [start]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const confirm = () => {
    const m = mapRef.current?.getCenter();
    if (m && inIstanbul({ lat: m.lat, lng: m.lng })) onPick({ lat: m.lat, lng: m.lng });
  };

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-labelledby="picker-title">
      <div className="picker-head">
        <div>
          <h2 id="picker-title">{t('loc.pickTitle')}</h2>
          <p className="muted small">{t('loc.pickHint')}</p>
        </div>
        <button className="iconbtn" onClick={onClose} aria-label={t('loc.cancel')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="picker-map">
        <div ref={el} className="map" />
        <svg className="picker-pin" width="40" height="52" viewBox="0 0 40 52" aria-hidden="true">
          <path d="M20 50C20 50 4 31 4 19a16 16 0 0 1 32 0c0 12-16 31-16 31Z" fill="var(--accent)" stroke="#fff" strokeWidth="3" />
          <circle cx="20" cy="19" r="6" fill="#fff" />
        </svg>
        <span className="picker-shadow" aria-hidden="true" />
      </div>
      <div className="picker-foot">
        {outside && <p className="hint bad">{t('loc.outside')}</p>}
        <button className="btn btn-primary" onClick={confirm} disabled={outside}>
          {t('loc.pickConfirm')}
        </button>
      </div>
    </div>
  );
}
