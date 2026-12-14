import { useContext, useEffect, useMemo, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { BackIcon } from '../components/Icons';
import { CatClockPanel } from '../components/CatClock';
import { IznikBand } from '../components/Art';
import { AccessoryLayer, AccessoryPanel } from '../components/Accessories';
import { loadWorn, moveWorn, resizeWorn, saveWorn, toggleWorn, visibleWorn, type Worn } from '../lib/accessories';
import { store } from '../data/store';
import { type Comment, STATUS_TAGS, type StatusTag } from '../data/types';
import { LangContext, type TKey, useT } from '../i18n';
import { BOND_KEYS, bondLevel, bondProgress, unlocksFor } from '../lib/levels';
import { quoteForCat } from '../lib/quotes';
import { renderPostcard, renderShareCard, renderSticker, shareOrDownload } from '../lib/image';

function Comments({ catId }: { catId: string }) {
  const t = useT();
  const [items, setItems] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<StatusTag[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const can = store.canComment();

  useEffect(() => {
    if (store.mode === 'supabase') store.listComments(catId).then(setItems).catch((e: Error) => setErr(e.message));
  }, [catId]);

  const toggle = (tag: StatusTag) => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && tags.length === 0) return;
    setBusy(true);
    setErr('');
    try {
      await store.addComment(catId, body, tags);
      setBody('');
      setTags([]);
      setItems(await store.listComments(catId));
    } catch (e2) {
      setErr((e2 as Error).message);
    }
    setBusy(false);
  };

  return (
    <section className="panel">
      <h2>{t('comments.title')}</h2>
      <p className="muted small">{t('comments.onlySeen')}</p>
      {store.mode === 'local' ? (
        <p className="muted">{t('comments.needBackend')}</p>
      ) : (
        <>
          {can ? (
            <form onSubmit={submit} className="comment-form">
              <div className="tagrow">
                {STATUS_TAGS.map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    className={`chip ${tags.includes(tag) ? 'chip-amber' : ''}`}
                    aria-pressed={tags.includes(tag)}
                    onClick={() => toggle(tag)}
                  >
                    {t(`tag.${tag}` as TKey)}
                  </button>
                ))}
              </div>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={280} rows={2} placeholder={t('comments.placeholder')} aria-label={t('comments.placeholder')} />
              <button className="btn btn-primary btn-small" disabled={busy || (!body.trim() && tags.length === 0)}>
                {t('comments.send')}
              </button>
            </form>
          ) : (
            <p className="muted">
              <a href="#/profile">{t('comments.needAccount')}</a>
            </p>
          )}
          {items.length === 0 ? (
            <p className="muted small">{t('comments.empty')}</p>
          ) : (
            <ul className="comments">
              {items.map((c) => (
                <li key={c.id}>
                  <div className="comment-head">
                    <strong>{c.authorNickname ?? '—'}</strong>
                    <time className="muted small">{new Date(c.createdAt).toLocaleString()}</time>
                  </div>
                  {c.tags.length > 0 && (
                    <div className="tagrow">
                      {c.tags.map((tag) => (
                        <span key={tag} className="chip chip-static">{t(`tag.${tag}` as TKey)}</span>
                      ))}
                    </div>
                  )}
                  {c.body && <p>{c.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </section>
  );
}

export function CatScreen({ id, fresh }: { id: string; fresh: 'new' | 'again' | null }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings, nicknames, session, refresh } = useApp();
  const cat = cats.find((c) => c.id === id);
  const mine = useMemo(() => sightings.filter((s) => s.catId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [sightings, id]);
  const level = bondLevel(mine);
  const progress = bondProgress(mine);
  const unlocks = unlocksFor(level);
  const myPhoto = usePhoto(mine[0]?.photoPath ?? cat?.photoPath);
  const [nick, setNick] = useState(nicknames[id] ?? '');
  const [stickerUrl, setStickerUrl] = useState('');
  const [stickerBlob, setStickerBlob] = useState<Blob | null>(null);
  const [err, setErr] = useState('');
  const [wornAll, setWornAll] = useState<Worn[]>(() => loadWorn(id));
  const [activeAcc, setActiveAcc] = useState<string | null>(null);
  useEffect(() => {
    setWornAll(loadWorn(id));
    setActiveAcc(null);
  }, [id]);
  const updateWorn = (next: Worn[]) => {
    setWornAll(next);
    saveWorn(id, next);
  };

  useEffect(() => setNick(nicknames[id] ?? ''), [nicknames, id]);

  if (!cat) return <div className="page"><p className="muted">…</p></div>;

  const worn = visibleWorn(wornAll, level);
  const placeAt = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeAcc) return;
    const r = e.currentTarget.getBoundingClientRect();
    updateWorn(moveWorn(wornAll, activeAcc, ((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100));
  };
  const quote = quoteForCat(cat.id, level)[lang];
  const displayName = (unlocks.nickname && nicknames[id]) || cat.name;
  const bondLabel = level > 0 ? t(`bond.${BOND_KEYS[level - 1]}` as TKey) : '';
  const firstWho = cat.firstDiscovererId === session.userId ? t('card.you') : cat.firstDiscovererNickname ?? '—';

  const share = async () => {
    setErr('');
    try {
      const blob = await renderShareCard({
        photoUrl: myPhoto,
        name: displayName,
        area: cat.area,
        quote,
        badge: bondLabel,
        footer: 'Catstanbul',
        accessories: worn,
      });
      await shareOrDownload(blob, `catstanbul-${cat.name}.png`, `${displayName} · Catstanbul`);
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
      await shareOrDownload(blob, `catstanbul-kartpostal-${cat.name}.png`, `${greeting} · ${displayName} · Catstanbul`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const makeSticker = async () => {
    setErr('');
    try {
      const blob = await renderSticker(myPhoto, quote);
      setStickerBlob(blob);
      setStickerUrl(URL.createObjectURL(blob));
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className={`page cat-page ${fresh ? 'celebrate' : ''}`}>
      {fresh && <IznikBand />}
      <div className="pagebar">
        <a className="iconbtn" href="#/collection" aria-label={t('common.back')}>
          <BackIcon />
        </a>
      </div>
      {fresh && (
        <div className="hero-text">
          <div className="kicker">{fresh === 'new' ? t('card.newCat') : t('card.level', { n: level })}</div>
          <h1>{fresh === 'new' ? t('card.metYou', { name: displayName }) : t('card.seenAgain', { name: displayName })}</h1>
        </div>
      )}

      <article className={`catcard ${unlocks.goldFrame ? 'gold' : ''}`}>
        <div
          className={`catcard-photo ${activeAcc ? 'placing' : ''}`}
          style={myPhoto ? { backgroundImage: `url(${myPhoto})` } : undefined}
          role="img"
          aria-label={cat.name}
          onClick={placeAt}
        >
          <AccessoryLayer worn={worn} active={activeAcc} />
          {bondLabel && <span className="pill pill-navy">{bondLabel}</span>}
          <span className="pill pill-cream">{t('card.firstBy', { who: firstWho })}</span>
          <span className={`pill pill-status ${cat.sighterCount >= 2 ? 'ok' : ''}`}>
            {cat.sighterCount >= 2 ? t('card.verified') : t('card.preliminary')}
          </span>
        </div>
        <div className="catcard-body">
          <div className="catcard-title">
            <span className="name">{displayName}</span>
            <span className="meta">{[cat.area, t('card.level', { n: level })].filter(Boolean).join(' · ')}</span>
          </div>
          <p className="quote">“{quote}”</p>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div style={{ width: `${Math.max(4, progress * 100)}%` }} />
          </div>
        </div>
      </article>

      {level < 3 && <p className="muted center small">{t('card.nextUnlock2')}</p>}

      <div className="actions stack">
        <button className="btn btn-primary" onClick={share}>{t('card.share')}</button>
        <button className="btn btn-ghost" onClick={postcard}>{t('postcard.make')}</button>
        <button className="btn btn-ghost" onClick={makeSticker}>{t('card.sticker')}</button>
      </div>

      {stickerUrl && (
        <section className="panel sticker-preview">
          <h2>{t('sticker.title')}</h2>
          <div className="checker"><img src={stickerUrl} alt={t('sticker.title')} width={256} height={256} /></div>
          <p className="muted small">{t('sticker.note')}</p>
          <div className="actions">
            <button className="btn btn-primary btn-small" onClick={() => stickerBlob && shareOrDownload(stickerBlob, `catstanbul-${cat.name}.webp`)}>
              {t('sticker.share')}
            </button>
            <button className="btn btn-ghost btn-small" onClick={() => setStickerUrl('')}>{t('common.close')}</button>
          </div>
        </section>
      )}

      <CatClockPanel catId={id} name={displayName} />

      <AccessoryPanel
        level={level}
        worn={worn}
        active={activeAcc}
        onToggle={(accId) => updateWorn(toggleWorn(wornAll, accId))}
        onSelect={setActiveAcc}
        onResize={(accId, size) => updateWorn(resizeWorn(wornAll, accId, size))}
      />

      <section className="panel">
        <label className="field">
          <span>{t('card.nickname')}</span>
          {unlocks.nickname ? (
            <div className="inline">
              <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} />
              <button
                className="btn btn-small btn-ghost"
                onClick={async () => {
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

      <Comments catId={id} />
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}
