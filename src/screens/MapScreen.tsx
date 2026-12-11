import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp } from '../AppContext';
import { Header } from '../components/Header';
import { CameraIcon } from '../components/Icons';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { ISTANBUL_CENTER } from '../lib/geo';

const EYES_KNOWN = `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="#FFB547" fill-opacity=".18"/><circle cx="22" cy="22" r="15" fill="#0D1128" stroke="#FFB547" stroke-width="2"/><path d="M11 22 Q15.5 15 20 22 Q15.5 27 11 22Z M24 22 Q28.5 15 33 22 Q28.5 27 24 22Z" fill="#FFB547"/><rect x="14.8" y="18.5" width="1.6" height="7" rx=".8" fill="#0D1128"/><rect x="27.8" y="18.5" width="1.6" height="7" rx=".8" fill="#0D1128"/></svg>`;
const EYES_UNKNOWN = `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="#7F8BBF" fill-opacity=".15"/><circle cx="22" cy="22" r="15" fill="#0D1128" stroke="#5E6AA0" stroke-width="2"/><text x="22" y="28" text-anchor="middle" font-size="16" fill="#9AA3C7" font-family="Inter">?</text></svg>`;

function icon(known: boolean, selected: boolean) {
  return L.divIcon({
    className: `cat-marker${selected ? ' selected' : ''}`,
    html: known ? EYES_KNOWN : EYES_UNKNOWN,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

export function MapScreen() {
  const t = useT();
  const { cats, sightings } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const [selected, setSelected] = useState<Cat | null>(null);

  const mine = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);

  const areas = useMemo(() => {
    const m = new Map<string, { total: number; mine: number; lat: number; lng: number }>();
    for (const c of cats) {
      const key = c.area || '—';
      const a = m.get(key) ?? { total: 0, mine: 0, lat: 0, lng: 0 };
      a.total++;
      if (mine.has(c.id)) a.mine++;
      a.lat += c.lat;
      a.lng += c.lng;
      m.set(key, a);
    }
    return [...m.entries()]
      .map(([name, a]) => ({ name, ...a, lat: a.lat / a.total, lng: a.lng / a.total }))
      .filter((a) => a.name !== '—')
      .sort((x, y) => y.total - x.total)
      .slice(0, 6);
  }, [cats, mine]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView(
      [ISTANBUL_CENTER.lat, ISTANBUL_CENTER.lng],
      15,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'night-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const c of cats) {
      const known = mine.has(c.id);
      const isSel = selected?.id === c.id;
      if (isSel) {
        L.circle([c.lat, c.lng], { radius: 120, color: '#FFB547', weight: 1, fillOpacity: 0.08 }).addTo(layer);
      }
      L.marker([c.lat, c.lng], { icon: icon(known, isSel), title: c.name, keyboard: true })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected(c);
        })
        .addTo(layer);
    }
  }, [cats, mine, selected]);

  return (
    <div className="map-screen">
      <div ref={mapEl} className="map" role="application" aria-label={t('nav.map')} />
      <div className="map-overlay-top">
        <Header />
        {areas.length > 0 && (
          <div className="chips">
            {areas.map((a, i) => (
              <button
                key={a.name}
                className={`chip ${i === 0 ? 'chip-amber' : ''}`}
                onClick={() => mapRef.current?.flyTo([a.lat, a.lng], 16)}
              >
                {a.name} {a.mine}/{a.total}
              </button>
            ))}
          </div>
        )}
      </div>
      <section className="sheet" aria-live="polite">
        <div className="sheet-handle" />
        {selected ? (
          <div className="sheet-cat">
            <div className="sheet-cat-row">
              <div className="avatar-dot" aria-hidden="true">
                <svg width="40" height="46" viewBox="0 0 100 120"><polygon points="34,30 36,8 50,22" fill="#0D1128" /><polygon points="66,30 64,8 50,22" fill="#0D1128" /><circle cx="50" cy="42" r="22" fill="#0D1128" /><ellipse cx="50" cy="90" rx="28" ry="30" fill="#0D1128" /></svg>
              </div>
              <div className="grow">
                <div className="cat-title">
                  {selected.name}
                  <span className={`badge ${selected.sighterCount >= 2 ? 'badge-ok' : ''}`}>
                    {selected.sighterCount >= 2 ? t('map.verified') : t('map.unverified')}
                  </span>
                </div>
                <div className="muted">
                  {[selected.area, t('map.seenBy', { n: selected.sighterCount })].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
            <p className="muted small">{t('map.approx')}</p>
            {mine.has(selected.id) && (
              <a className="btn btn-ghost" href={`#/cat/${selected.id}`}>
                {t('map.open')}
              </a>
            )}
          </div>
        ) : (
          cats.length === 0 && <p className="muted center">{t('map.empty')}</p>
        )}
        <button className="btn btn-primary" onClick={() => navigate('/catch')}>
          <CameraIcon color="#0D1128" /> {t('map.catch')}
        </button>
      </section>
    </div>
  );
}
