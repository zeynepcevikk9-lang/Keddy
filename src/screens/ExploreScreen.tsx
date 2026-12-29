import { LiveLine } from '../components/LiveLine';
import { PhotoStack } from '../components/PhotoStack';
import { HOME_PHOTOS } from '../data/homePhotos';
import { WeekCard } from '../components/WeekCard';
import { CatStar } from '../components/CatStar';
import './home.css';
import L from 'leaflet';
import { Segmented, SegmentedButton } from 'konsta/react';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { EmptyState, ListEnd, PawTrail, StreakPaw } from '../components/CatDetails';
import { greetingKey } from '../lib/greetings';
import type { Cat } from '../data/types';
import { useDailyTasks, useToday } from '../hooks';
import { yon, yonHome } from '../components/Yon';
import { Header } from '../components/Header';
import { LangMenu } from '../components/LangMenu';
import { BackIcon, BulbIcon, ChevronIcon, ClockIcon, FerryIcon, PinIcon, RouteIcon } from '../components/Icons';
import { PlaceImage } from '../components/PlaceImage';
import { hoodPhoto, type PlacePhoto, routePhoto, spotPhoto } from '../data/placePhotos';
import { Bosphorus } from '../components/Bosphorus';
import { HOODS, type Hood, hoodById, routeArea, routeById, routeHue, routeMeters, routeMinutes, ROUTE_THEMES, ROUTES, routesNear, routesWithTheme, type RouteTheme, type WalkRoute } from '../data/guide';
import { LangContext, useT } from '../i18n';
import { addBaseLayer, closeMap, PINCH_OPTIONS } from '../lib/baseMap';
import { distanceMeters, getCurrentPosition, inIstanbul, lastKnownPosition, type LatLng, locationErrorKind, type LocationErrorKind, locationMessageKey, locationPermission } from '../lib/geo';
import { PASSPORT_STOPS, STOP_RADIUS_M, stopById } from '../lib/passport';
import { normalizeArea } from '../lib/tasks';
import { PHOTO_SPOTS, type PhotoSpot } from '../data/photoSpots';
import { dayPart, routePicks } from '../lib/dayPart';
import { STORY, STORY_LEAD, STORY_SOURCES, STORY_TITLE } from '../data/story';

function useLangKey() {
  return useContext(LangContext).lang;
}

function fmtKm(m: number) {
  return (m / 1000).toFixed(1).replace('.', ',');
}
function fmtAway(m: number, lang: string) {
  if (m < 1000) return `${Math.round(m / 50) * 50} m`;
  const km = m / 1000;
  const s = km < 10 ? km.toFixed(1) : Math.round(km).toString();
  return `${lang === 'tr' ? s.replace('.', ',') : s} km`;
}

function useDuration() {
  const t = useT();
  return (min: number) => (min < 60 ? t('explore.minutes', { n: min }) : t('explore.hours', { h: Math.floor(min / 60), m: min % 60 }));
}

/** Bir semtte kayıtlı kedi sayısı (semt adı ya da yaklaşık konum). */
function useCatsInHood() {
  const { cats } = useApp();
  return useMemo(() => {
    const counts = new Map<string, number>();
    const photos = new Map<string, string>();
    for (const stop of PASSPORT_STOPS) {
      const names = new Set([stop.name, ...stop.aliases].map(normalizeArea));
      const here = cats.filter((c) => names.has(normalizeArea(c.area)) || distanceMeters(c, stop) <= STOP_RADIUS_M);
      counts.set(stop.id, here.length);
      const withPhoto = here.filter((c) => c.photoPath).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (withPhoto?.photoPath) photos.set(stop.id, withPhoto.photoPath);
    }
    const fn = (id: string) => counts.get(id) ?? 0;
    /** O semtte çekilmiş en yeni kedi fotoğrafının yolu */
    fn.photo = (id: string) => photos.get(id) ?? null;
    return fn;
  }, [cats]);
}

