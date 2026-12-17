import { useMemo } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { PageHero } from '../components/Scene';
import { SimitIcon } from '../components/Icons';
import { Header, useXp } from '../components/Header';
import type { Cat, Sighting } from '../data/types';
import { type TKey, useT } from '../i18n';
import { Medal } from './TasksScreen';
import { areaCollections, normalizeArea } from '../lib/tasks';
import { BOND_KEYS, bondLevel, LEVEL_REWARDS, levelProgress } from '../lib/levels';
import { useCardTheme } from '../lib/cardTheme';
import { loadWorn, visibleWorn } from '../lib/accessories';
import { AccessoryCloset, AccessoryLayer } from '../components/Accessories';
import { PostcardAlbum, PostcardDetail } from '../components/Postcard';
import { allPostcards } from '../lib/postcards';

function Ring({ mine, total, size = 64 }: { mine: number; total: number; size?: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = total ? mine / total : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${mine}/${total}`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="3" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" fontSize="14" fill="currentColor" fontFamily="Playfair Display, Georgia, serif" fontWeight="600">{mine}/{total}</text>
    </svg>
  );
}

/** Koleksiyon kartı: oyun kartı gibi; çerçeve rengi seçilen temadan, alt şerit bağ seviyesinden. */
function Tile({ cat, sightings, nickname, no, userLevel }: { cat: Cat; sightings: Sighting[]; nickname?: string; no: number; userLevel: number }) {
  const t = useT();
  const path = sightings[0]?.photoPath ?? cat.photoPath;
  const url = usePhoto(path);
  const lvl = bondLevel(sightings);
  // kedinin kartına takılmış süsler koleksiyonda da görünür
  const worn = useMemo(() => visibleWorn(loadWorn(cat.id), lvl, userLevel), [cat.id, lvl, userLevel]);
  return (
    <a className={`tile ccard ${lvl >= 6 ? 'gold' : ''}`} href={`#/cat/${cat.id}`}>
      <div className="ccard-top">
        <span className="ccard-no">#{String(no).padStart(3, '0')}</span>
        <span className="ccard-hearts" aria-label={lvl > 0 ? t(`bond.${BOND_KEYS[lvl - 1]}` as TKey) : undefined}>
          {BOND_KEYS.map((k, i) => (
            <i key={k} className={i < lvl ? 'on' : ''} />
          ))}
        </span>
      </div>
      <div className={`tile-photo ${!url && path ? 'skeleton' : ''}`} style={url ? { backgroundImage: `url(${url})` } : undefined}>
        {!url && !path && <CatSilhouette size={30} />}
        {url && <AccessoryLayer worn={worn} />}
      </div>
      <div className="tile-name">{(lvl >= 2 && nickname) || cat.name}</div>
      <div className="tile-sub">{lvl > 0 ? t(`bond.${BOND_KEYS[lvl - 1]}` as TKey) : cat.area}</div>
    </a>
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

export function CollectionScreen({ route = [] }: { route?: string[] }) {
  const t = useT();
  const { cats, sightings, nicknames } = useApp();
  // #/collection → kediler, #/collection/postcards → ilçe kartpostalları, #/collection/postcards/<ilçe> → ayrıntı
  const tab = route[1] === 'postcards' ? 'postcards' : 'cats';
  const postcards = useMemo(() => allPostcards(sightings), [sightings]);
  const openCard = route[2] ? postcards.find((p) => p.district.id === route[2]) : undefined;
  const xp = useXp();
  const p = levelProgress(xp);
  const lvl = p.level;
  const [theme, setTheme] = useCardTheme(lvl);

  const byCat = useMemo(() => {
    const m = new Map<string, Sighting[]>();
    for (const s of sightings) m.set(s.catId, [...(m.get(s.catId) ?? []), s]);
    for (const list of m.values()) list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return m;
  }, [sightings]);

  // Kart numarası: kediyle ilk karşılaşma sırası (koleksiyon albümündeki gibi).
  const cardNo = useMemo(() => {
    const first = [...byCat.entries()].map(([id, list]) => [id, list[list.length - 1].createdAt] as const);
    first.sort((x, y) => x[1].localeCompare(y[1]));
    return new Map(first.map(([id], i) => [id, i + 1]));
  }, [byCat]);

  const groups = useMemo(() => {
    const cols = areaCollections(cats, new Set(byCat.keys())).filter((a) => a.mine > 0);
    return cols.map((a) => {
      const all = cats.filter((c) => normalizeArea(c.area) === a.key);
      return { a, mine: all.filter((c) => byCat.has(c.id)), locked: all.filter((c) => !byCat.has(c.id)) };
    });
  }, [cats, byCat]);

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
    </div>
  );

  if (tab === 'postcards') {
    return (
      <div className="page collection">
        <Header />
        <PageHero title={t('collection.title')} seed={1} />
        {tabs}
        <PostcardAlbum cards={postcards} />
      </div>
    );
  }

  return (
    <div className="page collection">
      <Header />
      <PageHero title={t('collection.title')} seed={1} />
      {tabs}

      <a className="level-card" href="#/levels">
        <Ring mine={byCat.size} total={Math.max(byCat.size, cats.length)} />
        <div className="grow">
          <div className="level-title">{t('level.short', { n: lvl })}</div>
          <div className="muted small">{p.max ? t('levels.max') : t('collection.levelTo', { n: lvl + 1, xp: p.left })}</div>
          <div className="bar bar-dark">
            <div style={{ width: `${Math.max(4, p.frac * 100)}%` }} />
          </div>
        </div>
      </a>

      {groups.length > 0 && <ThemePicker level={lvl} value={theme} onChange={setTheme} />}

      {groups.length === 0 && (
        <section className="empty-state">
          <div className="empty-art"><CatSilhouette size={90} /></div>
          <h2>{t('collection.emptyTitle')}</h2>
          <p className="muted">{t('collection.empty')}</p>
          <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
        </section>
      )}

      {groups.length === 0 && <AccessoryCloset userLevel={lvl} />}
      {groups.length > 0 && (
        <a className="panel profile-link" href="#/profile">
          <span className="grow">
            <strong>{t('acc.closet')}</strong>
            <span className="muted small">{t('acc.dressHint')}</span>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      )}

      {groups.map(({ a, mine, locked }) => (
        <section key={a.key} className={`area ct-${theme}`}>
          <div className="area-head">
            <Medal tier={a.tier} size={32} />
            <h2>{a.name}</h2>
            <span className="chip chip-static chip-count-lg">{a.mine}/{a.total}</span>
          </div>
          <div className="grid">
            {mine.map((c) => (
              <Tile key={c.id} cat={c} sightings={byCat.get(c.id)!} nickname={nicknames[c.id]} no={cardNo.get(c.id) ?? 0} userLevel={lvl} />
            ))}
            {locked.slice(0, 9).map((c) => (
              <div key={c.id} className="tile locked">
                <div className="tile-q">?</div>
                <div className="tile-hint">{t('collection.locked', { area: a.name })}</div>
              </div>
            ))}
          </div>
          <a className="reward" href="#/tasks">
            <SimitIcon size={26} />
            <span className="grow">
              {a.next ? t('tasks.nextTier', { n: a.next.need - a.mine, tier: t(`tier.${a.next.key}` as TKey) }) : t('tasks.maxTier')}
            </span>
            <span className="soon">{t('nav.tasks')}</span>
          </a>
        </section>
      ))}
    </div>
  );
}
