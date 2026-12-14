import L from 'leaflet';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { ClockStrip, useCatClocks, useClockSummary } from '../components/CatClock';
import { Header } from '../components/Header';
import { CameraIcon, PawIcon, RouteIcon } from '../components/Icons';
import { CAT_VIEWBOX, catShape } from '../lib/logo';
import type { Cat } from '../data/types';
import { useDailyTasks } from '../hooks';
import { LangContext, useT } from '../i18n';
import { PASSPORT_STOPS, stopById } from '../lib/passport';
import { type CatClock, likelyAround } from '../lib/catClock';
import { addBaseLayer, addPlaceLabels } from '../lib/baseMap';
import { distanceMeters, getCurrentPosition, inIstanbul, ISTANBUL_CENTER, type LatLng, type LocationErrorKind, locationErrorKind, locationPermission } from '../lib/geo';

// Başlangıç semtleri: pasaport durakları (haritada gezinmek için; kedi sayıları gerçek veriden gelir).
const NEIGHBORHOODS: { name: string; lat: number; lng: number }[] = PASSPORT_STOPS.map(({ name, lat, lng }) => ({ name, lat, lng }));

// Haritadaki kedi işaretleri: yuvarlak içinde oturan kedi silüeti (logodaki kediyle aynı çizim).
const catIn = (x: number, y: number, w: number, color: string, bg: string) =>
  `<svg x="${x}" y="${y}" width="${w}" height="${w * 1.2}" viewBox="${CAT_VIEWBOX}">${catShape(color, bg)}</svg>`;
const EYES_KNOWN = `<span class="pulse"></span><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" fill="#DEF1EE" stroke="#FFFFFF" stroke-width="3"/>${catIn(12.5, 10, 19, '#0D6967', '#DEF1EE')}</svg>`;
const EYES_UNKNOWN = `<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="16" fill="#FFFFFF" stroke="#B9B29C" stroke-width="1.5" stroke-dasharray="3 3"/><text x="22" y="28" text-anchor="middle" font-size="17" fill="#3F4B2E" font-family="Cormorant Garamond, Georgia, serif">?</text></svg>`;
const EYES_BIG = `<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="40" fill="#1F4E9C" fill-opacity=".08" stroke="#1F4E9C" stroke-opacity=".4" stroke-width="1.2" stroke-dasharray="3 5"/><circle cx="48" cy="48" r="26" fill="#0D6967" stroke="#FFFFFF" stroke-width="3"/>${catIn(34, 30, 28, '#F7F3EA', '#0D6967')}</svg>`;