/** Son bilinen konum hemen kullanılır; izin verilmişse sessizce tazelenir. */
function useMyPosition() {
  const [me, setMe] = useState<LatLng | null>(() => {
    const p = lastKnownPosition();
    return p && inIstanbul(p) ? p : null;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<LocationErrorKind | 'outside' | null>(null);
  useEffect(() => {
    locationPermission().then((s) => {
      if (s === 'granted') getCurrentPosition().then((p) => inIstanbul(p) && setMe(p)).catch(() => {});
    });
  }, []);
  const ask = () => {
    setBusy(true);
    setErr(null);
    getCurrentPosition()
      .then((p) => (inIstanbul(p) ? setMe(p) : setErr('outside')))
      .catch((e) => setErr(locationErrorKind(e)))
      .finally(() => setBusy(false));
  };
  return { me, ask, busy, err };
}

function RouteCard({ route, meters }: { route: WalkRoute; meters?: number }) {
  const t = useT();
  const lang = useLangKey();
  const dur = useDuration();
  return (
    <a className="route-card" href={`#/explore/route/${route.id}`}>
      <div className="route-card-art">
        <PlaceImage photo={routePhoto(route)} tint={routeHue(route)} at={route.stops[0]} />
        <span className="route-card-hood">{routeArea(route)}</span>
        {meters !== undefined && <span className="route-card-away">{t('explore.away', { d: fmtAway(meters, lang) })}</span>}
      </div>
      <div className="route-card-body">
        <div className="route-card-title">{route.title[lang]}</div>
        <div className="meta-row">
          <span><ClockIcon size={15} /> {dur(routeMinutes(route))}</span>
          <span><RouteIcon size={15} /> {t('explore.km', { n: fmtKm(routeMeters(route)) })}</span>
          <span>{t('explore.stops', { n: route.stops.length })}</span>
        </div>
        <RouteTags route={route} />
      </div>
    </a>
  );
}

function RouteTags({ route }: { route: WalkRoute }) {
  const t = useT();
  return (
    <div className="route-tags">
      <span className={`route-level route-level-${route.level}`}>{t(`explore.level.${route.level}`)}</span>
      {route.themes.map((th) => <span key={th} className="route-theme">{t(`explore.theme.${th}`)}</span>)}
      {route.stops.some((s) => s.by === 'ferry') && <span className="route-theme"><FerryIcon size={13} /> {t('explore.byFerry')}</span>}
    </div>
  );
}

function HoodCard({ hood, cats, photoPath }: { hood: Hood; cats: number; photoPath?: string | null }) {
  const lang = useLangKey();
  const photo = usePhoto(photoPath, true);
  return (
    <a className="hood-card" href={`#/explore/hood/${hood.id}`}>
      <PlaceImage photo={hoodPhoto(hood.id)} tint={hood.hue} at={stopById(hood.id)} />
      <div className="hood-card-shade" />
      {photo && <img className="hood-card-cat" src={photo} alt="" loading="lazy" decoding="async" />}
      <div className="hood-card-text">
        <div className="hood-card-name">{hood.name}</div>
        <div className="hood-card-tag">{hood.tagline[lang]}</div>
      </div>
      {cats > 0 && (
        <span className="hood-card-cats" aria-label={`${cats}`}>
          <PinIcon size={12} /> {cats}
        </span>
      )}
    </a>
  );
}

export function ExploreScreen({ route }: { route: string[] }) {
  if (route[1] === 'hood') return <HoodPage id={route[2]} />;
  if (route[1] === 'route') return <RoutePage id={route[2]} />;
  if (route[1] === 'story') return <StoryPage />;
  if (route[1] === 'all') return <AllPage tab={route[2] === 'hoods' ? 'hoods' : 'routes'} />;
  return <ExploreHome />;
}

function useAgo() {
  const t = useT();
  return (iso: string) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (m < 2) return t('ago.now');
    if (m < 60) return t('ago.min', { n: m });
    if (m < 48 * 60) return t('ago.hour', { n: Math.round(m / 60) });
    return t('ago.day', { n: Math.round(m / 1440) });
  };
}

function CatThumb({ cat, when, sub, href }: { cat: Cat; when: string; sub?: string; href?: string }) {
  const photo = usePhoto(cat.photoPath, true);
  return (
    <a className="cat-thumb" href={href ?? `#/cat/${cat.id}`}>
      <div className={`cat-thumb-photo ${!photo && cat.photoPath ? 'skeleton' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
        {!photo && !cat.photoPath && <CatSilhouette size={40} />}
      </div>
      <div className="cat-thumb-text">
        <div className="cat-thumb-name">{cat.name}</div>
        <div className="cat-thumb-sub">{sub ?? cat.area} · {when}</div>
      </div>
    </a>
  );
}



/** Kapaklar için en yeni fotoğraflı kedinin fotoğrafı (yoksa null). */
function useHeroCatPhoto(skip = 0) {
  const { cats } = useApp();
  const withPhoto = useMemo(() => [...cats].filter((c) => c.photoPath).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [cats]);
  return usePhoto(withPhoto.length ? withPhoto[skip % withPhoto.length].photoPath : null);
}

const LIGHT_KEYS = { morning: 'spots.morning', afternoon: 'spots.afternoon', sunset: 'spots.sunset' } as const;

function SpotCard({ spot, meters }: { spot: PhotoSpot; meters?: number }) {
  const t = useT();
  const lang = useLangKey();
  const L2 = lang === 'tr' ? 'tr' : 'en';
  const hood = hoodById(spot.hood);
  const photo = spotPhoto(spot);
  return (
    <article className="spot-card" style={{ ['--hue' as string]: spot.hue }}>
      <div className="spot-photo has-photo">
        <PlaceImage photo={photo} at={spot} credit="on-photo" />
        <span className="spot-light">{t(LIGHT_KEYS[spot.light])}</span>
      </div>
      <div className="spot-body">
        <h3>{spot.name[L2]}</h3>
        <p className="spot-meta">
          {hood ? hood.name : ''}
          {meters !== undefined ? ` · ${fmtAway(meters, lang)}` : ''}
        </p>
        <p className="spot-frame">{spot.frame[L2]}</p>
        <a
          className="linkbtn"
          href={`https://www.openstreetmap.org/?mlat=${spot.lat}&mlon=${spot.lng}#map=18/${spot.lat}/${spot.lng}`}
          target="_blank"
          rel="noreferrer"
        >
          {t('spots.open')}
        </a>
      </div>
    </article>
  );
}

function StoryPage() {
  const t = useT();
  const photo = useHeroCatPhoto(1);
  const lang = useLangKey();
  const L2 = lang === 'tr' ? 'tr' : 'en';
  return (
    <div className="page page-story">
      <BackBar />
      <section className="story-hero">
        <Bosphorus label={t('home.coverLabel')} photo={photo} />
      </section>
      <article className="story">
        <span className="kicker">{t('story.kicker')}</span>
        <h1 className="display">{STORY_TITLE[L2]}</h1>
        <p className="story-lead">{STORY_LEAD[L2]}</p>
        {STORY.map((part) => (
          <section key={part.title.en}>
            <h2>{part.title[L2]}</h2>
            <p>{part.body[L2]}</p>
          </section>
        ))}
        <p className="tiny muted">{STORY_SOURCES[L2]}</p>
        <a className="btn primary block" href="#/catch">{t('story.cta')}</a>
      </article>
    </div>
  );
}

type Tab = 'cats' | 'routes' | 'hoods';

/** Etrafında şeridindeki fotoğraflı kart (rota ya da semt). */
function PlaceThumb({ href, photo, at, title, sub }: { href: string; photo: PlacePhoto | null; at?: LatLng; title: string; sub: string }) {
  return (
    <a className="cat-thumb place-thumb" href={href}>
      <PlaceImage photo={photo} at={at} />
      <div className="cat-thumb-text">
        <div className="cat-thumb-name">{title}</div>
        <div className="cat-thumb-sub">{sub}</div>
      </div>
    </a>
  );
}

/** Dakikada bir yenilenen saat: sahne ve selam gün içinde kendiliğinden değişir. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function ExploreHome() {
  const t = useT();
  const lang = useLangKey();
  const ago = useAgo();
  const dur = useDuration();
  const now = useNow();
  const today = useToday();
  const { cats, sightings } = useApp();
  const catsIn = useCatsInHood();
  const { tasks, streak } = useDailyTasks();
  const { me, ask, busy, err } = useMyPosition();
  const [tab, setTab] = useState<Tab>('cats');
  const part = dayPart(now);
  const routes = useMemo(() => (me ? routesNear(me).map((n) => n.route) : ROUTES), [me]);
  const hoods = useMemo(() => {
    const at = (h: Hood) => stopById(h.id);
    if (!me) return HOODS;
    return [...HOODS].sort((a, b) => distanceMeters(me, at(a) ?? me) - distanceMeters(me, at(b) ?? me));
  }, [me]);
  const picks = useMemo(() => routePicks(part, routes, Math.round(Date.parse(today) / 86400_000), !!me), [part, routes, today, me]);
  const [skip, setSkip] = useState(0);
  const pick = picks.length ? picks[skip % picks.length] : null;
  const mineIds = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);
  const nearCats = useMemo(() => {
    if (me) return cats.map((cat) => ({ cat, meters: Math.round(distanceMeters(me, cat)) })).sort((a, b) => a.meters - b.meters);
    return [...cats].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((cat) => ({ cat, meters: undefined as number | undefined }));
  }, [cats, me]);
  const done = tasks.filter((x) => x.done).length;

  return (
    <div className="page home">
      <PawTrail />
      <div className="home-top">
        <PhotoStack key={part} photos={yon ? yonHome() : HOME_PHOTOS[part]} />
        <Header />
        <h1>{t(greetingKey(now.getHours(), today))}</h1>
        <LiveLine />
      </div>

      <section className="home-pick">
        <a href={pick ? `#/explore/route/${pick.id}` : '#/explore/story'}>
          <span className="home-pick-img" key={pick?.id}>
            <PlaceImage photo={pick ? routePhoto(pick) : hoodPhoto('sultanahmet')} at={pick?.stops[0]} />
          </span>
          <span className="home-pick-text">
            <small>{t(`home.pick.${part}`)}</small>
            <strong>{pick ? pick.title[lang] : STORY_TITLE[lang]}</strong>
            <span className="muted">{pick ? `${dur(routeMinutes(pick))} · ${t('explore.stops', { n: pick.stops.length })}` : t('story.kicker')}</span>
          </span>
          <ChevronIcon size={20} />
        </a>
      </section>

      <div className="home-row">
        <a href="#/tasks">
          {t('home.quests')} <b>{done}/{tasks.length}</b>
          {streak > 0 && <span className="home-streak"><StreakPaw days={streak} size={16} />{t('home.streak', { n: streak })}</span>}
        </a>
        {picks.length > 1 && (
          <button type="button" className="linkbtn" onClick={() => setSkip((n) => n + 1)}>{t('home.pick.another')}</button>
        )}
      </div>

      <section className="section">
        <div className="section-head">
          <h2>{t('home.around')}</h2>
          <a className="linkbtn" href={tab === 'cats' ? '#/map' : `#/explore/all/${tab}`}>{t('home.all')}</a>
        </div>
        <div className="home-tabs" role="tablist">
          {(['cats', 'routes', 'hoods'] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{t(`home.tab.${id}`)}</button>
          ))}
          {!me && (
            <button type="button" className="linkbtn" onClick={ask} disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <PinIcon size={16} />} {t('home.useLocation')}
            </button>
          )}
        </div>
        {err && <p className="hint bad" role="alert">{t(locationMessageKey(err))} {t('loc.fallback')}</p>}
        {tab === 'cats' && nearCats.length === 0 ? (
          <a className="empty-cta" href="#/catch">
            <CatSilhouette size={54} />
            <span>{t('home.recentEmpty')}</span>
          </a>
        ) : (
          <div className="hscroll home-strip" key={tab}>
            {tab === 'cats' &&
              nearCats.slice(0, 10).map(({ cat, meters }) => (
                <CatThumb key={cat.id} cat={cat} when={meters !== undefined ? fmtAway(meters, lang) : ago(cat.createdAt)} href={mineIds.has(cat.id) ? undefined : `#/map/cat-${cat.id}`} />
              ))}
            {tab === 'routes' &&
              routes.slice(0, 8).map((r) => (
                <PlaceThumb key={r.id} href={`#/explore/route/${r.id}`} photo={routePhoto(r)} at={r.stops[0]} title={r.title[lang]} sub={`${dur(routeMinutes(r))} · ${t('explore.stops', { n: r.stops.length })}`} />
              ))}
            {tab === 'hoods' &&
              hoods.map((h) => (
                <PlaceThumb key={h.id} href={`#/explore/hood/${h.id}`} photo={hoodPhoto(h.id)} at={stopById(h.id)} title={h.name} sub={catsIn(h.id) > 0 ? t('home.hoodCats', { n: catsIn(h.id) }) : t('home.hoodFirst')} />
              ))}
          </div>
        )}
      </section>

      <CatStar />
      <WeekCard />
      <ListEnd />
    </div>
  );
}

/** "Tümü": bütün rotalar (tema süzgeciyle) ya da bütün semtler (yaka süzgeciyle). */
function AllPage({ tab }: { tab: 'routes' | 'hoods' }) {
  const t = useT();
  const { me } = useMyPosition();
  const catsIn = useCatsInHood();
  const [side, setSide] = useState<'all' | 'europe' | 'asia'>('all');
  const [theme, setTheme] = useState<RouteTheme | 'all'>('all');
  const routes = routesWithTheme(theme, me ? routesNear(me).map((n) => n.route) : ROUTES);
  return (
    <div className="page page-all">
      <div className="pagebar">
        <a className="iconbtn" href="#/explore" aria-label={t('explore.back')}><BackIcon /></a>
        <LangMenu />
      </div>
      <h1 className="display-sm">{t(`home.allTitle.${tab}`)}</h1>
      {tab === 'routes' ? (
        <>
          <div className="chips route-filter" role="group" aria-label={t('explore.routesTitle')}>
            {(['all', ...ROUTE_THEMES] as const).map((th) => (
              <button key={th} type="button" className={`chip ${theme === th ? 'on' : ''}`} aria-pressed={theme === th} onClick={() => setTheme(th)}>
                {t(`explore.theme.${th}`)} <span className="chip-count">{routesWithTheme(th).length}</span>
              </button>
            ))}
          </div>
          <div className="section">
            {routes.map((r) => <RouteCard key={r.id} route={r} meters={me ? Math.round(distanceMeters(me, r.stops[0])) : undefined} />)}
          </div>
        </>
      ) : (
        <>
          <Segmented strong rounded role="group">
            {(['all', 'europe', 'asia'] as const).map((sd) => (
              <SegmentedButton key={sd} active={side === sd} aria-pressed={side === sd} onClick={() => setSide(sd)}>
                {sd === 'all' ? t('explore.allHoods') : t(`explore.${sd}`)}
              </SegmentedButton>
            ))}
          </Segmented>
          <div className="hood-grid">
            {HOODS.filter((h) => side === 'all' || h.side === side).map((h) => (
              <HoodCard key={h.id} hood={h} cats={catsIn(h.id)} photoPath={catsIn.photo(h.id)} />
            ))}
          </div>
        </>
      )}
      <p className="tiny muted center">{t('home.guideNote')}</p>
      <ListEnd />
    </div>
  );
}

function BackBar({ href = '#/explore' }: { href?: string }) {
  const t = useT();
  return (
    <>
      <div className="floating-back">
        <a className="iconbtn iconbtn-glass" href={href} aria-label={t('explore.back')}>
          <BackIcon />
        </a>
      </div>
      <LangMenu className="floating-lang" />
    </>
  );
}

function NotFound() {
  const t = useT();
  return (
    <div className="page">
      <BackBar />
      <div style={{ marginTop: 60 }}>
        <EmptyState pose="peek" text={t('explore.notFound')} />
      </div>
    </div>
  );
}

function HoodPage({ id }: { id: string }) {
  const t = useT();
  const lang = useLangKey();
  const hood = hoodById(id);
  const catsIn = useCatsInHood();
  if (!hood) return <NotFound />;
  const stop = PASSPORT_STOPS.find((s) => s.id === hood.id);
  const routes = ROUTES.filter((r) => r.hood === hood.id);
  const spots = PHOTO_SPOTS.filter((s) => s.hood === hood.id);
  const n = catsIn(hood.id);
  return (
    <div className="page page-detail">
      <BackBar />
      <section className="detail-hero">
        <PlaceImage photo={hoodPhoto(hood.id)} tint={hood.hue} at={stopById(hood.id)} credit="at-top" eager />
        <div className="detail-hero-text">
          <span className="kicker kicker-light">{hood.side === 'asia' ? t('explore.asia') : t('explore.europe')}</span>
          <h1 className="display">{hood.name}</h1>
          <p>{hood.tagline[lang]}</p>
        </div>
      </section>
      <div className="detail-body">
        <p className="lead">{hood.story[lang]}</p>
        {stop && (
          <aside className="note-card">
            <span className="kicker">{t('explore.catNote')}</span>
            <p className="quote">“{stop.note[lang]}”</p>
          </aside>
        )}
        <section className="info-list">
          <div className="info-row">
            <span className="info-icon"><BulbIcon /></span>
            <div>
              <div className="info-title">{t('explore.tips')}</div>
              <ul>{hood.tips.map((tip, i) => <li key={i}>{tip[lang]}</li>)}</ul>
            </div>
          </div>
          <div className="info-row">
            <span className="info-icon"><FerryIcon /></span>
            <div>
              <div className="info-title">{t('explore.getThere')}</div>
              <p>{hood.transport[lang]}</p>
            </div>
          </div>
          <div className="info-row">
            <span className="info-icon"><PinIcon size={18} /></span>
            <div>
              <div className="info-title">{n > 0 ? t('explore.catsHere', { n }) : t('explore.noCatsHere')}</div>
              <a className="linkbtn" href={`#/map/${hood.id}`}>{t('explore.seeOnMap')}</a>
            </div>
          </div>
        </section>
        {spots.length > 0 && (
          <section className="section">
            <div className="section-head"><h2>{t('home.spotHere')}</h2></div>
            {spots.map((s) => <SpotCard key={s.id} spot={s} />)}
          </section>
        )}
        {routes.length > 0 && (
          <section className="section">
            <div className="section-head"><h2>{t('explore.routesHere')}</h2></div>
            {routes.map((r) => <RouteCard key={r.id} route={r} />)}
          </section>
        )}
      </div>
    </div>
  );
}

function stopIcon(n: number, first: boolean) {
  return L.divIcon({
    className: 'route-pin',
    html: `<span class="${first ? 'first' : ''}">${n}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function RouteMap({ route }: { route: WalkRoute }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, ...PINCH_OPTIONS });
    let alive = true;
    addBaseLayer(map, () => alive);
    const pts = route.stops.map((s) => L.latLng(s.lat, s.lng));
    for (let i = 1; i < pts.length; i++) {
      const leg = [pts[i - 1], pts[i]];
      const ferry = route.stops[i].by === 'ferry';
      L.polyline(leg, { color: '#FFFFFF', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(map);
      L.polyline(leg, ferry ? { color: '#64727A', weight: 3, opacity: 0.9, dashArray: '8 8' } : { color: '#35261F', weight: 4, opacity: 0.95, dashArray: '1 8', lineCap: 'round' }).addTo(map);
    }
    route.stops.forEach((s, i) => L.marker([s.lat, s.lng], { icon: stopIcon(i + 1, i === 0), title: s.name }).addTo(map));
    map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 17 });
    return () => {
      alive = false;
      closeMap(map);
    };
  }, [route]);
  return <div ref={el} className="route-map" role="img" aria-label={route.stops.map((s) => s.name).join(' → ')} />;
}

function RoutePage({ id }: { id: string }) {
  const t = useT();
  const lang = useLangKey();
  const dur = useDuration();
  const route = routeById(id);
  if (!route) return <NotFound />;
  const hood = route.hood ? hoodById(route.hood) : undefined;
  const photo = routePhoto(route);
  const ferryAt = route.stops.findIndex((s) => s.by === 'ferry');
  const a = route.stops[0];
  // Vapurlu rotada yürüyüş tarifi iskeleye kadar verilir.
  const b = route.stops[ferryAt > 0 ? ferryAt - 1 : route.stops.length - 1];
  const osm = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${a.lat}%2C${a.lng}%3B${b.lat}%2C${b.lng}`;
  return (
    <div className="page page-detail">
      <BackBar href={hood ? `#/explore/hood/${hood.id}` : '#/explore'} />
      <RouteMap route={route} />
      <div className="detail-body route-body">
        <figure className="route-photo">
          <PlaceImage photo={photo} tint={routeHue(route)} at={route.stops[0]} credit="at-top" eager />
        </figure>
        <span className="kicker">{routeArea(route)}</span>
        <h1 className="display-sm">{route.title[lang]}</h1>
        <div className="stat-row">
          <div><strong>{dur(routeMinutes(route))}</strong><span>{lang === 'tr' ? 'süre' : 'time'}</span></div>
          <div><strong>{t('explore.km', { n: fmtKm(routeMeters(route)) })}</strong><span>{lang === 'tr' ? 'mesafe' : 'distance'}</span></div>
          <div><strong>{route.stops.length}</strong><span>{lang === 'tr' ? 'durak' : 'stops'}</span></div>
        </div>
        <RouteTags route={route} />
        <p className="lead">{route.summary[lang]}</p>
        <h2>{t('explore.routeStops')}</h2>
        <ol className="timeline">
          {route.stops.map((s, i) => (
            <li key={s.name}>
              <span className={`timeline-dot ${i === 0 ? 'first' : ''}`}>{i + 1}</span>
              <div>
                {s.by === 'ferry' && <div className="timeline-ferry"><FerryIcon size={15} /> {t('explore.byFerry')}</div>}
                <div className="timeline-name">{s.name}{i === 0 && <span className="badge">{t('explore.start')}</span>}</div>
                <p>{s.note[lang]}</p>
              </div>
            </li>
          ))}
        </ol>
        <a className="btn btn-primary" href={osm} target="_blank" rel="noopener noreferrer">
          <RouteIcon /> {t('explore.directions')} <ChevronIcon />
        </a>
        <p className="tiny muted">{t('explore.approx')}{ferryAt > 0 ? ` ${t('explore.ferryNote')}` : ''}</p>
      </div>
    </div>
  );
}
