import { List, ListItem } from 'konsta/react';
import { useRuleMessage } from '../components/Matching';
import { PageHero } from '../components/Scene';
import { useState } from 'react';
import { useApp } from '../AppContext';
import { AccountPanel } from '../components/Account';
import { DeleteAccount } from '../components/DeleteAccount';
import { Header, useXp } from '../components/Header';
import { BellIcon, HeartPlusIcon, PawIcon, SparkIcon } from '../components/Icons';
import { setSoundPref, soundPref } from '../lib/feel';
import { calmPref, isCalm, setCalmPref } from '../lib/motion';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import { levelProgress, profileFrame, userTitle } from '../lib/levels';
import { AccessoryCloset } from '../components/Accessories';
import { Switch } from './NotificationsScreen';
import { NameStatsPanel } from '../components/CatName';
import { yon, YonArt } from '../components/Yon';
import { InstallHint } from '../components/InstallHint';

export function ProfileScreen() {
  const t = useT();
  const { session, guest } = useApp();
  const xp = useXp();
  const lp = levelProgress(xp);
  const pf = profileFrame(lp.level);
  const [nick, setNick] = useState(session.nickname ?? '');
  const [calm, setCalm] = useState(calmPref);
  const [sound, setSound] = useState(soundPref);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const ruleMsg = useRuleMessage();
  const run = async (fn: () => Promise<void>, ok?: string) => {
    setErr('');
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setErr(ruleMsg(e));
    }
  };

  return (
    <div className="page profile">
      <Header />
      {yon ? (
      <a className="yon-prof" href="#/levels">
        <div className="yon-prof-pic"><YonArt slot="profile" /></div>
        <div className="yon-prof-row">
          <span className={`lv-ring ${pf ? `pf-${pf}` : ''}`} style={{ ['--p' as string]: `${Math.round(lp.frac * 100)}%` }}><b>{lp.level}</b></span>
          <span className="grow"><h1>{session.username ?? session.nickname ?? t('profile.title')}</h1><span className="muted">{t(`lvtitle.${userTitle(xp)}` as TKey)} · {t('profile.xp', { xp })}</span></span>
          <span aria-hidden="true">›</span>
        </div>
      </a>
      ) : <>
      <PageHero title={t('profile.title')} seed={1} />

      <a className="panel stat profile-stat" href="#/levels">
        <span className={`lv-ring ${pf ? `pf-${pf}` : ''}`} style={{ ['--p' as string]: `${Math.round(lp.frac * 100)}%` }}>
          <b>{lp.level}</b>
        </span>
        <span className="grow">
          <span className="big">{t(`lvtitle.${userTitle(xp)}` as TKey)}</span>
          <span className="muted">{t('level.short', { n: lp.level })} · {t('profile.xp', { xp })}</span>
        </span>
        <span className="chip chip-static">{t('levels.see')}</span>
      </a>

      </>}

      <a className="panel profile-link" href="#/tasks">
        <PawIcon size={22} />
        <span className="grow">{t('nav.tasks')}</span>
        <span aria-hidden="true">›</span>
      </a>

      <AccessoryCloset userLevel={lp.level} />

      <NameStatsPanel />

      <AccountPanel onDone={setMsg} onError={setErr} />

      <InstallHint />

      {!session.username && !guest && (
        <section className="panel">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nick.trim().length >= 2) run(() => store.setNickname(nick), '✓');
            }}
          >
            <label className="field">
              <span>{t('profile.nickname')}</span>
              <div className="inline">
                <input value={nick} onChange={(e) => setNick(e.target.value)} minLength={2} maxLength={24} />
                <button className="btn btn-small btn-ghost" disabled={nick.trim().length < 2}>{t('profile.save')}</button>
              </div>
            </label>
          </form>
        </section>
      )}

      <section className="panel">
        <div className="calm-row">
          <span className="grow">
            <span className="field-label">{t('profile.calm')}</span>
            <span className="muted small">{t('profile.calmHint')}</span>
          </span>
          <Switch on={calm} onChange={(on) => { setCalmPref(on); setCalm(on); }} label={t('profile.calm')} />
        </div>
        <div className="calm-row">
          <span className="field-label grow">{t('profile.sound')}</span>
          <Switch on={sound && !isCalm()} disabled={isCalm()} onChange={(on) => { setSoundPref(on); setSound(on); }} label={t('profile.sound')} />
        </div>
      </section>

      <List strong inset className="k-list-card">
        <ListItem link href="#/wrapped" chevron media={<SparkIcon />} title={t('wrapped.profileLink')} text={t('wrapped.profileHint')} />
        <ListItem link href="#/notifications" chevron media={<BellIcon />} title={t('notify.profileLink')} text={t('notify.profileHint')} />
        <ListItem link href="#/help" chevron media={<HeartPlusIcon />} title={t('help.short')} />
        <ListItem link href="#/privacy" chevron title={t('legal.privacy')} />
        <ListItem link href="#/terms" chevron title={t('legal.terms')} />
      </List>

      <p className="muted small">{t('profile.safety')}</p>
      <DeleteAccount />
      {msg && <p className="toast" role="status">{msg}</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
