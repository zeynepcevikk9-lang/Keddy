import { get as idbGet, set as idbSet } from 'idb-keyval';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../AppContext';
import { useDailyTasks } from '../hooks';
import { LangContext, type TKey, translate, useT } from '../i18n';
import { localDayKey, TASKS_PER_DAY } from '../lib/tasks';
import {
  geoPermission,
  inQuietHours,
  loadLog,
  loadPrefs,
  markNearby,
  type NotifyPrefs,
  permissionView,
  pickNearby,
  registerPeriodicReminder,
  reminderDue,
  type ReminderState,
  reminderText,
  roughDistance,
  saveLog,
  showNotification,
  SW_STATE_KEY,
} from '../lib/notify';
import { type FollowLog, markFollowNews, newsText, pickFollowNews } from '../lib/follows';
import { COMMENT_NEWS_POLL_MS, commentNews, commentNewsKey, commentNewsSince } from '../lib/commentNews';
import { store } from '../data/store';
import { NAME_EVENTS_KEY, nameEventsSince } from '../lib/catNames';
import { inPeriod, monthKey, monthlyRecapDue, periodFor } from '../lib/wrapped';
import './notify.css';

type Banner = { title: string; body: string; href: string };
const FOLLOW_LOG_KEY = 'keddy.follow.notified';

