import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { knownPhoto, navigate, useApp, usePhoto } from '../AppContext';
import { LangMenu } from '../components/LangMenu';
import { BackIcon } from '../components/Icons';
import { CatClockPanel } from '../components/CatClock';
import { FollowButton } from '../components/Follow';
import { EmptyState } from '../components/CatDetails';
import { feelCard } from '../lib/feel';
import { CatNamePanel } from '../components/CatName';
import { Comments } from '../components/Comments';
import { CatFixPanel } from '../components/Matching';
import { Celebrate } from '../components/Celebrate';
import { CatchRewardStrip } from '../components/CatchReward';
import { AccessoryDock, AccessoryEditor, AccessoryPanel } from '../components/Accessories';
import { useXp } from '../components/Header';
import { loadWorn, resizeWorn, rotateWorn, saveWorn, toggleWorn, visibleWorn, type Worn } from '../lib/accessories';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { LangContext, type TKey, useT } from '../i18n';
import { BOND_KEYS, bondDays, bondLevel, unlocksFor, userLevelNumber } from '../lib/levels';
import { isCalm } from '../lib/motion';
import { useAfterPaint } from '../lib/afterPaint';
import { normalizeArea } from '../lib/tasks';
import { cardNumbers, cardRarity, hoodRaised, hoodsSeen, nextRarity } from '../lib/cardRarity';
import { useCardTheme } from '../lib/cardTheme';
import { CatCardBig } from '../components/CatCard';
import { CatGalleryPanel } from '../components/CatGallery';
import { quoteForCat } from '../lib/quotes';
import { renderPostcard, renderShareCard, shareOrDownload } from '../lib/image';
import { StickerMaker } from '../components/StickerMaker';
import { PostcardFront, useFmtDate } from '../components/Postcard';
import { allPostcards } from '../lib/postcards';

