import L from 'leaflet';
import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { knownPhoto, photoUrl, useApp, usePhoto } from '../AppContext';
import { Comments } from '../components/Comments';
import { DirectionsButton, SheetPhoto } from '../components/CatSheet';
import { GalleryLightbox, GalleryStrip, useGallery } from '../components/CatGallery';
import { FollowButton, FollowNews } from '../components/Follow';
import { warmEbru } from '../components/CatCard';
import { cardRarity, hoodsSeen } from '../lib/cardRarity';
import { normalizeArea } from '../lib/tasks';
import { useCatClocks, useClockSummary } from '../components/CatClock';
import { useXp } from '../components/Header';
import { levelProgress, profileFrame } from '../lib/levels';
import { LangMenu } from '../components/LangMenu';
import { CameraIcon, CardsIcon, PawIcon } from '../components/Icons';
import { CatSilhouette } from '../components/Art';
import { CAT_VIEWBOX, catShape } from '../lib/logo';
import type { Cat } from '../data/types';
import { useDailyTasks } from '../hooks';
import { LangContext, useT } from '../i18n';
import { PASSPORT_STOPS, stopById } from '../lib/passport';
import { type CatClock, likelyAround } from '../lib/catClock';
import { addBaseLayer, closeMap, addPlaceLabels, type BaseLayer, keepCityZoom, PAN_BOUNDS, PINCH_OPTIONS, type WonSeal, zoomButtons } from '../lib/baseMap';
import { MapSearch } from '../components/MapSearch';
import { addFerries } from '../lib/ferry';
import type { SearchResult } from '../lib/placeSearch';
import { allPostcards } from '../lib/postcards';
import { nearbyPlace } from '../lib/directions';
import { districtFor } from '../data/istanbulDistricts';
import { startView, usableView } from '../lib/mapStart';
import { onMapHome, VIEW_KEY } from '../lib/mapHome';
import './map.css';
import { approxDistance, distanceMeters, getCurrentPosition, inIstanbul, lastKnownPosition, type LatLng, type LocationErrorKind, locationErrorKind, locationMessageKey, locationPermission, shouldAutoLocate, watchLivePosition } from '../lib/geo';

// Başlangıç semtleri: pasaport durakları (haritada gezinmek için; kedi sayıları gerçek veriden gelir).
const NEIGHBORHOODS: { name: string; lat: number; lng: number }[] = PASSPORT_STOPS.map(({ name, lat, lng }) => ({ name, lat, lng }));

