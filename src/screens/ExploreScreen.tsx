import L from 'leaflet';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import type { Cat } from '../data/types';
import { useDailyTasks } from '../hooks';
import { passport } from '../lib/passport';
import { Header } from '../components/Header';
import { BackIcon, BulbIcon, CameraIcon, ChevronIcon, ClockIcon, FerryIcon, HeartPlusIcon, PinIcon, RouteIcon, TeaIcon } from '../components/Icons';
import { Scene } from '../components/Scene';
import { Bosphorus } from '../components/Bosphorus';
import { HOODS, type Hood, hoodById, routeById, routeMeters, routeMinutes, ROUTES, routesNear, type WalkRoute } from '../data/guide';
import { LangContext, type TKey, useT } from '../i18n';
import { addBaseLayer } from '../lib/baseMap';
import { distanceMeters, getCurrentPosition, inIstanbul, lastKnownPosition, type LatLng, locationErrorKind, locationPermission } from '../lib/geo';
import { PASSPORT_STOPS, STOP_RADIUS_M } from '../lib/passport';
import { normalizeArea } from '../lib/tasks';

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
    for (const stop of PASSPORT_STOPS) {
      const names = new Set([stop.name, ...stop.aliases].map(normalizeArea));
      counts.set(
        stop.id,
        cats.filter((c) => names.has(normalizeArea(c.area)) || distanceMeters(c, stop) <= STOP_RADIUS_M).length,
      );
    }
    return (id: string) => counts.get(id) ?? 0;
  }, [cats]);
}

