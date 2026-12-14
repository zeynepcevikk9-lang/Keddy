import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { Header } from '../components/Header';
import { CameraIcon, PawIcon } from '../components/Icons';
import type { Cat } from '../data/types';
import { useDailyTasks } from '../hooks';
import { useT } from '../i18n';
import { distanceMeters, getCurrentPosition, ISTANBUL_CENTER, type LatLng } from '../lib/geo';

// Başlangıç semtleri (haritada gezinmek için; kedi sayıları gerçek veriden gelir).
const NEIGHBORHOODS: { name: string; lat: number; lng: number }[] = [
  { name: 'Galata', lat: 41.0256, lng: 28.9742 },
  { name: 'Karaköy', lat: 41.0242, lng: 28.9775 },
  { name: 'Cihangir', lat: 41.0318, lng: 28.9829 },
  { name: 'Balat', lat: 41.0294, lng: 28.9487 },
  { name: 'Moda', lat: 40.9836, lng: 29.0257 },
  { name: 'Kadıköy', lat: 40.9907, lng: 29.029 },
];

const EYES_KNOWN = `<span class="pulse"></span><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="#FFB98A" fill-opacity=".18"/><circle cx="22" cy="22" r="15" fill="#4A3B63" stroke="#FFB98A" stroke-width="2"/><path d="M11 22 Q15.5 15 20 22 Q15.5 27 11 22Z M24 22 Q28.5 15 33 22 Q28.5 27 24 22Z" fill="#FFB98A"/><rect x="14.8" y="18.5" width="1.6" height="7" rx=".8" fill="#4A3B63"/><rect x="27.8" y="18.5" width="1.6" height="7" rx=".8" fill="#4A3B63"/></svg>`;
const EYES_UNKNOWN = `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="#C6B5D8" fill-opacity=".15"/><circle cx="22" cy="22" r="15" fill="#FFFFFF" stroke="#C6B5D8" stroke-width="2"/><text x="22" y="28" text-anchor="middle" font-size="16" font-weight="700" fill="#9A8DB0" font-family="Nunito">?</text></svg>`;
const EYES_BIG = `<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46" fill="none" stroke="#FFB98A" stroke-opacity=".35" stroke-width="1.5"/><circle cx="48" cy="48" r="38" fill="#FFB98A" fill-opacity=".2"/><circle cx="48" cy="48" r="26" fill="#4A3B63" stroke="#FFB98A" stroke-width="3"/><path d="M30 48 Q38 36 46 48 Q38 58 30 48Z M50 48 Q58 36 66 48 Q58 58 50 48Z" fill="#FFB98A"/><rect x="36.5" y="42" width="2.4" height="12" rx="1.2" fill="#4A3B63"/><rect x="56.5" y="42" width="2.4" height="12" rx="1.2" fill="#4A3B63"/></svg>`;

