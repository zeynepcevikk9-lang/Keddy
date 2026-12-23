import { type JSX, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import { type Comment, STATUS_TAGS, type StatusTag } from '../data/types';
import { LangContext, type TKey, useT } from '../i18n';
import { ACCEPTED_TYPES, CommentPhotoError, prepareCommentPhoto } from '../lib/commentPhoto';
import {
  LIMITS,
  applyLike,
  avatarIndex,
  buildThreads,
  type CommentSort,
  initialOf,
  relativeTime,
  replyPrefix,
  splitMentions,
  visibleCount,
} from '../lib/comments';
import { ruleError } from '../lib/matching';
import { textProblem } from '../lib/textFilter';
import { CatSilhouette } from './Art';
import { CameraIcon } from './Icons';
import './comments.css';

type T = ReturnType<typeof useT>;

function useRelativeTime() {
  const t = useT();
  const { lang } = useContext(LangContext);
  return (iso: string) => {
    const r = relativeTime(iso);
    if (r.unit === 'date') return r.date.toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    if (r.unit === 'now') return t('ig.now');
    return t(`ig.${r.unit}` as TKey, { n: r.n });
  };
}

const errText = (t: T, e: unknown) => {
  const code = ruleError(e);
  if (code) return t(`rule.${code}` as TKey);
  const msg = (e as Error).message;
  return msg === 'rate_limited' ? t('ig.rateLimited') : t('common.error', { msg });
};

export function HeartIcon({ filled, size = 16 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M12 20.5s-7.6-4.6-9.3-9.4C1.4 7.4 3.8 4 7.2 4c2 0 3.6 1.1 4.8 2.9C13.2 5.1 14.8 4 16.8 4c3.4 0 5.8 3.4 4.5 7.1-1.7 4.8-9.3 9.4-9.3 9.4z" />
    </svg>
  );
}

function Avatar({ id, name, size = 32 }: { id: string; name: string | null; size?: number }) {
  return (
    <span className={`ig-avatar av-${avatarIndex(id)}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}

function Body({ text }: { text: string }) {
  return (
    <>
      {splitMentions(text).map((p, i) => (p.mention ? <span key={i} className="ig-mention">{p.text}</span> : <span key={i}>{p.text}</span>))}
    </>
  );
}

export function Lightbox({ url, alt, onClose }: { url: string; alt: string; onClose: () => void }) {
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [onClose]);
  // Gezinme çubuğunun da üstünde kalsın diye doğrudan <body> içine çizilir.
  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <img src={url} alt={alt} onClick={(e) => e.stopPropagation()} />
      <button ref={closeRef} className="iconbtn lightbox-close" onClick={onClose} aria-label={t('common.close')}>
        ×
      </button>
    </div>,
    document.body,
  );
}

function CommentPhoto({ path, who }: { path: string; who: string }) {
  const t = useT();
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    store
      .commentPhotoUrl(path)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [path]);
  const alt = t('cphoto.alt', { who });
  if (failed) return <div className="comment-photo failed muted tiny">{t('cphoto.unavailable')}</div>;
  return (
    <>
      <button className="comment-photo" onClick={() => url && setOpen(true)} aria-label={t('cphoto.open')} disabled={!url}>
        {url ? <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <span className="shimmer" />}
      </button>
      {open && <Lightbox url={url} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

type RowProps = {
  c: Comment;
  mine: boolean;
  reply: boolean;
  social: boolean;
  canWrite: boolean;
  onLike: (c: Comment, liked: boolean) => void;
  onReply: (c: Comment) => void;
  onDelete: (c: Comment) => Promise<void>;
  /** Yoksa "Bildir" gösterilmez. */
  onReport?: (c: Comment) => Promise<void>;
  hasReplies: boolean;
};

function CommentRow({ c, mine, reply, social, canWrite, onLike, onReply, onDelete, onReport, hasReplies }: RowProps) {
  const t = useT();
  const rel = useRelativeTime();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const act = async (f: () => Promise<void>) => {
    setBusy(true);
    await f().finally(() => setBusy(false));
  };
  const [pop, setPop] = useState(0);
  const lastTap = useRef(0);
  const who = c.authorNickname ?? (mine ? t('comments.you') : t('ig.someone'));
  const canLike = social && canWrite;

  // Instagram gibi: yoruma iki kez dokununca beğenir (geri almaz).
  const onTap = (e: React.MouseEvent) => {
    if (!canLike || (e.target as HTMLElement).closest('button, a, input, textarea')) return;
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      setPop((n) => n + 1);
      if (!c.likedByMe) onLike(c, true);
    } else lastTap.current = now;
  };

  return (
    <div
      className={`ig-row${reply ? ' ig-reply' : ''}`}
      onClick={onTap}
      // Çift tıklama beğenir; kelime seçmesin.
      onMouseDown={(e) => canLike && e.detail > 1 && e.preventDefault()}
      data-testid="comment"
    >
      <Avatar id={c.userId} name={who} size={reply ? 26 : 34} />
      <div className="ig-main">
        <div className={`ig-bubble${mine ? ' mine' : ''}${c.hidden ? ' is-hidden' : ''}`}>
          <div className="ig-head">
            <strong className="ig-author">{who}</strong>
            <time dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString()}>{rel(c.createdAt)}</time>
          </div>
          {c.body && (
            <p className="ig-text">
              <Body text={c.body} />
            </p>
          )}
          {c.tags.length > 0 && (
            <div className="ig-tags">
              {c.tags.map((tag) => (
                <span key={tag} className="ig-tag">{t(`tag.${tag}` as TKey)}</span>
              ))}
            </div>
          )}
          {c.photoPath && <CommentPhoto path={c.photoPath} who={who} />}
        </div>
        {c.hidden && <p className="ig-hidden-note">{t('ig.hiddenMine')}</p>}
        <div className="ig-meta">
          {social && !c.hidden && (
            <button
              type="button"
              className={`ig-heart${c.likedByMe ? ' on' : ''}`}
              aria-pressed={c.likedByMe}
              aria-label={c.likedByMe ? t('ig.unlike') : t('ig.like', { who })}
              title={canLike ? t('ig.doubleTap') : undefined}
              disabled={!canLike}
              onClick={() => onLike(c, !c.likedByMe)}
            >
              <HeartIcon filled={c.likedByMe} size={15} />
              {c.likeCount > 0 && <span className="ig-likes" aria-label={c.likeCount === 1 ? t('ig.likes1') : t('ig.likes', { n: c.likeCount })}>{c.likeCount}</span>}
            </button>
          )}
          {confirm ? (
            <span className="ig-confirm">
              <span>{!mine ? t('ig.reportAsk') : hasReplies ? t('ig.deleteThread') : t('comments.deleteConfirm')}</span>
              <button
                type="button"
                className="ig-link danger"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    if (mine) return onDelete(c);
                    await onReport?.(c);
                    setConfirm(false);
                    setReported(true);
                  })
                }
              >
                {mine ? t('comments.deleteYes') : t('ig.reportYes')}
              </button>
              <button type="button" className="ig-link" onClick={() => setConfirm(false)}>{t('comments.cancel')}</button>
            </span>
          ) : (
            <>
              {social && canWrite && !c.hidden && (
                <button type="button" className="ig-link" onClick={() => onReply(c)}>{t('ig.reply')}</button>
              )}
              {mine && <button type="button" className="ig-link" onClick={() => setConfirm(true)}>{t('comments.delete')}</button>}
              {!mine && onReport && (reported ? <span role="status">{t('ig.reported')}</span> : <button type="button" className="ig-link" onClick={() => setConfirm(true)}>{t('ig.report')}</button>)}
            </>
          )}
        </div>
      </div>
      {pop > 0 && (
        <span key={pop} className="ig-pop" aria-hidden="true" onAnimationEnd={() => setPop(0)}>
          <HeartIcon filled size={56} />
        </span>
      )}
    </div>
  );
}

function Skeleton() {
  const t = useT();
  return (
    <ul className="ig-list" aria-busy="true" aria-label={t('ig.loading')}>
      {[72, 54, 86].map((w) => (
        <li key={w} className="ig-row ig-skel">
          <span className="ig-avatar shimmer" style={{ width: 34, height: 34 }} />
          <div className="ig-main">
            <span className="skel-line shimmer" style={{ width: `${w}%` }} />
            <span className="skel-line shimmer" style={{ width: '30%' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const HOUR = 3600_000;
const STATUS_ART: Record<'fed_today' | 'here_now', JSX.Element> = {
  // mama kabı
  fed_today: <path d="M3.5 12h17l-1.6 6.2a2 2 0 0 1-1.9 1.5H7a2 2 0 0 1-1.9-1.5zM7 12c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5" />,
  // pati
  here_now: <path d="M12 12.5c2.6 0 4.6 2.2 4.6 4.3 0 1.7-1.3 2.7-2.8 2.7-.7 0-1.2-.3-1.8-.3s-1.1.3-1.8.3c-1.5 0-2.8-1-2.8-2.7 0-2.1 2-4.3 4.6-4.3zM5.8 10.2v1.2M9.5 6v1.5M14.5 6v1.5M18.2 10.2v1.2" />,
};
/** Kedinin son durumu (yorum etiketlerinden): son mama ve son "şu an burada"; dokununca bildirilir. */
function CatStatus({ items, canWrite, busy, onQuick }: { items: Comment[]; canWrite: boolean; busy: boolean; onQuick: (tag: StatusTag) => void }) {
  const t = useT();
  const when = useRelativeTime();
  const last = (tag: StatusTag) => items.filter((c) => c.tags.includes(tag)).reduce<string | null>((m, c) => (!m || c.createdAt > m ? c.createdAt : m), null);
  const tiles = [
    { tag: 'fed_today' as const, title: canWrite ? t('status.quickFed') : t('status.fed'), at: last('fed_today'), hours: 48 },
    { tag: 'here_now' as const, title: canWrite ? t('status.quickHere') : t('status.here'), at: last('here_now'), hours: 24 },
  ];
  return (
    <div className="cat-status">
      {tiles.map(({ tag, title, at, hours }) => {
        const fresh = !!at && Date.now() - new Date(at).getTime() < hours * HOUR;
        const inner = (
          <>
            <span className="cs-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{STATUS_ART[tag]}</svg>
            </span>
            <span className="cs-text">
              <strong>{title}</strong>
              <small>{fresh ? t('status.last', { when: when(at!) }) : t('status.none')}</small>
            </span>
          </>
        );
        const cls = `cs-tile cs-${tag === 'fed_today' ? 'fed' : 'here'}${fresh ? ' fresh' : ''}`;
        return canWrite ? (
          <button key={tag} type="button" className={cls} disabled={busy} onClick={() => onQuick(tag)}>{inner}</button>
        ) : (
          <div key={tag} className={cls}>{inner}</div>
        );
      })}
    </div>
  );
}

/** Kedi kartındaki yorumlar: konuşma balonları, kalp, yanıtlar, altta sabit yazma çubuğu.
 *  compact: haritadaki kedi kartında kısa liste (ilk birkaç yorum + "tümünü gör"). */
export function Comments({ catId, hasSeen = true, compact = false }: { catId: string; hasSeen?: boolean; compact?: boolean }) {
  const t = useT();
  const titleId = useId();
  const [showAll, setShowAll] = useState(false);
  const { session } = useApp();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [sort, setSort] = useState<CommentSort>('newest');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [replyTo, setReplyTo] = useState<{ parentId: string; who: string } | null>(null);
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<StatusTag[]>([]);
  const [showTags, setShowTags] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [photoState, setPhotoState] = useState<'idle' | 'preparing'>('idle');
  const [photosOn, setPhotosOn] = useState(false);
  const [social, setSocial] = useState(false);
  const [reports, setReports] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const can = store.canComment();
  // Yorumlar herkese açıksa (0011) kediyi görmemiş kişi de okur ve yazar.
  const [openToAll, setOpenToAll] = useState(false);
  useEffect(() => {
    let alive = true;
    store.commentsOpen().then((v) => alive && setOpenToAll(v), () => {});
    return () => {
      alive = false;
    };
  }, []);
  const allowed = hasSeen || openToAll;

  // Sunucudaki süzgeç (0017) henüz yoksa da kötü yorum görünmesin: başkasınınki atılır, kendininki gizli işaretlenir.
  const reload = useCallback(
    () =>
      store.listComments(catId).then((all) =>
        setItems(all.map((c) => (!c.hidden && textProblem(c.body) ? { ...c, hidden: true } : c)).filter((c) => !c.hidden || c.userId === session.userId)),
      ),
    [catId, session.userId],
  );

  useEffect(() => {
    if (!allowed) return; // eski kuralda kediyi görmeyen yorumları istemez bile
    setItems(null);
    reload().catch((e: Error) => {
      setItems([]);
      setErr(e.message);
    });
    store.commentPhotosEnabled().then(setPhotosOn);
    store.commentSocialEnabled().then(setSocial);
    store.commentReportsEnabled().then(setReports);
  }, [reload, allowed]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  // Yazdıkça büyüyen tek satırlık giriş (en çok 5 satır).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [body, replyTo, preview]);

  const threads = useMemo(() => buildThreads(items ?? [], sort), [items, sort]);
  const total = visibleCount(threads);
  const COMPACT_N = 2;
  const shown = compact && !showAll ? threads.slice(0, COMPACT_N) : threads;

  const clearPhoto = () => {
    setPhoto(null);
    setPreview('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr('');
    setPhotoState('preparing');
    try {
      const blob = await prepareCommentPhoto(f);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));
    } catch (e) {
      clearPhoto();
      setErr(e instanceof CommentPhotoError ? t(`cphoto.err.${e.code}` as TKey) : t('common.error', { msg: (e as Error).message }));
    }
    setPhotoState('idle');
  };

  const startReply = (c: Comment) => {
    const parentId = c.parentId ?? c.id;
    const who = c.authorNickname ?? t('ig.someone');
    setReplyTo({ parentId, who });
    const prefix = c.userId === session.userId ? '' : replyPrefix(c.authorNickname);
    setBody((cur) => (cur.trim() && !cur.startsWith('@') ? cur : prefix));
    setOpen((cur) => new Set(cur).add(parentId));
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const toggle = (tag: StatusTag) => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]));
  const empty = !body.trim() && tags.length === 0 && !photo;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (empty || busy) return;
    const problem = textProblem(body);
    if (problem) return setErr(t(`rule.${problem}` as TKey));
    setBusy(true);
    setErr('');
    try {
      await store.addComment(catId, body, tags, photo, replyTo?.parentId ?? null);
      setBody('');
      setTags([]);
      setShowTags(false);
      clearPhoto();
      setReplyTo(null);
      await reload();
    } catch (e2) {
      setErr(errText(t, e2));
    }
    setBusy(false);
  };

  // Tek dokunuşla durum: "Mama verdim" / "Şu an burada" (yalnızca etiketli, metinsiz yorum).
  const quick = async (tag: StatusTag) => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await store.addComment(catId, '', [tag], null, null);
      await reload();
    } catch (e2) {
      setErr(errText(t, e2));
    }
    setBusy(false);
  };

  const like = async (c: Comment, liked: boolean) => {
    setItems((cur) => cur && applyLike(cur, c.id, liked));
    try {
      await store.setCommentLike(c.id, liked);
    } catch (e) {
      setItems((cur) => cur && applyLike(cur, c.id, !liked));
      setErr(errText(t, e));
    }
  };

  const remove = async (c: Comment) => {
    try {
      await store.deleteComment(c);
      setItems((cur) => cur && cur.filter((x) => x.id !== c.id && x.parentId !== c.id));
      if (replyTo?.parentId === c.id) setReplyTo(null);
    } catch (e) {
      setErr(errText(t, e));
    }
  };

  const report = async (c: Comment) => {
    setErr('');
    try {
      if ((await store.reportComment(c.id)) === 'hidden') setItems((cur) => cur && cur.filter((x) => x.id !== c.id && x.parentId !== c.id));
    } catch (e) {
      setErr(errText(t, e));
    }
  };

  const row = (c: Comment, reply: boolean, hasReplies = false) => (
    <CommentRow
      c={c}
      mine={c.userId === session.userId}
      reply={reply}
      social={social}
      canWrite={can}
      onLike={like}
      onReply={startReply}
      onDelete={remove}
      onReport={can && reports ? report : undefined}
      hasReplies={hasReplies}
    />
  );

  return (
    <section className={`${compact ? 'ig-compact' : 'panel'} comments-panel ig`} aria-labelledby={titleId}>
      <div className="comments-title-row">
        <h2 id={titleId}>
          {t('comments.title')} {total > 0 && <span className="ig-count">{total}</span>}
        </h2>
        {social && threads.length > 1 && (!compact || showAll) && (
          <div className="ig-sort" role="group" aria-label={t('ig.sortLabel')}>
            {(['newest', 'top'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={sort === s} className={sort === s ? 'on' : ''} onClick={() => setSort(s)}>
                {s === 'newest' ? t('ig.sortNewest') : t('ig.sortTop')}
              </button>
            ))}
          </div>
        )}
      </div>
      {compact && allowed && items && <CatStatus items={items} canWrite={can} busy={busy} onQuick={quick} />}
      {!compact && <p className="muted tiny">{store.mode === 'local' ? t('ig.localNote') : openToAll ? t('comments.openToAll') : t('comments.onlySeen')}</p>}

      {!allowed ? (
        <p className="muted">{t('comments.seeFirst')}</p>
      ) : items === null ? (
        <Skeleton />
      ) : threads.length === 0 ? (
        <div className="ig-empty">
          <span className="ig-empty-art" aria-hidden="true">
            <CatSilhouette size={34} body="#d98e76" bg="#fdece6" />
          </span>
          <strong>{t('ig.emptyTitle')}</strong>
          <span className="muted small">{t('ig.emptyBody')}</span>
        </div>
      ) : (
        <ul className="ig-list">
          {shown.map(({ comment: c, replies }) => {
            const isOpen = open.has(c.id);
            return (
              <li key={c.id} className="ig-thread">
                {row(c, false, replies.length > 0)}
                {replies.length > 0 && (
                  <div className="ig-replies">
                    <button
                      type="button"
                      className="ig-toggle"
                      aria-expanded={isOpen}
                      onClick={() => setOpen((cur) => {
                        const next = new Set(cur);
                        if (isOpen) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      })}
                    >
                      <span className="ig-dash" aria-hidden="true" />
                      {isOpen ? t('ig.hideReplies') : t('ig.viewReplies', { n: replies.length })}
                    </button>
                    {isOpen && (
                      <ul className="ig-list">
                        {replies.map((r) => (
                          <li key={r.id}>{row(r, true)}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {compact && !showAll && threads.length > COMPACT_N && (
        <button type="button" className="ig-more" onClick={() => setShowAll(true)}>
          {t('ig.showAll', { n: total })}
        </button>
      )}

      {err && (!allowed || !can) && <p className="error small" role="alert">{err}</p>}

      {!allowed ? null : can ? (
        <form onSubmit={submit} className="ig-composer">
          {err && <p className="ig-err" role="alert">{err}</p>}
          {replyTo && (
            <div className="ig-replying">
              <span>{t('ig.replyingTo', { who: replyTo.who })}</span>
              <button type="button" className="ig-x" aria-label={t('ig.cancelReply')} onClick={() => { setReplyTo(null); setBody(''); }}>
                ×
              </button>
            </div>
          )}
          {showTags && (
            <div className="ig-tagpick">
              {STATUS_TAGS.map((tag) => (
                <button
                  type="button"
                  key={tag}
                  className={`chip${tags.includes(tag) ? ' chip-amber' : ''}`}
                  aria-pressed={tags.includes(tag)}
                  onClick={() => toggle(tag)}
                >
                  {t(`tag.${tag}` as TKey)}
                </button>
              ))}
            </div>
          )}
          {preview && (
            <div className="photo-preview">
              <img src={preview} alt={t('cphoto.preview')} />
              <button type="button" className="iconbtn photo-remove" onClick={clearPhoto} aria-label={t('cphoto.remove')}>
                ×
              </button>
            </div>
          )}
          {photosOn && preview && <p className="muted tiny">{t('cphoto.rules')}</p>}
          <div className="ig-bar">
            <div className="ig-input">
              <textarea
                ref={inputRef}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (err) setErr('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={LIMITS.bodyMax}
                rows={1}
                placeholder={replyTo ? t('ig.addReply', { who: replyTo.who }) : t('ig.addComment')}
                aria-label={replyTo ? t('ig.addReply', { who: replyTo.who }) : t('ig.addComment')}
              />
              {/* Haritadaki kısa listede durum kutuları yeter. */}
              {!compact && <button
                type="button"
                className={`ig-tool${showTags || tags.length ? ' on' : ''}`}
                aria-pressed={showTags}
                aria-label={t('ig.tags')}
                title={t('ig.tags')}
                onClick={() => setShowTags((v) => !v)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12V4h8l10 10-8 8z" />
                  <circle cx="7.5" cy="8.5" r="1.3" />
                </svg>
              </button>}
              {photosOn && !preview && (
                <>
                  <input ref={fileRef} type="file" accept={ACCEPTED_TYPES.join(',')} hidden onChange={(e) => onFile(e.target.files?.[0])} />
                  <button
                    type="button"
                    className="ig-tool"
                    onClick={() => fileRef.current?.click()}
                    disabled={photoState === 'preparing' || busy}
                    aria-label={photoState === 'preparing' ? t('cphoto.preparing') : t('cphoto.add')}
                    title={t('cphoto.hint')}
                  >
                    <CameraIcon size={18} />
                  </button>
                </>
              )}
            </div>
            <button className="ig-send" disabled={busy || empty || photoState === 'preparing'} aria-busy={busy} aria-label={t('ig.post')} title={busy ? t('cphoto.sending') : t('ig.post')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
            </button>
          </div>
          {body.length > 200 && <span className="ig-chars muted tiny" aria-live="polite">{t('comments.chars', { n: body.length })}</span>}
        </form>
      ) : (
        <div className="ig-composer ig-guest">
          <a href="#/profile">{t('comments.needAccount')}</a>
        </div>
      )}
    </section>
  );
}