export function usePrefs(): NotifyPrefs {
  const [prefs, setPrefs] = useState(loadPrefs);
  useEffect(() => {
    const on = () => setPrefs(loadPrefs());
    window.addEventListener('catstanbul:notify-prefs', on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener('catstanbul:notify-prefs', on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return prefs;
}

/**
 * Arka planda çalışan bildirim ajanı: seri hatırlatmasını zamanlar, yakındaki kedileri izler.
 * Sayfa görünürken bildirim yerine uygulama içi bir şerit gösterir.
 */
export function NotifyAgent({ route }: { route: string }) {
  const t = useT();
  const { cats, sightings, follows, session } = useApp();
  const { day, tasks, streak } = useDailyTasks();
  const prefs = usePrefs();
  const [banner, setBanner] = useState<Banner | null>(null);
  const granted = permissionView() === 'granted';
  const active = prefs.enabled && granted;
  const stateRef = useRef<ReminderState | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;

  // Hatırlatma durumunu hazırla ve service worker için IndexedDB'ye yaz.
  const left = tasks.filter((x) => !x.done).length;
  // Günün ilk kedisi görüldüyse seri güvende: hatırlatmaya gerek yok.
  const allDone = tasks.some((x) => x.id === 'seeOne' && x.done);
  const { lang } = useContext(LangContext);
  useEffect(() => {
    let alive = true;
    const t = (k: TKey, v?: Record<string, string | number>) => translate(lang, k, v);
    const today = allDone
      ? { title: t('notify.tasksTitle'), body: '' }
      : streak > 0
        ? { title: t('notify.streakTitle'), body: t('notify.streakBody', { n: streak }) }
        : { title: t('notify.tasksTitle'), body: t('notify.tasksBody', { left }) };
    const next =
      allDone && streak > 0
        ? { title: t('notify.streakTitle'), body: t('notify.streakBody', { n: streak }) }
        : { title: t('notify.tasksTitle'), body: t('notify.tasksBody', { left: TASKS_PER_DAY }) };
    idbGet<ReminderState>(SW_STATE_KEY)
      .catch(() => undefined)
      .then((prev) => {
        if (!alive) return;
        const s: ReminderState = {
          enabled: active && prefs.streak,
          hour: prefs.reminderHour,
          quiet: prefs.quiet,
          day,
          allDone,
          left,
          streak,
          lastSentDay: prev?.lastSentDay ?? stateRef.current?.lastSentDay ?? null,
          today,
          next,
        };
        stateRef.current = s;
        idbSet(SW_STATE_KEY, s).catch(() => {});
      });
    return () => {
      alive = false;
    };
  }, [active, prefs.streak, prefs.reminderHour, prefs.quiet, day, allDone, left, streak, lang]);

  useEffect(() => {
    registerPeriodicReminder(active && prefs.streak);
  }, [active, prefs.streak]);

  const deliver = useCallback(async (b: Banner, tag: string) => {
    if (document.visibilityState === 'visible') {
      if (routeRef.current !== 'catch') setBanner(b);
      return;
    }
    await showNotification(b.title, b.body, b.href, tag);
  }, []);

  // Seri hatırlatması: dakikada bir kontrol (uygulama açıkken).
  useEffect(() => {
    if (!active || !prefs.streak) return;
    const check = () => {
      const s = stateRef.current;
      const now = new Date();
      const today = localDayKey(now);
      if (!s || !reminderDue(s, now, today)) return;
      const text = reminderText(s, today);
      const next = { ...s, lastSentDay: today };
      stateRef.current = next;
      idbSet(SW_STATE_KEY, next).catch(() => {});
      deliver({ ...text, href: '#/tasks' }, 'streak');
    };
    const first = window.setTimeout(check, 4000);
    const id = window.setInterval(check, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active, prefs.streak, deliver]);

  // Yakındaki kediler: konum izni zaten verildiyse konumu izler. İzin burada istenmez.
  const seenToday = useMemo(
    () => new Set(sightings.filter((s) => localDayKey(new Date(s.createdAt)) === day).map((s) => s.catId)),
    [sightings, day],
  );
  const seenEver = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);
  const nearbyRef = useRef({ cats, seenToday, seenEver, quiet: prefs.quiet, t });
  nearbyRef.current = { cats, seenToday, seenEver, quiet: prefs.quiet, t };

  useEffect(() => {
    if (!active || !prefs.nearby || !('geolocation' in navigator)) return;
    let watch: number | null = null;
    let alive = true;
    geoPermission().then((st) => {
      if (!alive || st !== 'granted') return;
      watch = navigator.geolocation.watchPosition(
        (p) => {
          const { cats: list, seenToday: seen, seenEver: ever, quiet, t: tr } = nearbyRef.current;
          const now = new Date();
          const today = localDayKey(now);
          const hit = pickNearby({ lat: p.coords.latitude, lng: p.coords.longitude }, list, seen, loadLog(), now, today, quiet);
          if (!hit) return;
          saveLog(markNearby(loadLog(), hit.cat.id, now, today));
          const dist = roughDistance(hit.distance);
          const known = ever.has(hit.cat.id);
          deliver(
            {
              title: tr('notify.nearbyTitle'),
              body: known ? tr('notify.nearbyKnown', { name: hit.cat.name, dist }) : tr('notify.nearbyUnknown', { dist }),
              href: known ? `#/cat/${hit.cat.id}` : `#/map`,
            },
            'nearby',
          );
        },
        () => {},
        { enableHighAccuracy: false, maximumAge: 60_000, timeout: 30_000 },
      );
    });
    return () => {
      alive = false;
      if (watch !== null) navigator.geolocation.clearWatch(watch);
    };
  }, [active, prefs.nearby, deliver]);

  // Aylık özet: ayın ilk haftasında bir kez (uygulama içi şerit ya da bildirim).
  useEffect(() => {
    if (!prefs.monthly) return;
    const now = new Date();
    const last = periodFor('lastMonth', now);
    const n = new Set(sightings.filter((s) => inPeriod(s.createdAt, last)).map((s) => s.catId)).size;
    const KEY = 'catstanbul.wrapped.notified';
    if (!monthlyRecapDue(now, n, localStorage.getItem(KEY))) return;
    const id = window.setTimeout(() => {
      localStorage.setItem(KEY, monthKey(now));
      const month = last.start.toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { month: 'long' });
      const tr = (k: TKey, v?: Record<string, string | number>) => translate(lang, k, v);
      deliver({ title: tr('wrapped.notifyTitle', { month }), body: tr('wrapped.notifyBody', { n }), href: '#/wrapped/lastMonth' }, 'monthly');
    }, 2500);
    return () => window.clearTimeout(id);
  }, [prefs.monthly, sightings, day, lang, deliver]);

  // Takip edilen kedi yeniden görüldü: her yeni "son görülme" saati için bir kez (şerit ya da bildirim).
  const catsRef = useRef(cats);
  catsRef.current = cats;
  useEffect(() => {
    if (!prefs.followed || follows.length === 0) return;
    let log: FollowLog = {};
    try {
      log = JSON.parse(localStorage.getItem(FOLLOW_LOG_KEY) ?? '{}') as FollowLog;
    } catch {
      log = {};
    }
    const news = pickFollowNews(follows, log);
    localStorage.setItem(FOLLOW_LOG_KEY, JSON.stringify(markFollowNews(log, follows, news)));
    if (news.length === 0) return;
    const tr = (k: string, v?: Record<string, string | number>) => translate(lang, k as TKey, v);
    const text = newsText(news, (id) => catsRef.current.find((c) => c.id === id)?.name ?? tr('follow.aCat'));
    if (!text) return;
    const b = { title: tr(...text.title), body: tr(...text.body), href: text.href };
    // Sessiz saatlerde sistem bildirimi gönderilmez; uygulama açıksa şerit yine görünür.
    if (document.visibilityState !== 'visible' && inQuietHours(new Date(), prefs.quiet)) return;
    deliver(b, 'followed');
  }, [follows, prefs.followed, prefs.quiet, lang, deliver]);

  // İsmim değişti: uygulama açılınca (ve saatte bir) bakılır; en yenisi şerit ya da bildirim olur.
  useEffect(() => {
    let alive = true;
    const check = () => {
      const since = nameEventsSince(localStorage.getItem(NAME_EVENTS_KEY));
      store
        .myNameEvents(since)
        .then((events) => {
          if (!alive || events.length === 0) return;
          localStorage.setItem(NAME_EVENTS_KEY, events[0].at);
          const e = events[0];
          const tr = (k: TKey, v?: Record<string, string | number>) => translate(lang, k, v);
          deliver(
            {
              title: tr('names.lostTitle', { old: e.oldName, new: e.newName }),
              body: tr('names.lostBody', { who: e.by ?? tr('names.someone') }),
              href: `#/cat/${e.catId}`,
            },
            'name',
          );
        })
        .catch(() => {});
    };
    const first = window.setTimeout(check, 3500);
    const id = window.setInterval(check, 60 * 60_000);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [session.userId, lang, deliver]);

  // Yorumum beğenildi ya da yanıtlandı: yalnızca uygulama içi şerit. Şerit gösterilemiyorsa (arka plan, kamera)
  // okunmuş sayılmaz, bir sonraki bakışta çıkar.
  const bannerRef = useRef(banner);
  bannerRef.current = banner;
  useEffect(() => {
    if (session.isGuest) return;
    const key = commentNewsKey(session.userId);
    let alive = true;
    const canShow = () => alive && document.visibilityState === 'visible' && routeRef.current !== 'catch' && !bannerRef.current;
    const check = () => {
      if (!canShow()) return;
      store
        .myCommentEvents(commentNewsSince(localStorage.getItem(key)))
        .then((events) => {
          const tr = (k: string, v?: Record<string, string | number>) => translate(lang, k as TKey, v);
          const news = commentNews(events, tr('names.someone'));
          if (!news || !canShow()) return;
          localStorage.setItem(key, news.seenAt);
          setBanner({ title: tr(...news.title), body: tr(...news.body), href: news.href });
        })
        .catch(() => {});
    };
    const first = window.setTimeout(check, 5000);
    const id = window.setInterval(check, COMMENT_NEWS_POLL_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [session.userId, session.isGuest, lang]);

  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 12_000);
    return () => window.clearTimeout(id);
  }, [banner]);

  if (!banner || route === 'catch') return null;
  return (
    <div className="notify-banner" role="status" aria-live="polite">
      <div className="grow">
        <div className="notify-banner-title">{banner.title}</div>
        {banner.body && <div className="small">{banner.body}</div>}
      </div>
      <a className="btn btn-primary btn-small" href={banner.href} onClick={() => setBanner(null)}>
        {t('notify.open')}
      </a>
      <button className="iconbtn notify-x" onClick={() => setBanner(null)} aria-label={t('notify.dismiss')}>
        ×
      </button>
    </div>
  );
}