function catIcon(known: boolean, selected: boolean) {
  if (selected)
    return L.divIcon({ className: 'cat-marker selected', html: EYES_BIG, iconSize: [96, 96], iconAnchor: [48, 48] });
  return L.divIcon({
    className: `cat-marker${known ? ' known' : ''}`,
    html: known ? EYES_KNOWN : EYES_UNKNOWN,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}
const youIcon = L.divIcon({ className: 'you-marker', html: '<span></span>', iconSize: [18, 18], iconAnchor: [9, 9] });

function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

function SelectedCat({ cat, known, me }: { cat: Cat; known: boolean; me: LatLng | null }) {
  const t = useT();
  const photo = usePhoto(cat.photoPath);
  const verified = cat.sighterCount >= 2;
  return (
    <div className="sheet-cat">
      <div className="sheet-cat-row">
        <div className="avatar" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          {!photo && <CatSilhouette size={34} body="#4A3B63" eyes="#FFB98A" />}
        </div>
        <div className="grow">
          <div className="cat-title">
            {cat.name}
            <span className={`badge ${verified ? 'badge-ok' : ''}`}>{verified ? t('map.verified') : t('map.unverified')}</span>
          </div>
          <div className="muted small">
            {[cat.area, t('map.seenBy', { n: cat.sighterCount })].filter(Boolean).join(' · ')}
          </div>
        </div>
        {me && (
          <div className="dist">
            <div className="dist-num">{formatDistance(distanceMeters(me, cat))}</div>
          </div>
        )}
      </div>
      <p className="muted tiny">{t('map.approx')}</p>
      {known && (
        <a className="btn btn-ghost" href={`#/cat/${cat.id}`}>
          {t('map.open')}
        </a>
      )}
    </div>
  );
}

export function MapScreen() {
  const t = useT();
  const { cats, sightings } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.Marker | null>(null);
  const [selected, setSelected] = useState<Cat | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [activeArea, setActiveArea] = useState('Galata');
  const { tasks } = useDailyTasks();

  const mine = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);

  const areas = useMemo(() => {
    const counts = new Map<string, { total: number; mine: number }>();
    for (const c of cats) {
      const a = counts.get(c.area) ?? { total: 0, mine: 0 };
      a.total++;
      if (mine.has(c.id)) a.mine++;
      counts.set(c.area, a);
    }
    const known = NEIGHBORHOODS.map((n) => ({ ...n, ...(counts.get(n.name) ?? { total: 0, mine: 0 }) }));
    // kullanıcıların eklediği diğer semtler
    const extra = [...counts.entries()]
      .filter(([name]) => name && !NEIGHBORHOODS.some((n) => n.name === name))
      .map(([name, cnt]) => {
        const list = cats.filter((c) => c.area === name);
        return {
          name,
          lat: list.reduce((s, c) => s + c.lat, 0) / list.length,
          lng: list.reduce((s, c) => s + c.lng, 0) / list.length,
          ...cnt,
        };
      });
    return [...known, ...extra];
  }, [cats, mine]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView(
      [ISTANBUL_CENTER.lat, ISTANBUL_CENTER.lng],
      16,
    );
    // Sade vektör harita: vapur hatları, raylar ve mekân simgeleri yok.
    // Harita kütüphanesi ayrı parça olarak yüklenir; ilk açılış hızlı kalır.
    Promise.all([
      import('@maplibre/maplibre-gl-leaflet'),
      import('../lib/mapStyle'),
      import('maplibre-gl'),
      import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
      import('maplibre-gl/dist/maplibre-gl.css'),
    ]).then(
      ([{ maplibreGL }, { SOFT_STYLE }, maplibre, worker]) => {
        if (mapRef.current !== map) return;
        // Paketlenince MapLibre kendi worker dosyasını bulamıyor; adresini açıkça veriyoruz.
        maplibre.setWorkerUrl(new URL(worker.default, window.location.href).href);
        maplibreGL({ style: SOFT_STYLE, attributionControl: false } as Parameters<typeof maplibreGL>[0]).addTo(map);
      },
    );
    map.attributionControl.addAttribution(
      '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    );
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    // Konum izni daha önce verildiyse sessizce konumu göster (izin sormaz).
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((p) => {
        if (p.state === 'granted') getCurrentPosition().then(setMe).catch(() => {});
      })
      .catch(() => {});
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !me) return;
    if (!youRef.current) youRef.current = L.marker([me.lat, me.lng], { icon: youIcon, interactive: false, title: t('map.you') }).addTo(map);
    else youRef.current.setLatLng([me.lat, me.lng]);
  }, [me, t]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const c of cats) {
      const isSel = selected?.id === c.id;
      if (isSel) L.circle([c.lat, c.lng], { radius: 120, color: '#FFB98A', weight: 1, opacity: 0.5, fillOpacity: 0.06 }).addTo(layer);
      L.marker([c.lat, c.lng], { icon: catIcon(mine.has(c.id), isSel), title: c.name, keyboard: true, zIndexOffset: isSel ? 1000 : 0 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected(c);
        })
        .addTo(layer);
    }
  }, [cats, mine, selected]);

  const locate = () =>
    getCurrentPosition()
      .then((p) => {
        setMe(p);
        mapRef.current?.flyTo([p.lat, p.lng], 17);
      })
      .catch(() => {});

  return (
    <div className="map-screen">
      <div ref={mapEl} className="map" role="application" aria-label={t('nav.map')} />
      <div className="map-vignette" aria-hidden="true" />
      <div className="map-overlay-top">
        <Header />
        <div className="chips">
          <a className="chip chip-tasks" href="#/tasks">
            <PawIcon size={16} /> {t('tasks.mapChip', { done: tasks.filter((x) => x.done).length, total: tasks.length })}
          </a>
          {areas.map((a) => (
            <button
              key={a.name}
              className={`chip ${activeArea === a.name ? 'chip-amber' : ''}`}
              aria-pressed={activeArea === a.name}
              onClick={() => {
                setActiveArea(a.name);
                setSelected(null);
                mapRef.current?.flyTo([a.lat, a.lng], 16);
              }}
            >
              {a.name}
              {a.total > 0 && <span className="chip-count">{a.mine}/{a.total}</span>}
            </button>
          ))}
        </div>
      </div>
      <button className="fab-locate" onClick={locate} aria-label={t('map.locateMe')} title={t('map.locateMe')}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
      </button>
      <section className="sheet" aria-live="polite">
        <div className="sheet-handle" />
        {selected ? (
          <SelectedCat cat={selected} known={mine.has(selected.id)} me={me} />
        ) : cats.length === 0 ? (
          <div className="sheet-empty">
            <div className="sheet-empty-art">
              <CatSilhouette size={56} body="#4A3B63" />
            </div>
            <div>
              <div className="sheet-empty-title">{t('map.emptyTitle')}</div>
              <p className="muted small">{t('map.emptyBody')}</p>
            </div>
          </div>
        ) : null}
        <button className="btn btn-primary" onClick={() => navigate('/catch')}>
          <CameraIcon color="#4A3B63" /> {t('map.catch')}
        </button>
      </section>
    </div>
  );
}