function catIcon(known: boolean, selected: boolean, now: 'around' | 'dim' | null = null) {
  if (selected)
    return L.divIcon({ className: 'cat-marker selected', html: EYES_BIG, iconSize: [96, 96], iconAnchor: [48, 48] });
  return L.divIcon({
    className: `cat-marker${known ? ' known' : ''}${now ? ` ${now}` : ''}`,
    html: known ? EYES_KNOWN : EYES_UNKNOWN,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}
const youIcon = L.divIcon({ className: 'you-marker', html: '<span></span>', iconSize: [18, 18], iconAnchor: [9, 9] });

function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

function SheetClock({ clock, hour }: { clock: CatClock; hour: number }) {
  const t = useT();
  const s = useClockSummary()(clock);
  return (
    <div className="sheet-clock">
      <div className="sheet-clock-text">
        <strong>{s.usually}</strong>
        <span>{likelyAround(clock.hist, hour) ? t('clock.aroundNow') : s.peak}</span>
      </div>
      <ClockStrip hist={clock.hist} hour={hour} />
    </div>
  );
}

function SelectedCat({ cat, known, me, clock, hour }: { cat: Cat; known: boolean; me: LatLng | null; clock: CatClock | null; hour: number }) {
  const t = useT();
  const photo = usePhoto(cat.photoPath);
  const verified = cat.sighterCount >= 2;
  return (
    <div className="sheet-cat">
      <div className="sheet-cat-row">
        <div className={`avatar ${!photo && cat.photoPath ? 'skeleton' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          {!photo && !cat.photoPath && <CatSilhouette size={34} />}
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
      {clock && <SheetClock clock={clock} hour={hour} />}
      <p className="muted tiny">{t('map.approx')}</p>
      {known && (
        <a className="btn btn-ghost" href={`#/cat/${cat.id}`}>
          {t('map.open')}
        </a>
      )}
    </div>
  );
}

export function MapScreen({ focus }: { focus?: string }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.Marker | null>(null);
  const [selected, setSelected] = useState<Cat | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [activeArea, setActiveArea] = useState('Galata');
  const { tasks } = useDailyTasks();
  const { get: clockOf, hour } = useCatClocks();
  const [nowOnly, setNowOnly] = useState(false);
  const around = useMemo(() => {
    const ids = new Set<string>();
    for (const c of cats) {
      const clock = clockOf(c.id);
      if (clock && likelyAround(clock.hist, hour)) ids.add(c.id);
    }
    return ids;
  }, [cats, clockOf, hour]);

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
    addBaseLayer(map, () => mapRef.current === map);
    addPlaceLabels(map, lang);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    // Konum izni daha önce verildiyse sessizce konumu göster (izin sormaz).
    locationPermission().then((state) => {
      if (state === 'granted') getCurrentPosition().then(setMe).catch(() => {});
    });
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
      if (isSel) L.circle([c.lat, c.lng], { radius: 120, color: '#1F4E9C', weight: 1, opacity: 0.5, fillOpacity: 0.1, dashArray: '3 5' }).addTo(layer);
      const now = nowOnly ? (around.has(c.id) ? 'around' : 'dim') : null;
      L.marker([c.lat, c.lng], { icon: catIcon(mine.has(c.id), isSel, now), title: c.name, keyboard: true, zIndexOffset: isSel ? 1000 : now === 'around' ? 500 : 0 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected(c);
        })
        .addTo(layer);
    }
  }, [cats, mine, selected, nowOnly, around]);

  // Pasaporttan gelince (#/map/<durak>) o semte uç.
  useEffect(() => {
    const stop = focus ? stopById(focus) : undefined;
    if (!stop || !mapRef.current) return;
    setActiveArea(stop.name);
    setSelected(null);
    mapRef.current.setView([stop.lat, stop.lng], 16);
  }, [focus]);

  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState<LocationErrorKind | 'outside' | null>(null);
  useEffect(() => {
    if (!locErr) return;
    const id = setTimeout(() => setLocErr(null), 9000);
    return () => clearTimeout(id);
  }, [locErr]);
  const locate = () => {
    if (locating) return;
    setLocating(true);
    setLocErr(null);
    getCurrentPosition()
      .then((p) => {
        setMe(p);
        if (!inIstanbul(p)) setLocErr('outside');
        else mapRef.current?.flyTo([p.lat, p.lng], 17);
      })
      .catch((e) => setLocErr(locationErrorKind(e)))
      .finally(() => setLocating(false));
  };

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
          <a className="chip chip-routes" href="#/explore">
            <RouteIcon size={16} /> {t('explore.mapChip')}
          </a>
          {cats.length > 0 && (
            <button className={`chip chip-now ${nowOnly ? 'chip-amber' : ''}`} aria-pressed={nowOnly} onClick={() => setNowOnly((v) => !v)}>
              <span className="dot" aria-hidden="true" />
              {nowOnly ? t('clock.mapChipOn', { n: around.size }) : t('clock.mapChip')}
            </button>
          )}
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
      {locErr && (
        <div className="map-toast" role="alert">
          <span>{t(`loc.${locErr}`)}</span>
          <button className="iconbtn iconbtn-sm" onClick={() => setLocErr(null)} aria-label={t('loc.cancel')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      )}
      <button className={`fab-locate${locating ? ' busy' : ''}${me ? ' has-fix' : ''}`} onClick={locate} aria-label={t('map.locateMe')} title={t('map.locateMe')} aria-busy={locating}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
      </button>
      <section className="sheet" aria-live="polite">
        <div className="sheet-handle" />
        {selected ? (
          <SelectedCat cat={selected} known={mine.has(selected.id)} me={me} clock={clockOf(selected.id)} hour={hour} />
        ) : nowOnly && around.size === 0 ? (
          <p className="muted small">{t('clock.mapNone')}</p>
        ) : cats.length === 0 ? (
          <div className="sheet-empty">
            <div className="sheet-empty-art">
              <CatSilhouette size={56} />
            </div>
            <div>
              <div className="sheet-empty-title">{t('map.emptyTitle')}</div>
              <p className="muted small">{t('map.emptyBody')}</p>
            </div>
          </div>
        ) : null}
        <button className="btn btn-primary" onClick={() => navigate('/catch')}>
          <CameraIcon /> {t('map.catch')}
        </button>
      </section>
    </div>
  );
}
