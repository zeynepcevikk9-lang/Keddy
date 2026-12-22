import L from 'leaflet';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { Comments } from '../components/Comments';
import { DirectionsButton, SheetPhoto } from '../components/CatSheet';
import { GalleryLightbox, GalleryStrip, useGallery } from '../components/CatGallery';
import { FollowButton, FollowNews } from '../components/Follow';
import { ClockStrip, useCatClocks, useClockSummary } from '../components/CatClock';
import { useXp } from '../components/Header';
import { store } from '../data/store';
import { levelProgress, profileFrame } from '../lib/levels';
import { CameraIcon, HeartPlusIcon, PawIcon, RouteIcon } from '../components/Icons';
import { CAT_VIEWBOX, catShape } from '../lib/logo';
import type { Cat } from '../data/types';
import { useDailyTasks } from '../hooks';
import { LangContext, useT } from '../i18n';
import { PASSPORT_STOPS, stopById } from '../lib/passport';
import { type CatClock, likelyAround } from '../lib/catClock';
import { addBaseLayer, addPlaceLabels, type BaseLayer, ISTANBUL_BOUNDS, MIN_ZOOM } from '../lib/baseMap';
import { MapSearch } from '../components/MapSearch';
import type { SearchResult } from '../lib/placeSearch';
import './map.css';
import { distanceMeters, getCurrentPosition, inIstanbul, ISTANBUL_CENTER, lastKnownPosition, type LatLng, type LocationErrorKind, locationErrorKind, locationMessageKey, locationPermission, shouldAutoLocate, watchLivePosition } from '../lib/geo';

// Başlangıç semtleri: pasaport durakları (haritada gezinmek için; kedi sayıları gerçek veriden gelir).
const NEIGHBORHOODS: { name: string; lat: number; lng: number }[] = PASSPORT_STOPS.map(({ name, lat, lng }) => ({ name, lat, lng }));

// Haritadaki kedi işaretleri: kedinin gerçek fotoğrafı yuvarlak, net bir rozette; altında küçük bir sivri uç.
// Henüz görmediğin kediler fotoğrafsız, net bir kedi silüeti ve "?" ile görünür (bulanık fotoğraf yok).
// Seçilen kedi büyür ve etrafında halka döner.
const esc = (u: string) => u.replace(/"/g, '');
const MYSTERY_ART = `<svg viewBox="${CAT_VIEWBOX}" width="62%" height="62%">${catShape('#FFFFFF', '#8C78C8')}</svg>`;
function catIcon(known: boolean, selected: boolean, now: 'around' | 'dim' | null = null, photo = '', delay = 0) {
  const size = selected ? 58 : 44;
  const img = known
    ? photo
      ? `<img src="${esc(photo)}" alt="" />`
      : `<svg viewBox="${CAT_VIEWBOX}" width="60%" height="60%">${catShape('#8C93A8', '#FFFFFF')}</svg>`
    : MYSTERY_ART;
  return L.divIcon({
    className: `cat-pin${known ? ' known' : ' mystery'}${selected ? ' selected' : ''}${now ? ` ${now}` : ''}`,
    html: `<div class="cp-body" style="animation-delay:${delay}ms"><span class="cp-photo">${img}</span>${known ? '' : '<span class="cp-q">?</span>'}<span class="cp-tip"></span></div>`,
    iconSize: [size, size + 10],
    iconAnchor: [size / 2, size + 8],
  });
}
const searchIcon = (label: string) =>
  L.divIcon({
    className: 'search-pin',
    html: `<span class="sp-dot"></span><span class="sp-label">${label.replace(/[<>&"]/g, '')}</span>`,
    iconSize: [0, 0],
  });
const youIcon = L.divIcon({ className: 'you-marker', html: '<span class="radar"></span><span class="radar r2"></span><span class="you-dot"></span>', iconSize: [24, 24], iconAnchor: [12, 12] });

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
  const gallery = useGallery(cat);
  const [galleryAt, setGalleryAt] = useState<number | null>(null);
  return (
    <div className="sheet-cat">
      <div className="sheet-cat-row">
        <SheetPhoto name={cat.name} photo={photo} pending={!photo && !!cat.photoPath} onOpen={gallery.items.length ? () => setGalleryAt(0) : undefined} />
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
      {gallery.items.length > 1 && (
        <div className="sheet-gallery">
          <span className="muted tiny">{t('gal.photos', { n: gallery.items.length })}</span>
          <GalleryStrip g={gallery} name={cat.name} onOpen={setGalleryAt} compact />
        </div>
      )}
      {galleryAt !== null && <GalleryLightbox g={gallery} name={cat.name} start={galleryAt} onClose={() => setGalleryAt(null)} />}
      <FollowNews catId={cat.id} />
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

const VIEW_KEY = 'keddy.mapView';
function savedView(): { lat: number; lng: number; z: number } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? 'null') as { lat: number; lng: number; z: number } | null;
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Number.isFinite(v.z) && inIstanbul(v) ? v : null;
  } catch {
    return null;
  }
}