// Kedi kimlikleri UUID'dir; elle bozulmuş bir bağlantı sunucuya gitmeden "bulunamadı" olur.
/** Kapalı kartın yüzünü döndüğü an (catcards.css eb-open, 2,2 sn'nin %76'sı). */
const CARD_TURNS_MS = 1670;
const CAT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function CatScreen({ id, fresh }: { id: string; fresh: 'new' | 'again' | null }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings, nicknames, session, refresh, loaded, ackFollow, follows, needAccount } = useApp();
  // Takip edilen kedinin kartı açılınca haberi okunmuş sayılır.
  const hasNews = follows.some((f) => f.catId === id && f.fresh > 0);
  useEffect(() => {
    if (hasNews) ackFollow(id);
  }, [hasNews, id, ackFollow]);
  // Uygulamadaki listede olmayan (eski/uzak) bir kedi de açılabilsin.
  const [extra, setExtra] = useState<Cat | null>(null);
  const cat = cats.find((c) => c.id === id) ?? (extra?.id === id ? extra : undefined);
  const mine = useMemo(() => sightings.filter((s) => s.catId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [sightings, id]);
  const level = bondLevel(mine);
  const unlocks = unlocksFor(level);
  const myPhoto = usePhoto(mine[0]?.photoPath ?? cat?.photoPath);
  // İlçe kartpostalları: bu kedi hangi ilçelerin kartpostalına sayıldı?
  const postcards = useMemo(() => allPostcards(sightings), [sightings]);
  const counted = useMemo(() => postcards.filter((p) => p.cats.some((c) => c.catId === id)), [postcards, id]);
  // Bu görme bir kartpostalı açtıysa kutla.
  const justUnlocked = fresh && mine[0] ? postcards.find((p) => (p.unlockedAt === mine[0].createdAt || p.goldAt === mine[0].createdAt) && p.district.id === mine[0].district) : undefined;
  const [nick, setNick] = useState(nicknames[id] ?? '');
  const [sticker, setSticker] = useState(false);
  const closeSticker = useCallback(() => setSticker(false), []);
  const [err, setErr] = useState('');
  const [wornAll, setWornAll] = useState<Worn[]>(() => loadWorn(id));
  const [activeAcc, setActiveAcc] = useState<string | null>(null);
  // Süs listeden seçilince sayfa karta kayar; "Tamam" listede kaldığı yere döndürür.
  const page = useRef<HTMLDivElement>(null);
  const listTop = useRef<number | null>(null);
  const pickFromList = (accId: string | null) => {
    listTop.current = accId ? (page.current?.closest('.screen')?.scrollTop ?? null) : null;
    setActiveAcc(accId);
  };
  const doneEditing = () => {
    if (listTop.current !== null) page.current?.closest('.screen')?.scrollTo({ top: listTop.current, behavior: isCalm() ? 'auto' : 'smooth' });
    listTop.current = null;
    setActiveAcc(null);
  };
  useEffect(() => {
    setWornAll(loadWorn(id));
    setActiveAcc(null);
    listTop.current = null;
  }, [id]);
  const updateWorn = (next: Worn[]) => {
    setWornAll(next);
    saveWorn(id, next);
  };
  // Elle düzenleme (sürükle/büyüt/döndür): ekranda anında, kayıt hareket bitince değil her adımda (küçük veri)
  const editWorn = useCallback(
    (accId: string, w: Worn) => {
      setWornAll((all) => {
        const next = all.map((x) => (x.id === accId ? w : x));
        saveWorn(id, next);
        return next;
      });
    },
    [id],
  );

  useEffect(() => setNick(nicknames[id] ?? ''), [nicknames, id]);
  const userLevel = userLevelNumber(useXp());
  const [theme] = useCardTheme(userLevel);
  const fmtDate = useFmtDate();
  // Önce kart gelir; altındaki bölümler (süsler, galeri, yorumlar...) ilk kareden hemen sonra eklenir.
  const painted = useAfterPaint();
  const days = bondDays(mine);
  // Büyülü açılış yalnızca iki durumda: kart ilk oluştuğunda ve bu görme semtin kartlarını yükselttiğinde.
  const grew = fresh === 'again' && !!hoodRaised(cats, sightings, id);
  const [revealed, setRevealed] = useState(isCalm);
  const reveal = !revealed && (fresh === 'new' || grew);
  // Büyülü açılış sürerken beklenir ki kart takılmadan dönsün.
  const below = painted && !reveal;
  useEffect(() => {
    if (!reveal) return;
    const timer = window.setTimeout(() => setRevealed(true), 3200);
    const turn = window.setTimeout(feelCard, CARD_TURNS_MS); // dokunup geçilirse çalmaz
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(turn);
    };
  }, [reveal]);
  const cardNo = useMemo(() => cardNumbers(sightings).get(id) ?? 0, [sightings, id]);

  // Birleşmiş bir kaydın eski bağlantısı açılırsa güncel karta geç.
  const [gone, setGone] = useState(false);
  // Liste boşsa da (yeni veritabanı, yerel mod) ara; bozuk bağlantı (geçersiz kimlik) hata atarsa "kaldırılmış" göster.
  useEffect(() => {
    if (cat || !loaded) return;
    let alive = true;
    const fail = () => alive && setGone(true);
    if (!CAT_ID.test(id)) {
      fail();
      return;
    }
    store
      .resolveCatId(id)
      .then((to) => {
        if (!alive) return;
        if (to && to !== id) navigate(`/cat/${to}`);
        else if (to) return store.getCat(to).then((c) => alive && (c ? setExtra(c) : setGone(true)));
        else setGone(true);
      })
      .catch(fail);
    return () => {
      alive = false;
    };
  }, [cat, loaded, id]);

  if (!cat && gone) return <div className="page"><EmptyState pose="peek" text={t('rule.cat_gone')}><a className="btn btn-ghost" href="#/collection">{t('card.toCollection')}</a></EmptyState></div>;
  if (!cat) return <div className="page"><p className="muted">…</p></div>;

  const worn = visibleWorn(wornAll, level, userLevel);
  const activeWorn = worn.find((w) => w.id === activeAcc);
  const quote = quoteForCat(cat.id, level)[lang];
  const displayName = (unlocks.nickname && nicknames[id]) || cat.name;
  const bondLabel = level > 0 ? t(`bond.${BOND_KEYS[level - 1]}` as TKey) : '';
  const isFirst = cat.firstDiscovererId === session.userId;
  const firstWho = isFirst ? t('card.you') : cat.firstDiscovererNickname ?? '—';
  const hood = hoodsSeen(cats, sightings).get(normalizeArea(cat.area ?? '')) ?? { cats: 0, days: 0 };
  const rarity = cardRarity(hood, mine);
  const next = nextRarity(rarity, hood);
  const nextName = next ? t(`kc.rarity.${next.rarity}` as TKey) : '';
  const nextText = !next ? t('kc.max') : next.anotherDay ? t('kc.nextDay', { rarity: nextName }) : t('kc.next', { area: cat.area, n: next.have, need: next.need, rarity: nextName });

  const share = async () => {
    setErr('');
    try {
      const blob = await renderShareCard({
        photoUrl: myPhoto,
        name: displayName,
        area: cat.area,
        quote,
        badge: bondLabel,
        footer: 'Keddy',
        accessories: worn,
      });
      await shareOrDownload(blob, `keddy-${cat.name}.png`, `${displayName} · Keddy`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const postcard = async () => {
    setErr('');
    try {
      const greeting = t('postcard.greeting');
      const blob = await renderPostcard({
        photoUrl: myPhoto,
        greeting,
        line: t('postcard.from', { name: displayName }),
        area: cat.area,
        date: new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        accessories: worn,
      });
      await shareOrDownload(blob, `keddy-kartpostal-${cat.name}.png`, `${greeting} · ${displayName} · Keddy`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div ref={page} className={`page cat-page ${fresh ? 'celebrate' : ''}`}>
      <div className="pagebar">
        <a className="iconbtn" href="#/collection" aria-label={t('common.back')}>
          <BackIcon />
        </a>
        <span className="grow" />
        <FollowButton catId={cat.id} name={displayName} />
        <LangMenu />
      </div>
      {fresh && <Celebrate seed={id.length + level} />}
      {fresh && (
        <div className="hero-text">
          <div className="kicker">{fresh === 'new' ? t(isFirst ? 'card.firstEver' : 'card.newCat') : grew ? t('card.rarityUp', { rarity: t(`kc.rarity.${rarity}` as TKey) }) : t('card.level', { n: level })}</div>
          <h1>{fresh === 'new' ? t('card.metYou', { name: displayName }) : t('card.seenAgain', { name: displayName })}</h1>
        </div>
      )}

      {fresh && <CatchRewardStrip catId={id} quiet={reveal} />}

      {justUnlocked && (
        <a className="pc-unlocked-banner" href={`#/collection/postcards/${justUnlocked.district.id}`}>
          <PostcardFront p={justUnlocked} />
          <span className="grow">
            <strong>{t(justUnlocked.gold ? 'pc.goldNow' : 'pc.unlockedNow', { district: justUnlocked.district.name })}</strong>
            <span className="muted small">{t('pc.unlockedNowSub')}</span>
          </span>
          <span aria-hidden="true">›</span>
        </a>
      )}

      <CatCardBig
        id={cat.id}
        no={cardNo}
        name={displayName}
        area={cat.area}
        lat={cat.lat}
        lng={cat.lng}
        photoUrl={myPhoto}
        previewUrl={knownPhoto(mine[0]?.photoPath ?? cat.photoPath, true)}
        loading={!myPhoto && !!(mine[0]?.photoPath ?? cat.photoPath)}
        placing={!!activeAcc}
        photo={<AccessoryEditor worn={worn} active={activeAcc} onSelect={setActiveAcc} onChange={editWorn} />}
        bond={level}
        bondLabel={bondLabel}
        coatLabel={cat.coat && cat.coat !== 'other' ? t(`coat.${cat.coat}` as TKey) : ''}
        rarity={rarity}
        first={isFirst}
        verified={cat.sighterCount >= 2}
        quote={quote}
        stats={{ seen: mine.length, days, people: Math.max(cat.sighterCount, mine.length ? 1 : 0) }}
        discoverer={firstWho}
        since={mine.length ? fmtDate(mine[mine.length - 1].createdAt) : fmtDate(cat.createdAt)}
        progress={{ frac: next ? next.have / next.need : 1, text: nextText }}
        theme={theme}
        ariaLabel={cat.name}
        coat={cat.coat ?? undefined}
        reveal={reveal}
        onSkip={() => setRevealed(true)}
      />
      {isFirst && <p className="muted center small">{t('kc.firstEditionHint')}</p>}

      {below && (
        <>
          {level < 3 && <p className="muted center small">{t('card.nextUnlock2')}</p>}

          <AccessoryPanel
            level={level}
            userLevel={userLevel}
            worn={worn}
            active={activeAcc}
            onToggle={(accId) => updateWorn(toggleWorn(wornAll, accId))}
            onSelect={pickFromList}
          />
          {activeWorn && (
            <AccessoryDock
              item={activeWorn}
              onResize={(accId, size) => updateWorn(resizeWorn(wornAll, accId, size))}
              onRotate={(accId, rot) => updateWorn(rotateWorn(wornAll, accId, rot))}
              onDone={doneEditing}
            />
          )}

          <div className="actions stack">
            <button className="btn btn-primary" onClick={share}>{t('card.share')}</button>
            <button className="btn btn-ghost" onClick={postcard}>{t('postcard.make')}</button>
            <button className="btn btn-ghost" onClick={() => setSticker(true)} disabled={!myPhoto}>{t('card.sticker')}</button>
          </div>

          <CatNamePanel cat={cat} />

          {sticker && myPhoto && <StickerMaker photoUrl={myPhoto} onClose={closeSticker} />}

          <CatGalleryPanel cat={cat} name={displayName} />

          {counted.length > 0 && (
            <section className="panel">
              <h2>{t('moment.cardTitle')}</h2>
              <ul className="moment-list">
                {counted.map((p) => (
                  <li key={p.district.id}>
                    <span className="moment-dot counted" aria-hidden="true" />
                    <a href={`#/collection/postcards/${p.district.id}`}>{t('moment.counted', { district: p.district.name, n: p.done, total: p.total })}</a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <CatClockPanel catId={id} name={displayName} />


          <section className="panel">
            <label className="field">
              <span>{t('card.nickname')}</span>
              {unlocks.nickname ? (
                <div className="inline">
                  <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} />
                  <button
                    className="btn btn-small btn-ghost"
                    onClick={async () => {
                      if (needAccount()) return;
                      await store.setCatNickname(id, nick);
                      await refresh();
                    }}
                  >
                    {t('card.nicknameSave')}
                  </button>
                </div>
              ) : (
                <span className="muted small">{t('card.nicknameLocked')}</span>
              )}
            </label>
          </section>

          <Comments catId={id} hasSeen={mine.length > 0} />
          {mine.length > 0 && <CatFixPanel cat={cat} />}
        </>
      )}
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}