// Haritadaki kedi işaretleri: kedinin gerçek fotoğrafı yuvarlak bir rozette. Sivri uç yok: rozet bir noktayı
// değil, ~150 m'lik alanın ortasını gösterir.
// Henüz görmediğin kediler fotoğrafsız, net bir kedi silüeti ve "?" ile görünür (bulanık fotoğraf yok).
// Seçilen kedi büyür ve etrafında halka döner.
const esc = (u: string) => u.replace(/"/g, '');
const MYSTERY_ART = `<svg viewBox="${CAT_VIEWBOX}" width="62%" height="62%">${catShape('#FFFFFF', '#35261F')}</svg>`;
/** Seçilen kedinin çevresinde gösterilen yaklaşık alan (hücre köşegeninin yarısından geniş). */
const AREA_RADIUS_M = 130;
/** Üst şeridin (oyuncu + arama + çipler) alt kenarı. */
const HUD_BOTTOM_PX = 112;
function catIcon(known: boolean, selected: boolean, now: 'around' | 'dim' | null = null, photo = '', delay = 0) {
  const size = selected ? 58 : 44;
  const img = known
    ? photo
      ? `<img src="${esc(photo)}" alt="" />`
      : `<svg viewBox="${CAT_VIEWBOX}" width="60%" height="60%">${catShape('#66544A', '#FFFFFF')}</svg>`
    : MYSTERY_ART;
  return L.divIcon({
    className: `cat-pin${known ? ' known' : ' mystery'}${selected ? ' selected' : ''}${now ? ` ${now}` : ''}`,
    html: `<div class="cp-body" style="animation-delay:${delay}ms"><span class="cp-photo">${img}</span>${known ? '' : '<span class="cp-q">?</span>'}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}
const searchIcon = (label: string) =>
  L.divIcon({
    className: 'search-pin',
    html: `<span class="sp-dot"></span><span class="sp-label">${label.replace(/[<>&"]/g, '')}</span>`,
    iconSize: [0, 0],
  });
const youIcon = L.divIcon({ className: 'you-marker', html: '<span class="radar"></span><span class="radar r2"></span><span class="you-dot"></span>', iconSize: [24, 24], iconAnchor: [12, 12] });

/** Kedinin en sık görüldüğü saatler: tek satır. */
function SheetClock({ clock, hour }: { clock: CatClock; hour: number }) {
  const t = useT();
  const s = useClockSummary()(clock);
  const now = likelyAround(clock.hist, hour);
  const text = now ? t('clock.aroundNow') : s.usually || s.peak;
  if (!text) return null;
  return (
    <span className={`sheet-pill${now ? ' now' : ''}`} title={s.peak || undefined}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {text}
    </span>
  );
}

function SelectedCat({ cat, known, me, clock, hour, hoods, onClose }: { cat: Cat; known: boolean; me: LatLng | null; clock: CatClock | null; hour: number; hoods: () => (LatLng & { name: string })[]; onClose: () => void }) {
  const t = useT();
  const photo = usePhoto(cat.photoPath, true);
  const verified = cat.sighterCount >= 2;
  const gallery = useGallery(cat);
  const [galleryAt, setGalleryAt] = useState<number | null>(null);
  // Mahalle adları harita karolarıyla gelir: kart açılınca ve karolar yüklendikten sonra bakılır.
  const [place, setPlace] = useState(() => nearbyPlace(cat, hoods()));
  useEffect(() => {
    const id = window.setTimeout(() => setPlace(nearbyPlace(cat, hoods())), 1800);
    return () => window.clearTimeout(id);
  }, [cat, hoods]);
  // "Kartı aç"a basmadan önce kartın ebru kenarı hazır olsun.
  const { cats, sightings } = useApp();
  useEffect(() => {
    if (!known) return;
    const rarity = cardRarity(hoodsSeen(cats, sightings).get(normalizeArea(cat.area ?? '')), sightings.filter((s) => s.catId === cat.id));
    let cancel = () => {};
    const id = window.setTimeout(() => (cancel = warmEbru(cat.id, rarity, cat.coat ?? undefined)), 1000); // kart ve harita yerine otursun
    return () => {
      window.clearTimeout(id);
      cancel();
    };
  }, [known, cat, cats, sightings]);
  const far = me ? approxDistance(distanceMeters(me, cat)) ?? t('map.near') : '';
  return (
    <div className="sheet-cat">
      <button type="button" className="sheet-close" onClick={onClose} aria-label={t('common.close')}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <div className="sheet-cat-row">
        <SheetPhoto name={cat.name} photo={photo} pending={!photo && !!cat.photoPath} onOpen={gallery.items.length ? () => setGalleryAt(0) : undefined} />
        <div className="grow">
          <div className="cat-title">{cat.name}</div>
          <div className="sheet-sub">{[t('sheet.around', { area: cat.area || districtFor(cat).name }), far].filter(Boolean).join(' · ')}</div>
          <div className="sheet-pills">
            {/* Sade kalsın: tek bilgi; ayrıntılar kedinin kartında. */}
            {clock ? <SheetClock clock={clock} hour={hour} /> : <span className="sheet-pill">{verified ? t('map.seenBy', { n: cat.sighterCount }) : t('map.unverified')}</span>}
          </div>
        </div>
      </div>
      <FollowNews catId={cat.id} />
      {gallery.items.length > 1 && <GalleryStrip g={gallery} name={cat.name} onOpen={setGalleryAt} compact />}
      {galleryAt !== null && <GalleryLightbox g={gallery} name={cat.name} start={galleryAt} onClose={() => setGalleryAt(null)} />}
      <div className="sheet-actions">
        <div className="sheet-tiles">
          <DirectionsButton to={place} />
          <FollowButton catId={cat.id} name={cat.name} />
          {known && (
            <a className="btn btn-ghost" href={`#/cat/${cat.id}`}>
              <CardsIcon size={18} />
              <span>{t('map.open')}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function savedView() {
  try {
    return usableView(JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

const TIP_KEY = 'keddy.mapTipClosed';
/** Haritada en fazla bu kadar semt kısayolu durur; gerisi arama kutusunda. */
const MAX_AREAS = 6;

/**
 * `active`: harita ekranda mı? Başka sekmeye geçince harita kapatılmaz, yalnızca gizlenir (App.tsx): dönünce
 * karolar, yer adları ve kediler yeniden yüklenmeden hazırdır. Gizliyken konum ve vapurlar durur.
 */
export const MapScreen = memo(function MapScreen({ focus, active = true }: { focus?: string; active?: boolean }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings, ackFollow, loaded } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.Marker | null>(null);
  const baseRef = useRef<BaseLayer | null>(null);
  const searchPinRef = useRef<L.Marker | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Cat | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [activeArea, setActiveArea] = useState<string | null>(null);
  const { tasks } = useDailyTasks();
  const [tipOpen, setTipOpen] = useState(() => localStorage.getItem(TIP_KEY) !== '1');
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
  const [photos, setPhotos] = useState<Record<string, string>>(() => Object.fromEntries(cats.map((c) => [c.id, knownPhoto(c.photoPath, true)]).filter(([, u]) => u)));
  useEffect(() => {
    let alive = true;
    Promise.all(cats.filter((c) => c.photoPath).map(async (c) => [c.id, await photoUrl(c.photoPath!, true)] as const)).then(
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
    // Önce kedisi olan semtler (çoktan aza); hiç kedi yoksa bilinen birkaç semt.
    const all = [...known, ...extra];
    const withCats = all.filter((a) => a.total > 0).sort((a, b) => b.total - a.total);
    return (withCats.length ? withCats : all).slice(0, MAX_AREAS);
  }, [cats, mine]);

  const movedRef = useRef(false);
  const zoomRef = useRef<(dir: 1 | -1) => void>(() => {});
  // Nokta ekrandan çıkmak üzereyken harita yürüyen kullanıcıyı izlesin mi? Kendisi kaydırınca bırakır.
  const followRef = useRef(false);
  // Açılış yeri konumdan ya da kedilerden belli oldu mu? (Kediler haritadan sonra yüklenebilir.)
  const fixedStartRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    // Son bilinen konum İstanbul içindeyse harita oradan, değilse kedilerin en sık olduğu semtten açılır.
    const last = lastKnownPosition();
    const startAt = last && inIstanbul(last) ? { ...last, z: 16 } : startView(cats);
    fixedStartRef.current = (!!last && inIstanbul(last)) || cats.length > 0;
    const map = L.map(mapEl.current, {
      zoomControl: false,
      attributionControl: true,
      maxBounds: PAN_BOUNDS,
      maxBoundsViscosity: 0.9,
      maxZoom: 19,
      ...PINCH_OPTIONS,
    });
    keepCityZoom(map);
    // Aynı oturumda haritaya dönünce son bakılan yer ve zum korunur.
    const saved = savedView();
    if (saved && !focusRef.current) {
      map.setView([saved.lat, saved.lng], saved.z);
      movedRef.current = true;
    } else map.setView([startAt.lat, startAt.lng], startAt.z);
    map.on('moveend', () => {
      const c = map.getCenter();
      try {
        sessionStorage.setItem(VIEW_KEY, JSON.stringify({ lat: c.lat, lng: c.lng, z: map.getZoom() }));
      } catch {
        /* gizli mod */
      }
    });
    baseRef.current = addBaseLayer(map, () => mapRef.current === map, lang);
    const removeFerries = addFerries(map, () => activeRef.current);
    const lightTimer = window.setInterval(() => baseRef.current?.refreshLight(), 5 * 60_000);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', () => setSelected(null));
    mapRef.current = map;
    // Kullanıcı haritayı kendisi kaydırdıysa konum gelince haritayı oradan koparmayız.
    map.on('dragstart', () => {
      movedRef.current = true;
      followRef.current = false;
    });
    // İki parmak ya da tekerlek de haritayı kullanmaktır: yoksa sonradan gelen konum, küçültülen haritayı
    // yeniden 17. zuma çekiyordu.
    const el = map.getContainer();
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length < 2) return;
      movedRef.current = true;
      followRef.current = false;
    }, { passive: true });
    el.addEventListener('wheel', () => (movedRef.current = true), { passive: true });
    map.on('dblclick', () => (movedRef.current = true));
    const step = zoomButtons(map);
    zoomRef.current = (dir) => {
      movedRef.current = true;
      step(dir);
    };
    // İzin verildiyse (ya da kullanıcı daha önce konumunu paylaştıysa) konumu kendiliğinden bul ve oraya git.
    locationPermission().then((state) => {
      if (!shouldAutoLocate(state, !!last)) return;
      getCurrentPosition()
        .then((p) => {
          if (mapRef.current !== map) return;
          setMe(p);
          if (inIstanbul(p)) fixedStartRef.current = true;
          if (!movedRef.current && !focusRef.current && inIstanbul(p)) {
            map.setView([p.lat, p.lng], 17);
            followRef.current = true;
          }
        })
        .catch(() => {});
    });
    return () => {
      removeFerries();
      window.clearInterval(lightTimer);
      closeMap(map);
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!loaded || fixedStartRef.current) return;
    fixedStartRef.current = true;
    if (movedRef.current || focusRef.current || !cats.length) return;
    const v = startView(cats);
    mapRef.current?.setView([v.lat, v.lng], v.z);
  }, [loaded, cats]);

  // Kartpostalı kazanılan ilçeler (yalnızca kendi görmelerimden): haritada altın pul.
  const won = useMemo(
    () =>
      new Map<string, WonSeal>(
        allPostcards(sightings)
          .filter((p) => p.unlocked)
          .map((p) => [
            p.district.name,
            {
              gold: p.gold,
              label: t('map.won', { district: p.district.name }),
              onClick: () => {
                window.location.hash = `#/collection/postcards/${p.district.id}`;
              },
            },
          ]),
      ),
    [sightings, t],
  );
  // Yer adları seçili dilde; dil değişince yeniden basılır.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    baseRef.current?.setLang(lang);
    const labels = addPlaceLabels(map, lang, won);
    return () => {
      labels.remove();
    };
  }, [lang, won]);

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
    if (!hasFix || !visible || !active) return;
    return watchLivePosition((p) => {
      setMe({ lat: p.lat, lng: p.lng });
      const map = mapRef.current;
      // Nokta ekranın kenarına yaklaşınca harita yumuşakça kayar (her adımda değil, titremesin).
      if (map && followRef.current && inIstanbul(p) && !map.getBounds().pad(-0.3).contains([p.lat, p.lng])) {
        map.panTo([p.lat, p.lng], { animate: true, duration: 0.6 });
      }
    });
  }, [hasFix, visible, active]);

  // Haritaya dönünce: ekran bu arada boyut değiştirdiyse uy, konum hâlâ bilinmiyorsa (izin sonradan verilmiş olabilir) sor.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active === wasActive.current) return;
    wasActive.current = active;
    if (!active) return;
    mapRef.current?.invalidateSize({ animate: false });
    if (hasFix) return;
    let alive = true;
    locationPermission().then((state) => {
      if (alive && shouldAutoLocate(state, !!lastKnownPosition())) getCurrentPosition().then((p) => alive && setMe(p), () => {});
    });
    return () => {
      alive = false;
    };
  }, [active, hasFix]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    cats.forEach((c, i) => {
      const isSel = selected?.id === c.id;
      if (isSel) L.circle([c.lat, c.lng], { radius: AREA_RADIUS_M, color: '#98402B', weight: 1.5, opacity: 0.55, fillColor: '#98402B', fillOpacity: 0.16, interactive: false }).addTo(layer);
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
    mapRef.current.setView([focusCat.lat, focusCat.lng], 16);
  }, [focusCat]);

  // Seçilen kedinin alanı, kartın üstünde kalan harita şeridinin ortasına gelsin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const id = requestAnimationFrame(() => {
      const top = map.getContainer().parentElement?.querySelector<HTMLElement>('.sheet')?.offsetTop ?? map.getSize().y;
      const zoom = Math.min(Math.max(map.getZoom(), 15), 16);
      const y = (HUD_BOTTOM_PX + top) / 2;
      const center = map.project([selected.lat, selected.lng], zoom).add([0, map.getSize().y / 2 - y]);
      movedRef.current = true;
      followRef.current = false;
      map.flyTo(map.unproject(center, zoom), zoom, { duration: 0.6 });
    });
    return () => cancelAnimationFrame(id);
  }, [selected]);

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

  // Alt menüde yeniden "Harita"ya dokunuldu: açık kart, arama ve filtre kapanır, harita açılıştaki yerine döner.
  const [homeCount, setHomeCount] = useState(0);
  const goHome = useRef(() => {});
  goHome.current = () => {
    setSelected(null);
    setNowOnly(false);
    setActiveArea(null);
    setSearching(false);
    setLocErr(null);
    setHomeCount((n) => n + 1);
    searchPinRef.current?.remove();
    searchPinRef.current = null;
    const last = me ?? lastKnownPosition();
    const here = !!last && inIstanbul(last);
    const v = here ? { ...last, z: me ? 17 : 16 } : startView(cats);
    movedRef.current = false;
    followRef.current = here && !!me;
    // Başka sekmeden geliniyorsa harita gizlidir: kaydırma izletilmez, yerinde açılır.
    if (activeRef.current) mapRef.current?.flyTo([v.lat, v.lng], v.z, { duration: 0.6 });
    else mapRef.current?.setView([v.lat, v.lng], v.z, { animate: false });
  };
  useEffect(() => onMapHome(() => goHome.current()), []);

  const tileNames = useCallback(() => baseRef.current?.names() ?? [], []);
  const hoodNames = useCallback(() => tileNames().filter((n) => n.kind === 'place'), [tileNames]);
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
    <div className={`map-screen${searching ? ' is-searching' : ''}${cats.length ? '' : ' no-cats'}`}>
      <div ref={mapEl} className="map" role="application" aria-label={t('nav.map')} />
      <div className="map-vignette" aria-hidden="true" />
      <div className="map-ground" aria-hidden="true" />
      <div className="map-overlay-top">
        <div className="hud">
          <a className="hud-level" href="#/levels" aria-label={`${t('levels.title')}: ${t('level.short', { n: lvl })}`}>
            <span className={`hud-ring ${frame ? `pf-${frame}` : ''}`} style={{ ['--p' as string]: `${Math.round(lvlFrac * 100)}%` }}>
              <span>{lvl}</span>
            </span>
          </a>
          <MapSearch key={homeCount} lang={lang} cats={cats} tileNames={tileNames} onPick={pickResult} onOpenChange={setSearching} />
          <LangMenu />
          <a className="hud-btn hud-tasks" href="#/tasks" aria-label={`${t('nav.tasks')} ${tasks.filter((x) => x.done).length}/${tasks.length}`}>
            <PawIcon size={20} />
            <span className="hud-badge">{tasks.filter((x) => x.done).length}/{tasks.length}</span>
          </a>
        </div>
        <div className="chips">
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
        <button onClick={() => zoomRef.current(1)} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button onClick={() => zoomRef.current(-1)} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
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
        // Anahtarlar kardeşler arasında benzersiz olmalı: ikisi de yalnız kedi kimliği olunca React kapanan kartı sayfada bırakıyordu.
        <section key="sheet" className="sheet sheet-scroll" aria-live="polite">
          <div className="sheet-handle" />
          <SelectedCat key={`kart-${selected.id}`} cat={selected} known={mine.has(selected.id)} me={me} clock={clockOf(selected.id)} hour={hour} hoods={hoodNames} onClose={() => setSelected(null)} />
          <Comments key={`yorum-${selected.id}`} catId={selected.id} hasSeen={mine.has(selected.id)} compact />
        </section>
      ) : cats.length === 0 ? (
        loaded && tipOpen && (
          <section className="map-tip" aria-live="polite">
            <a href="#/catch">
              <CameraIcon size={20} />
              <span><strong>{t('map.emptyTitle')}</strong> {t('map.emptyTip')}</span>
            </a>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem(TIP_KEY, '1');
                setTipOpen(false);
              }}
              aria-label={t('common.close')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </section>
        )
      ) : (
        <section key="nearby" className="nearby-tray" aria-label={t('home.nearCats')}>
          <div className="nearby-title">
            {nowOnly && around.size === 0 ? t('clock.mapNone') : t('home.nearCats')}
          </div>
          <div className="nearby-list">
            {nearby.slice(0, 6).map(({ cat, m }) => (
              <button
                key={cat.id}
                className={`nearby-cat ${mine.has(cat.id) ? '' : 'mystery'}`}
                onClick={() => setSelected(cat)}
              >
                {/* Haritadaki işaret gibi: henüz görülmemiş kedinin fotoğrafı değil, silüeti görünür. */}
                <span className="nearby-photo" style={mine.has(cat.id) && photos[cat.id] ? { backgroundImage: `url(${photos[cat.id]})` } : undefined}>
                  {!mine.has(cat.id) && <CatSilhouette size={30} body="#FFFFFF" bg="#35261F" />}
                </span>
                <span className="nearby-name">{mine.has(cat.id) ? cat.name : '?'}</span>
                {m !== null && <span className="nearby-dist">{approxDistance(m) ?? t('map.near')}</span>}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
});
