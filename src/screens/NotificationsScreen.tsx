import { Toggle } from 'konsta/react';
import { useEffect, useState } from 'react';
import { LangMenu } from '../components/LangMenu';
import { BackIcon } from '../components/Icons';
import { usePrefs } from '../components/NotifyAgent';
import { useApp } from '../AppContext';
import { type TKey, useT } from '../i18n';
import { getCurrentPosition } from '../lib/geo';
import { installHost } from '../lib/install';
import {
  geoPermission,
  isStandalone,
  type NotifyPrefs,
  permissionView,
  type PermissionView,
  REMINDER_HOURS,
  enableNotifications,
  savePrefs,
  showNotification,
} from '../lib/notify';
import '../components/notify.css';

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Toggle component="label" checked={on} disabled={disabled} aria-label={label} onChange={() => onChange(!on)} className="k-switch" />
  );
}

export function NotificationsScreen() {
  const t = useT();
  const prefs = usePrefs();
  const { followsOn } = useApp();
  const [view, setView] = useState<PermissionView>(permissionView);
  const [geo, setGeo] = useState<PermissionState | 'unknown'>('unknown');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    geoPermission().then(setGeo);
    // Kullanıcı izinleri tarayıcı ayarlarından değiştirip geri dönerse güncelle.
    const on = () => {
      setView(permissionView());
      geoPermission().then(setGeo);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => setMsg(''), 2500);
    return () => window.clearTimeout(id);
  }, [msg]);

  const set = (patch: Partial<NotifyPrefs>) => {
    savePrefs({ ...prefs, ...patch });
    setMsg(t('notify.saved'));
  };
  const granted = view === 'granted';
  const on = granted && prefs.enabled;

  const askGeo = () =>
    getCurrentPosition()
      .then(() => setGeo('granted'))
      .catch(() => geoPermission().then(setGeo));

  return (
    <div className="page notifications">
      <div className="pagebar">
        <a className="iconbtn" href="#/profile" aria-label={t('common.back')}>
          <BackIcon />
        </a>
        <LangMenu />
      </div>
      <h1>{t('notify.title')}</h1>
      <p className="muted">{t('notify.intro')}</p>

      <section className="panel">
        <div className="switch-row">
          <div className="grow">
            <div>{t('notify.master')}</div>
            <span className={`perm-state ${view}`}>
              {t(`notify.state.${view === 'ios-install' ? 'unsupported' : view}` as TKey)}
            </span>
          </div>
          {granted && <Switch on={prefs.enabled} onChange={(v) => set({ enabled: v })} label={t('notify.master')} />}
        </div>
        {view === 'default' && (
          <>
            <button className="btn btn-primary" onClick={() => enableNotifications(prefs).then(setView)}>
              {t('notify.allow')}
            </button>
            <p className="muted small">{t('notify.allowWhy')}</p>
          </>
        )}
        {view === 'denied' && <p className="warning">{t(isStandalone() ? 'notify.deniedHelpApp' : 'notify.deniedHelp')}</p>}
        {view === 'ios-install' && <p className="warning">{t(installHost(window.location.hostname) ? 'notify.iosHelp' : 'notify.iosMoving')}</p>}
        {view === 'unsupported' && <p className="warning">{t('notify.unsupportedHelp')}</p>}
      </section>

      <section className="panel" aria-disabled={!on}>
        <div className="switch-row">
          <div className="grow">
            <div>{t('notify.nearby')}</div>
            <p className="muted small">{t('notify.nearbyHint')}</p>
            {on && prefs.nearby && geo !== 'granted' && (
              geo === 'denied' ? (
                <p className="muted small">{t('notify.nearbyLocDenied')}</p>
              ) : (
                <p className="small">
                  {t('notify.nearbyNeedsLoc')}{' '}
                  <button className="linklike" onClick={askGeo}>{t('notify.nearbyGrantLoc')}</button>
                </p>
              )
            )}
          </div>
          <Switch on={prefs.nearby} onChange={(v) => set({ nearby: v })} label={t('notify.nearby')} disabled={!on} />
        </div>

        <div className="switch-row">
          <div className="grow">
            <div>{t('notify.streak')}</div>
            <p className="muted small">{t('notify.streakHint')}</p>
          </div>
          <Switch on={prefs.streak} onChange={(v) => set({ streak: v })} label={t('notify.streak')} disabled={!on} />
        </div>
        {prefs.streak && (
          <div role="radiogroup" aria-label={t('notify.hour')}>
            <span className="field-label">{t('notify.hour')}</span>
            <div className="hour-row">
              {REMINDER_HOURS.map((h) => (
                <button
                  key={h}
                  role="radio"
                  aria-checked={prefs.reminderHour === h}
                  className={`chip ${prefs.reminderHour === h ? 'chip-amber' : ''}`}
                  disabled={!on}
                  onClick={() => set({ reminderHour: h })}
                >
                  {`${h}:00`}
                </button>
              ))}
            </div>
          </div>
        )}

        {followsOn && (
          <div className="switch-row">
            <div className="grow">
              <div>{t('notify.followed')}</div>
              <p className="muted small">{t('notify.followedHint')}</p>
            </div>
            <Switch on={prefs.followed} onChange={(v) => set({ followed: v })} label={t('notify.followed')} disabled={!on} />
          </div>
        )}

        <div className="switch-row">
          <div className="grow">
            <div>{t('notify.monthly')}</div>
            <p className="muted small">{t('notify.monthlyHint')}</p>
          </div>
          <Switch on={prefs.monthly} onChange={(v) => set({ monthly: v })} label={t('notify.monthly')} disabled={!on} />
        </div>

        <div className="switch-row">
          <div className="grow">
            <div>{t('notify.quiet')}</div>
            <p className="muted small">{t('notify.quietHint')}</p>
          </div>
          <Switch on={prefs.quiet} onChange={(v) => set({ quiet: v })} label={t('notify.quiet')} disabled={!on} />
        </div>
      </section>

      {on && (
        <button className="btn btn-ghost" onClick={() => showNotification(t('notify.testTitle'), t('notify.testBody'), '#/notifications', 'test')}>
          {t('notify.test')}
        </button>
      )}

      <p className="muted small">{t('notify.privacy')}</p>
      <p className="muted small">{t('notify.limits')}</p>
      {msg && <p className="toast" role="status">{msg}</p>}
    </div>
  );
}