export function MapScreen({ focus }: { focus?: string }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings, ackFollow } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.Marker | null>(null);
  const baseRef = useRef<BaseLayer | null>(null);
  const searchPinRef = useRef<L.Marker | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Cat | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [activeArea, setActiveArea] = useState('Galata');
  const { tasks } = useDailyTasks();
  const { session } = useApp();
  const { setLang } = useContext(LangContext);
  const xp = useXp();
  const { level: lvl, frac: lvlFrac } = levelProgress(xp);
  const frame = profileFrame(lvl);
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
  // Baloncuklardaki fotoğraflar
  const [photos, setPhotos] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    Promise.all(cats.filter((c) => c.photoPath).map(async (c) => [c.id, await store.photoUrl(c.photoPath!)] as const)).then(
      (list) => alive && setPhotos(Object.fromEntries(list)),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [cats]);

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

  const movedRef = useRef(false);
  // Nokta ekrandan çıkmak üzereyken harita yürüyen kullanıcıyı izlesin mi? Kendisi kaydırınca bırakır.
  const followRef = useRef(false);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    // Son bilinen konum İstanbul içindeyse harita oradan açılır (Galata yerine).
    const last = lastKnownPosition();
    const startAt = last && inIstanbul(last) ? last : ISTANBUL_CENTER;
    const map = L.map(mapEl.current, {
      zoomControl: false,
      attributionControl: true,
      minZoom: MIN_ZOOM,
      maxBounds: ISTANBUL_BOUNDS,
      maxBoundsViscosity: 0.9,
      maxZoom: 19,
    });
    // Aynı oturumda haritaya dönünce son bakılan yer ve zum korunur.
    const saved = savedView();
    if (saved && !focusRef.current) {
      map.setView([saved.lat, saved.lng], saved.z);
      movedRef.current = true;
    } else map.setView([startAt.lat, startAt.lng], last && inIstanbul(last) ? 16 : 15);
    map.on('moveend', () => {
      const c = map.getCenter();
      try {
        sessionStorage.setItem(VIEW_KEY, JSON.stringify({ lat: c.lat, lng: c.lng, z: map.getZoom() }));
      } catch {
        /* gizli mod */
      }
    });
    baseRef.current = addBaseLayer(map, () => mapRef.current === map, lang);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    // Kullanıcı haritayı kendisi kaydırdıysa konum gelince haritayı oradan koparmayız.
    map.on('dragstart', () => {
      movedRef.current = true;
      followRef.current = false;
    });
    // İzin verildiyse (ya da kullanıcı daha önce konumunu paylaştıysa) konumu kendiliğinden bul ve oraya git.
    locationPermission().then((state) => {
      if (!shouldAutoLocate(state, !!last)) return;
      getCurrentPosition()
        .then((p) => {
          if (mapRef.current !== map) return;
          setMe(p);
          if (!movedRef.current && !focusRef.current && inIstanbul(p)) {
            map.setView([p.lat, p.lng], 17);
            followRef.current = true;
          }
        })
        .catch(() => {});
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Yer adları seçili dilde; dil değişince yeniden basılır.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    baseRef.current?.setLang(lang);
    const labels = addPlaceLabels(map, lang);
    return () => {
      labels.remove();
    };
  }, [lang]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !me) return;
    if (!youRef.current) youRef.current = L.marker([me.lat, me.lng], { icon: youIcon, interactive: false, title: t('map.you') }).addTo(map);
    else youRef.current.setLatLng([me.lat, me.lng]);
  }, [me, t]);

  // Canlı konum: yürürken nokta hareket eder. Yalnızca harita açıkken, uygulama öndeyken ve konum
  // izni zaten verilmişken (ilk konum alınmışsa) çalışır; izin burada istenmez. Pil için arka planda durur.
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const hasFix = !!me;
  useEffect(() => {
    if (!hasFix || !visible) return;
    return watchLivePosition((p) => {
      setMe({ lat: p.lat, lng: p.lng });
      const map = mapRef.current;
      // Nokta ekranın kenarına yaklaşınca harita yumuşakça kayar (her adımda değil, titremesin).
      if (map && followRef.current && inIstanbul(p) && !map.getBounds().pad(-0.3).contains([p.lat, p.lng])) {
        map.panTo([p.lat, p.lng], { animate: true, duration: 0.6 });
      }
    });
  }, [hasFix, visible]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    cats.forEach((c, i) => {
      const isSel = selected?.id === c.id;
      if (isSel) L.circle([c.lat, c.lng], { radius: 120, color: '#FF8B6E', weight: 2, opacity: 0.6, fillColor: '#FFC44D', fillOpacity: 0.12, dashArray: '2 8' }).addTo(layer);
      const now = nowOnly ? (around.has(c.id) ? 'around' : 'dim') : null;
      L.marker([c.lat, c.lng], { icon: catIcon(mine.has(c.id), isSel, now, photos[c.id] ?? '', (i % 5) * 180), title: c.name, keyboard: true, zIndexOffset: isSel ? 1000 : now === 'around' ? 500 : 0 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected(c);
        })
        .addTo(layer);
    });
  }, [cats, mine, selected, nowOnly, around, photos]);

  // Takip listesinden gelince (#/map/cat-<kimlik>) o kediyi seç ve ona uç.
  const focusCat = focus?.startsWith('cat-') ? cats.find((c) => c.id === focus.slice(4)) : undefined;
  useEffect(() => {
    if (!focusCat || !mapRef.current) return;
    setSelected(focusCat);
    mapRef.current.setView([focusCat.lat, focusCat.lng], 17);
  }, [focusCat]);

  // Seçilen kedi takip ediliyorsa haberi okunmuş sayılır.
  useEffect(() => {
    if (selected) ackFollow(selected.id);
  }, [selected, ackFollow]);

  // Pasaporttan gelince (#/map/<durak>) o semte uç.
  useEffect(() => {
    const stop = focus ? stopById(focus) : undefined;
    if (!stop || !mapRef.current) return;
    setActiveArea(stop.name);
    setSelected(null);
    mapRef.current.setView([stop.lat, stop.lng], 16);
  }, [focus]);

  const nearby = useMemo(() => {
    const list = (nowOnly ? cats.filter((c) => around.has(c.id)) : cats).map((cat) => ({ cat, m: me ? distanceMeters(me, cat) : null }));
    return me ? list.sort((a, b) => (a.m ?? 0) - (b.m ?? 0)) : list.sort((a, b) => b.cat.createdAt.localeCompare(a.cat.createdAt));
  }, [cats, me, nowOnly, around]);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState<LocationErrorKind | 'outside' | null>(null);
  useEffect(() => {
    if (!locErr) return;
    const id = setTimeout(() => setLocErr(null), 15000);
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
        else {
          mapRef.current?.flyTo([p.lat, p.lng], 17);
          followRef.current = true;
        }
      })
      .catch((e) => setLocErr(locationErrorKind(e)))
      .finally(() => setLocating(false));
  };

  const tileNames = useCallback(() => baseRef.current?.names() ?? [], []);
  const pickResult = (r: SearchResult) => {
    const map = mapRef.current;
    if (!map) return;
    movedRef.current = true;
    searchPinRef.current?.remove();
    searchPinRef.current = null;
    if (r.kind === 'cat') {
      const cat = cats.find((c) => c.id === r.catId);
      if (cat) setSelected(cat);
    } else {
      setSelected(null);
      searchPinRef.current = L.marker([r.lat, r.lng], { icon: searchIcon(r.label), interactive: false, keyboard: false, zIndexOffset: 800 }).addTo(map);
    }
    map.flyTo([r.lat, r.lng], r.zoom, { duration: 0.9 });
  };

  return (
    <div className={`map-screen${searching ? ' is-searching' : ''}`}>
      <div ref={mapEl} className="map" role="application" aria-label={t('nav.map')} />
      <div className="map-vignette" aria-hidden="true" />
      <div className="map-ground" aria-hidden="true" />
      <div className="map-overlay-top">
        <div className="hud">
          <a className="hud-player" href="#/levels" aria-label={t('levels.title')}>
            <span className={`hud-ring ${frame ? `pf-${frame}` : ''}`} style={{ ['--p' as string]: `${Math.round(lvlFrac * 100)}%` }}>
              <span>{lvl}</span>
            </span>
            <span className="hud-name">
              <strong>{session.username ? `@${session.username}` : t('level.short', { n: lvl })}</strong>
              <span className="hud-xp"><span style={{ width: `${Math.max(6, lvlFrac * 100)}%` }} /></span>
            </span>
          </a>
          <div className="hud-end">
            <button className="hud-btn hud-lang" onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')} aria-label={t('lang.switch')}>
              {lang === 'tr' ? 'TR' : 'EN'}
            </button>
            <a className="hud-btn" href="#/help" aria-label={t('help.short')}><HeartPlusIcon size={20} /></a>
            <a className="hud-btn hud-tasks" href="#/tasks" aria-label={t('nav.tasks')}>
              <PawIcon size={20} />
              <span className="hud-badge">{tasks.filter((x) => x.done).length}/{tasks.length}</span>
            </a>
          </div>
        </div>
        <MapSearch lang={lang} cats={cats} tileNames={tileNames} onPick={pickResult} onOpenChange={setSearching} />
        <div className="chips">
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
                movedRef.current = true;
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
          <span>{t(locationMessageKey(locErr))}{locErr !== 'outside' && !me ? ` ${t('loc.fallback')}` : ''}</span>
          <button className="iconbtn iconbtn-sm" onClick={() => setLocErr(null)} aria-label={t('loc.cancel')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      )}
      <div className="map-zoom" role="group">
        <button onClick={() => mapRef.current?.zoomIn()} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button onClick={() => mapRef.current?.zoomOut()} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
      </div>
      <button className={`fab-locate${locating ? ' busy' : ''}${me ? ' has-fix' : ''}`} onClick={locate} aria-label={t('map.locateMe')} title={t('map.locateMe')} aria-busy={locating}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
      </button>
      {selected ? (
        <section className="sheet sheet-scroll" aria-live="polite">
          <div className="sheet-handle" />
          <SelectedCat key={selected.id} cat={selected} known={mine.has(selected.id)} me={me} clock={clockOf(selected.id)} hour={hour} />
          <div className="sheet-actions">
            <button className="btn btn-primary" onClick={() => navigate('/catch')}>
              <CameraIcon /> {t('map.catch')}
            </button>
            <DirectionsButton to={selected} />
          </div>
          <FollowButton catId={selected.id} name={selected.name} />
          <Comments key={selected.id} catId={selected.id} hasSeen={mine.has(selected.id)} compact />
        </section>
      ) : cats.length === 0 ? (
        <section className="sheet" aria-live="polite">
          <div className="sheet-empty">
            <div className="sheet-empty-art">
              <CatSilhouette size={56} />
            </div>
            <div>
              <div className="sheet-empty-title">{t('map.emptyTitle')}</div>
              <p className="muted small">{t('map.emptyBody')}</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="nearby-tray" aria-label={t('home.nearCats')}>
          <div className="nearby-title">
            {nowOnly && around.size === 0 ? t('clock.mapNone') : t('home.nearCats')}
          </div>
          <div className="nearby-list">
            {nearby.slice(0, 6).map(({ cat, m }) => (
              <button
                key={cat.id}
                className={`nearby-cat ${mine.has(cat.id) ? '' : 'mystery'}`}
                onClick={() => {
                  setSelected(cat);
                  mapRef.current?.flyTo([cat.lat, cat.lng], 17);
                }}
              >
                <span className="nearby-photo" style={photos[cat.id] ? { backgroundImage: `url(${photos[cat.id]})` } : undefined} />
                <span className="nearby-name">{mine.has(cat.id) ? cat.name : '?'}</span>
                {m !== null && <span className="nearby-dist">{formatDistance(m)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
