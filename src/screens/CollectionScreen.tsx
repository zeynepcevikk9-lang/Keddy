import { useEffect, useMemo, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { EmptyState, ListEnd } from '../components/CatDetails';
import { PageHero } from '../components/Scene';
import { SimitIcon } from '../components/Icons';
import { Header, useXp } from '../components/Header';
import type { Cat, Sighting } from '../data/types';
import { type TKey, useT } from '../i18n';
import { Medal } from './TasksScreen';
import { areaCollections, localDayKey, normalizeArea } from '../lib/tasks';
import { useAfterPaint } from '../lib/afterPaint';
import { isCalm } from '../lib/motion';
import { bondLevel, LEVEL_REWARDS, levelProgress } from '../lib/levels';
import { cardNumbers, cardRarity, hoodRarity, hoodsSeen, nextRarity, type Rarity } from '../lib/cardRarity';
import { CardBack, CollectCard } from '../components/CatCard';
import { useCardTheme } from '../lib/cardTheme';
import { loadWorn, visibleWorn } from '../lib/accessories';
import { Atlas } from '../components/Atlas';
import { AccessoryCloset, AccessoryLayer } from '../components/Accessories';
import { PostcardAlbum, PostcardDetail } from '../components/Postcard';
import { allPostcards } from '../lib/postcards';
import { FollowingList } from '../components/Follow';
import { withNews } from '../lib/follows';
import { InstallHint } from '../components/InstallHint';
import { OutboxPanel, usePending } from '../components/Outbox';

/** Koleksiyon kartı: nadirlik semtte görülen kedi sayısından, çerçeve rengi seçilen temadan; takılı süsler de görünür. */
function Tile({ order, dealing, cat, sightings, nickname, no, rarity, userLevel, myId }: { rarity: Rarity; cat: Cat; sightings: Sighting[]; nickname?: string; order: number; dealing: boolean; no: number; userLevel: number; myId: string | null }) {
  const path = sightings[0]?.photoPath ?? cat.photoPath;
  const url = usePhoto(path, true);
  const lvl = bondLevel(sightings);
  // kedinin kartına takılmış süsler koleksiyonda da görünür
  const worn = useMemo(() => visibleWorn(loadWorn(cat.id), lvl, userLevel), [cat.id, lvl, userLevel]);
  return (
    <CollectCard
      id={cat.id}
      coat={cat.coat ?? undefined}
      order={order}
      dealing={dealing}
      href={`#/cat/${cat.id}`}
      no={no}
      name={(lvl >= 2 && nickname) || cat.name}
      area={cat.area}
      lat={cat.lat}
      lng={cat.lng}
      photoUrl={url}
      loading={!url && !!path}
      bond={lvl}
      rarity={rarity}
      first={!!myId && cat.firstDiscovererId === myId}
      overlay={url ? <AccessoryLayer worn={worn} /> : undefined}
    />
  );
}

/** Kart teması seçici: açılmış temalar seçilebilir, kilitliler hangi seviyede açılacağını söyler. */
function ThemePicker({ level, value, onChange }: { level: number; value: string; onChange: (id: string) => void }) {
  const t = useT();
  const all = LEVEL_REWARDS.filter((r) => r.kind === 'theme');
  return (
    <section className="theme-pick">
      <div className="theme-pick-head">
        <h2>{t('collection.theme')}</h2>
        <a className="linkbtn" href="#/levels">{t('levels.see')}</a>
      </div>
      <div className="theme-row" role="radiogroup" aria-label={t('collection.theme')}>
        {all.map((r) => {
          const open = r.level <= level;
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={value === r.id}
              disabled={!open}
              className={`theme-chip ${value === r.id ? 'on' : ''} ${open ? '' : 'locked'}`}
              onClick={() => onChange(r.id)}
            >
              <span className={`theme-swatch ct-${r.id}`} aria-hidden="true" />
              <span className="theme-name">{t(`theme.${r.id}` as TKey)}</span>
              {!open && <span className="theme-lock">{t('level.short', { n: r.level })}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const DEAL_KEY = 'keddy.dealt';
const DEAL_MAX = 9;
/** İlk karede çizilen kart sayısı. */
const FIRST_CARDS = 4;

export function CollectionScreen({ route = [] }: { route?: string[] }) {
  const t = useT();
  const { cats, sightings, nicknames, session, follows, followsOn } = useApp();
  // Sekme hemen açılsın: ilk birkaç kart hemen, kalanı ilk kareden sonra eklenir.
  const below = useAfterPaint();
  // #/collection → kediler, #/collection/postcards → ilçe kartpostalları, #/collection/postcards/<ilçe> → ayrıntı,
  // #/collection/following → takip edilen kediler
  const tab = route[1] === 'postcards' ? 'postcards' : route[1] === 'following' && followsOn ? 'following' : 'cats';
  const followNews = withNews(follows).length;
  const pending = usePending();
  const postcards = useMemo(() => allPostcards(sightings), [sightings]);
  const openCard = route[2] ? postcards.find((p) => p.district.id === route[2]) : undefined;
  const xp = useXp();
  const lvl = levelProgress(xp).level;
  const [theme, setTheme] = useCardTheme(lvl);

  const byCat = useMemo(() => {
    const m = new Map<string, Sighting[]>();
    for (const s of sightings) m.set(s.catId, [...(m.get(s.catId) ?? []), s]);
    for (const list of m.values()) list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return m;
  }, [sightings]);

  // Kart numarası: kediyle ilk karşılaşma sırası (ilk tanıştığın kedi No. 001).
  const cardNo = useMemo(() => cardNumbers(sightings), [sightings]);

  const groups = useMemo(() => {
    const cols = areaCollections(cats, new Set(byCat.keys())).filter((a) => a.mine > 0);
    return cols.map((a) => {
      const all = cats.filter((c) => normalizeArea(c.area) === a.key);
      return { a, mine: all.filter((c) => byCat.has(c.id)), locked: all.filter((c) => !byCat.has(c.id)) };
    });
  }, [cats, byCat]);

  const hoods = useMemo(() => hoodsSeen(cats, sightings), [cats, sightings]);
  /** Semtin kartları bir sonraki basamağa ne kadar yakın? */
  const hoodNext = (key: string) => {
    const h = hoods.get(key);
    const next = h && nextRarity(hoodRarity(h), h);
    if (!next) return t('kc.max');
    const rarity = t(`kc.rarity.${next.rarity}` as TKey);
    return next.anotherDay ? t('kc.nextDay', { rarity }) : t('kc.hoodNext', { n: next.need - next.have, rarity });
  };

  // Günde bir kez: ilk kartlar kapalı gelir, sırayla döner. Sonra süs katmanları kaldırılır.
  const dealOrder = useMemo(() => new Map(groups.flatMap((g) => g.mine).slice(0, DEAL_MAX).map((c, i) => [c.id, i])), [groups]);
  const [dealing, setDealing] = useState(() => !isCalm() && localStorage.getItem(DEAL_KEY) !== localDayKey(new Date()));
  const ready = below && tab === 'cats' && groups.length > 0;
  useEffect(() => {
    if (!dealing || !ready) return;
    const timer = window.setTimeout(() => {
      localStorage.setItem(DEAL_KEY, localDayKey(new Date()));
      setDealing(false);
    }, 1400 + DEAL_MAX * 90);
    return () => window.clearTimeout(timer);
  }, [dealing, ready]);

  if (tab === 'postcards' && openCard) {
    return (
      <div className="page collection">
        <PostcardDetail p={openCard} />
      </div>
    );
  }

  const unlockedCount = postcards.filter((p) => p.unlocked).length;
  const tabs = (
    <div className="seg coll-tabs" role="tablist">
      <a role="tab" aria-selected={tab === 'cats'} className={`seg-btn ${tab === 'cats' ? 'on' : ''}`} href="#/collection">
        {t('pc.tab.cats')} <span className="seg-n">{byCat.size}</span>
      </a>
      <a role="tab" aria-selected={tab === 'postcards'} className={`seg-btn ${tab === 'postcards' ? 'on' : ''}`} href="#/collection/postcards">
        {t('pc.tab.postcards')} <span className="seg-n">{unlockedCount}/{postcards.length}</span>
      </a>
      {followsOn && (
        <a role="tab" aria-selected={tab === 'following'} className={`seg-btn ${tab === 'following' ? 'on' : ''}`} href="#/collection/following">
          {t('follow.tab')}{' '}
          {followNews > 0 ? (
            <span className="seg-dot" role="img" aria-label={t('follow.tabNews', { n: followNews })} />
          ) : (
            <span className="seg-n">{follows.length}</span>
          )}
        </a>
      )}
    </div>
  );

  if (tab === 'following') {
    return (
      <div className="page collection">
        <Header />
        <PageHero title={t('collection.title')} seed={1} />
        {tabs}
        <FollowingList />
      </div>
    );
  }

  if (tab === 'postcards') {
    return (
      <div className="page collection">
        <Header />
        <PageHero title={t('collection.title')} seed={1} />
        {tabs}
        <PostcardAlbum cards={postcards} />
        <ListEnd />
      </div>
    );
  }

  return (
    <div className="page collection">
      <Header />
      <PageHero title={t('collection.title')} seed={1} />
      {tabs}

      {pending.length > 0 ? <OutboxPanel /> : <InstallHint once />}

      <Atlas />

      {groups.length === 0 && (
        <EmptyState title={t('collection.emptyTitle')} text={t('collection.empty')}>
          <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
        </EmptyState>
      )}

      {groups.length === 0 && <AccessoryCloset userLevel={lvl} />}
      {groups.length > 0 && <p className="muted small kc-help">{t('kc.rarityHelp')}</p>}

      {(below ? groups : groups.slice(0, 1)).map(({ a, mine, locked }) => (
        <section key={a.key} className={`area ct-${theme}`}>
          <div className="area-head">
            <Medal tier={a.tier} size={32} />
            <h2>{a.name}</h2>
            <span className="chip chip-static chip-count-lg">{a.mine}/{a.total}</span>
          </div>
          <div className="grid kc-grid">
            {(below ? mine : mine.slice(0, FIRST_CARDS)).map((c) => (
              <Tile order={dealOrder.get(c.id) ?? 0} dealing={dealing && dealOrder.has(c.id)} key={c.id} cat={c} rarity={cardRarity(hoods.get(a.key), byCat.get(c.id)!)} sightings={byCat.get(c.id)!} nickname={nicknames[c.id]} no={cardNo.get(c.id) ?? 0} userLevel={lvl} myId={session.userId} />
            ))}
            {below && locked.slice(0, 9).map((c) => (
              <CardBack key={c.id} id={c.id} hint={t('collection.locked', { area: a.name })} />
            ))}
          </div>
          <a className="reward" href="#/tasks">
            <SimitIcon size={26} />
            <span className="grow">
              {hoodNext(a.key)}
            </span>
            <span className="soon">{t('nav.tasks')}</span>
          </a>
        </section>
      ))}

      {groups.length > 0 && <ThemePicker level={lvl} value={theme} onChange={setTheme} />}
      {groups.length > 0 && (
        <a className="panel profile-link" href="#/profile">
          <span className="grow">
            <strong>{t('acc.closet')}</strong>
            <span className="muted small">{t('acc.dressHint')}</span>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      )}
      {groups.length > 0 && <ListEnd />}
    </div>
  );
}