/** Son bilinen konum hemen kullanılır; izin verilmişse sessizce tazelenir. */
function useMyPosition() {
  const [me, setMe] = useState<LatLng | null>(() => {
    const p = lastKnownPosition();
    return p && inIstanbul(p) ? p : null;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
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
  const hood = hoodById(route.hood);
  return (
    <a className="route-card" href={`#/explore/route/${route.id}`}>
      <div className="route-card-art">
        <Scene variant="dusk" tint={hood?.hue} seed={HOODS.findIndex((h) => h.id === route.hood) + 1} />
        <span className="route-card-hood">{hood?.name}</span>
        {meters !== undefined && <span className="route-card-away">{t('explore.away', { d: fmtAway(meters, lang) })}</span>}
      </div>
      <div className="route-card-body">
        <div className="route-card-title">{route.title[lang]}</div>
        <div className="meta-row">
          <span><ClockIcon size={15} /> {dur(routeMinutes(route))}</span>
          <span><RouteIcon size={15} /> {t('explore.km', { n: fmtKm(routeMeters(route)) })}</span>
          <span>{t('explore.stops', { n: route.stops.length })}</span>
        </div>
      </div>
    </a>
  );
}

function HoodCard({ hood, cats }: { hood: Hood; cats: number }) {
  const lang = useLangKey();
  return (
    <a className="hood-card" href={`#/explore/hood/${hood.id}`}>
      <Scene variant="dusk" tint={hood.hue} seed={HOODS.indexOf(hood) + 1} />
      <div className="hood-card-shade" />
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

function dayIndex(n: number) {
  const d = new Date();
  return (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % n;
}

export function ExploreScreen({ route }: { route: string[] }) {
  if (route[1] === 'hood') return <HoodPage id={route[2]} />;
  if (route[1] === 'route') return <RoutePage id={route[2]} />;
  return <ExploreHome />;
}

function greetingKey(h: number) {
  if (h >= 5 && h < 12) return 'home.morning' as const;
  if (h >= 12 && h < 18) return 'home.day' as const;
  if (h >= 18 && h < 23) return 'home.evening' as const;
  return 'home.night' as const;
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

function CatThumb({ cat, when, sub }: { cat: Cat; when: string; sub?: string }) {
  const photo = usePhoto(cat.photoPath);
  return (
    <a className="cat-thumb" href={`#/cat/${cat.id}`}>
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

function FeedRow({ cat, mine }: { cat: Cat; mine: boolean }) {
  const t = useT();
  const ago = useAgo();
  const photo = usePhoto(cat.photoPath);
  return (
    <a className="feed-row" href={mine ? `#/cat/${cat.id}` : `#/map`}>
      <span className={`feed-avatar ${!photo && cat.photoPath ? 'skeleton' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined} />
      <span className="grow">
        <span className="feed-name">{cat.name}</span>
        <span className="feed-sub">
          {cat.firstDiscovererNickname ? t('home.feedBy', { who: cat.firstDiscovererNickname }) : t('home.feedSomeone')} · {cat.area}
        </span>
      </span>
      <span className="feed-when">{ago(cat.createdAt)}</span>
    </a>
  );
}

function ExploreHome() {
  const t = useT();
  const lang = useLangKey();
  const ago = useAgo();
  const { cats, sightings, session } = useApp();
  const catsIn = useCatsInHood();
  const { tasks, streak } = useDailyTasks();
  const { me, ask, busy, err } = useMyPosition();
  const [side, setSide] = useState<'all' | 'europe' | 'asia'>('all');
  const near = useMemo(() => (me ? routesNear(me) : null), [me]);
  const today = HOODS[dayIndex(HOODS.length)];
  const hoods = HOODS.filter((h) => side === 'all' || h.side === side);
  const routes = near ? near.map((n) => n.route) : ROUTES.filter((r) => side === 'all' || hoodById(r.hood)?.side === side);
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: { cat: Cat; at: string }[] = [];
    for (const s of [...sightings].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const c = byId.get(s.catId);
      if (!c || seen.has(c.id)) continue;
      seen.add(c.id);
      out.push({ cat: c, at: s.createdAt });
      if (out.length >= 10) break;
    }
    return out;
  }, [sightings, byId]);
  const mineIds = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);
  const feed = useMemo(() => [...cats].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5), [cats]);
  const stamps = useMemo(() => passport(cats, sightings).filter((x) => x.cats > 0).length, [cats, sightings]);
  const done = tasks.filter((x) => x.done).length;
  const next = tasks.find((x) => !x.done);
  const name = session.username ? `@${session.username}` : session.nickname;
  const hour = new Date().getHours();

  return (
    <div className="page page-home">
      <Header />
      <section className="home-hero">
        <Bosphorus label={lang === 'tr' ? 'Boğaz’da gün batımı: Galata Kulesi, Sultanahmet, Ayasofya, Topkapı Sarayı ve Kız Kulesi' : 'Sunset on the Bosphorus: Galata Tower, the Blue Mosque, Hagia Sophia, Topkapı Palace and the Maiden’s Tower'} />
        <div className="home-hero-text">
          <span className="kicker kicker-light">{t('explore.kicker')}</span>
          <h1 className="display">{t(greetingKey(hour))}{name ? `, ${name}` : ''}</h1>
          <p>{t('home.sub')}</p>
        </div>
      </section>
      <div className="glass-stats" role="list">
        <a role="listitem" href="#/collection"><strong>{mineIds.size}</strong><span>{t('home.statCats')}</span></a>
        <a role="listitem" href="#/tasks"><strong>{streak}</strong><span>{t('home.statStreak')}</span></a>
        <a role="listitem" href="#/tasks"><strong>{stamps}<small>/9</small></strong><span>{t('home.statStamps')}</span></a>
      </div>

      <nav className="quick" aria-label="Keddy">
        <a href="#/catch" className="quick-catch"><span><CameraIcon size={22} /></span>{t('home.qCatch')}</a>
        <a href="#/map"><span><PinIcon size={22} /></span>{t('home.qMap')}</a>
        <button type="button" onClick={() => document.getElementById('routes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><span><RouteIcon size={22} /></span>{t('home.qRoutes')}</button>
        <a href="#/help"><span><HeartPlusIcon size={22} /></span>{t('home.qHelp')}</a>
      </nav>

      <a className="quest-card" href="#/tasks">
        <div className="quest-ring" style={{ ['--p' as string]: `${(done / Math.max(1, tasks.length)) * 100}%` }}>
          <span>{done}/{tasks.length}</span>
        </div>
        <div className="grow">
          <div className="quest-title">{t('home.tasksTitle')}</div>
          <div className="quest-sub">{next ? <>{t('home.next')}: {t(`tasks.${next.id}` as TKey)}</> : t('home.tasksDone')}</div>
        </div>
        {streak > 0 && <span className="quest-streak" aria-label={t('tasks.streak', { n: streak })}><TeaIcon size={18} /> {streak}</span>}
      </a>

      <section className="section">
        <div className="section-head">
          <h2>{t('home.recentTitle')}</h2>
          {recent.length > 0 && <a className="linkbtn" href="#/collection">{t('home.seeAll')}</a>}
        </div>
        {recent.length ? (
          <div className="hscroll">
            {recent.map(({ cat, at }) => <CatThumb key={cat.id} cat={cat} when={ago(at)} />)}
          </div>
        ) : (
          <a className="empty-cta" href="#/catch">
            <CatSilhouette size={54} />
            <span>{t('home.recentEmpty')}</span>
          </a>
        )}
      </section>

      <section className="section" id="routes">
        <div className="section-head">
          <h2>{me ? t('explore.nearTitle') : t('explore.routesTitle')}</h2>
          {!me && (
            <button className="linkbtn" onClick={ask} disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : null} {t('explore.useLocation')}
            </button>
          )}
        </div>
        {err && <p className="hint bad" role="alert">{t(`loc.${err as 'denied'}`)}</p>}
        <div className="hscroll">
          {routes.map((r) => (
            <RouteCard key={r.id} route={r} meters={me ? Math.round(distanceMeters(me, r.stops[0])) : undefined} />
          ))}
        </div>
        {me && <p className="tiny muted">{t('explore.nearHint')}</p>}
      </section>

      <section className="section">
        <div className="section-head"><h2>{t('explore.day')}</h2></div>
        <HoodCard hood={today} cats={catsIn(today.id)} />
      </section>

      <section className="section">
        <div className="section-head"><h2>{t('home.feedTitle')}</h2></div>
        {feed.length ? (
          <div className="feed">{feed.map((c) => <FeedRow key={c.id} cat={c} mine={mineIds.has(c.id)} />)}</div>
        ) : (
          <p className="muted small">{t('home.feedEmpty')}</p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>{t('explore.hoodsTitle')}</h2>
        </div>
        <div className="seg" role="group">
          {(['all', 'europe', 'asia'] as const).map((sd) => (
            <button key={sd} className={`seg-btn ${side === sd ? 'on' : ''}`} aria-pressed={side === sd} onClick={() => setSide(sd)}>
              {sd === 'all' ? t('explore.allHoods') : t(`explore.${sd}`)}
            </button>
          ))}
        </div>
        <div className="hood-grid">
          {hoods.map((h) => (
            <HoodCard key={h.id} hood={h} cats={catsIn(h.id)} />
          ))}
        </div>
      </section>
      <p className="tiny muted center">{lang === 'tr' ? 'Bilgiler genel rehber niteliğindedir; gitmeden önce güncel ulaşım ve ziyaret saatlerini kontrol et.' : 'Information is a general guide; check current transport and opening hours before you go.'}</p>
    </div>
  );
}

function BackBar({ href = '#/explore' }: { href?: string }) {
  const t = useT();
  return (
    <div className="floating-back">
      <a className="iconbtn iconbtn-glass" href={href} aria-label={t('explore.back')}>
        <BackIcon />
      </a>
    </div>
  );
}

function NotFound() {
  const t = useT();
  return (
    <div className="page">
      <BackBar />
      <div className="empty-state" style={{ marginTop: 60 }}>
        <p>{t('explore.notFound')}</p>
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
  const n = catsIn(hood.id);
  return (
    <div className="page page-detail">
      <BackBar />
      <section className="detail-hero">
        <Scene variant="dusk" tint={hood.hue} seed={HOODS.indexOf(hood) + 1} />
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
    const map = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
    let alive = true;
    addBaseLayer(map, () => alive);
    const pts = route.stops.map((s) => L.latLng(s.lat, s.lng));
    L.polyline(pts, { color: '#FFFFFF', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(map);
    L.polyline(pts, { color: '#1F4E9C', weight: 4, opacity: 0.95, dashArray: '1 8', lineCap: 'round' }).addTo(map);
    route.stops.forEach((s, i) => L.marker([s.lat, s.lng], { icon: stopIcon(i + 1, i === 0), title: s.name }).addTo(map));
    map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 17 });
    return () => {
      alive = false;
      map.remove();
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
  const hood = hoodById(route.hood);
  const a = route.stops[0];
  const b = route.stops[route.stops.length - 1];
  const osm = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${a.lat}%2C${a.lng}%3B${b.lat}%2C${b.lng}`;
  return (
    <div className="page page-detail">
      <BackBar href={hood ? `#/explore/hood/${hood.id}` : '#/explore'} />
      <RouteMap route={route} />
      <div className="detail-body route-body">
        <span className="kicker">{hood?.name}</span>
        <h1 className="display-sm">{route.title[lang]}</h1>
        <div className="stat-row">
          <div><strong>{dur(routeMinutes(route))}</strong><span>{lang === 'tr' ? 'süre' : 'time'}</span></div>
          <div><strong>{t('explore.km', { n: fmtKm(routeMeters(route)) })}</strong><span>{lang === 'tr' ? 'mesafe' : 'distance'}</span></div>
          <div><strong>{route.stops.length}</strong><span>{lang === 'tr' ? 'durak' : 'stops'}</span></div>
        </div>
        <p className="lead">{route.summary[lang]}</p>
        <h2>{t('explore.routeStops')}</h2>
        <ol className="timeline">
          {route.stops.map((s, i) => (
            <li key={s.name}>
              <span className={`timeline-dot ${i === 0 ? 'first' : ''}`}>{i + 1}</span>
              <div>
                <div className="timeline-name">{s.name}{i === 0 && <span className="badge">{t('explore.start')}</span>}</div>
                <p>{s.note[lang]}</p>
              </div>
            </li>
          ))}
        </ol>
        <a className="btn btn-primary" href={osm} target="_blank" rel="noopener noreferrer">
          <RouteIcon /> {t('explore.directions')} <ChevronIcon />
        </a>
        <p className="tiny muted">{t('explore.approx')}</p>
      </div>
    </div>
  );
}
