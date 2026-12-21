import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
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
  hasReplies: boolean;
};

function CommentRow({ c, mine, reply, social, canWrite, onLike, onReply, onDelete, hasReplies }: RowProps) {
  const t = useT();
  const rel = useRelativeTime();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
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
        <p className="ig-text">
          <strong className="ig-author">{who}</strong> <Body text={c.body} />
        </p>
        {c.tags.length > 0 && (
          <div className="ig-tags">
            {c.tags.map((tag) => (
              <span key={tag} className="ig-tag">{t(`tag.${tag}` as TKey)}</span>
            ))}
          </div>
        )}
        {c.photoPath && <CommentPhoto path={c.photoPath} who={who} />}
        <div className="ig-meta">
          <time dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString()}>{rel(c.createdAt)}</time>
          {social && c.likeCount > 0 && <span className="ig-likes">{c.likeCount === 1 ? t('ig.likes1') : t('ig.likes', { n: c.likeCount })}</span>}
          {social && canWrite && (
            <button type="button" className="ig-link" onClick={() => onReply(c)}>{t('ig.reply')}</button>
          )}
          {mine &&
            (confirm ? (
              <span className="ig-confirm">
                <span>{hasReplies ? t('ig.deleteThread') : t('comments.deleteConfirm')}</span>
                <button
                  type="button"
                  className="ig-link danger"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onDelete(c).finally(() => setBusy(false));
                  }}
                >
                  {t('comments.deleteYes')}
                </button>
                <button type="button" className="ig-link" onClick={() => setConfirm(false)}>{t('comments.cancel')}</button>
              </span>
            ) : (
              <button type="button" className="ig-link" onClick={() => setConfirm(true)}>{t('comments.delete')}</button>
            ))}
        </div>
      </div>
      {social && (
        <button
          type="button"
          className={`ig-heart${c.likedByMe ? ' on' : ''}`}
          aria-pressed={c.likedByMe}
          aria-label={c.likedByMe ? t('ig.unlike') : t('ig.like', { who })}
          title={canLike ? t('ig.doubleTap') : undefined}
          disabled={!canLike}
          onClick={() => onLike(c, !c.likedByMe)}
        >
          <HeartIcon filled={c.likedByMe} size={reply ? 13 : 15} />
        </button>
      )}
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

/** Kedi kartındaki yorumlar (Instagram tarzı): avatar, @ad + metin, kalp, yanıtlar, altta sabit yazma çubuğu. */
const HOUR = 3600_000;
/** Kedinin son durumu (yorum etiketlerinden): son mama ve son "şu an burada", ve tek dokunuşla bildirme. */
function CatStatus({ items, canWrite, busy, onQuick }: { items: Comment[]; canWrite: boolean; busy: boolean; onQuick: (tag: StatusTag) => void }) {
  const t = useT();
  const when = useRelativeTime();
  const last = (tag: StatusTag) => items.filter((c) => c.tags.includes(tag)).reduce<string | null>((m, c) => (!m || c.createdAt > m ? c.createdAt : m), null);
  const fed = last('fed_today');
  const here = last('here_now');
  const fresh = (iso: string | null, h: number) => !!iso && Date.now() - new Date(iso).getTime() < h * HOUR;
  return (
    <div className="cat-status">
      {(fresh(fed, 48) || fresh(here, 24)) && (
        <div className="cat-status-badges">
          {fresh(here, 24) && (
            <span className={`cs-badge cs-here${fresh(here, 2) ? ' live' : ''}`}>
              <span className="cs-dot" aria-hidden="true" /> {t('status.hereAgo', { when: when(here!) })}
            </span>
          )}
          {fresh(fed, 48) && <span className="cs-badge cs-fed">{t('status.fedAgo', { when: when(fed!) })}</span>}
        </div>
      )}
      {canWrite && (
        <div className="cat-status-actions">
          <button type="button" className="chip" disabled={busy} onClick={() => onQuick('fed_today')}>
            {t('status.quickFed')}
          </button>
          <button type="button" className="chip" disabled={busy} onClick={() => onQuick('here_now')}>
            {t('status.quickHere')}
          </button>
        </div>
      )}
    </div>
  );
}

/** compact: haritadaki kedi kartında kısa liste (ilk birkaç yorum + "tümünü gör"). */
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
  const me = session.username ? `@${session.username}` : session.nickname ?? t('comments.you');

  const reload = useCallback(() => store.listComments(catId).then(setItems), [catId]);

  useEffect(() => {
    if (!allowed) return; // eski kuralda kediyi görmeyen yorumları istemez bile
    setItems(null);
    reload().catch((e: Error) => {
      setItems([]);
      setErr(e.message);
    });
    store.commentPhotosEnabled().then(setPhotosOn);
    store.commentSocialEnabled().then(setSocial);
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
      hasReplies={hasReplies}
    />
  );

  return (
    <section className={`${compact ? 'ig-compact' : 'panel'} comments-panel ig`} aria-labelledby={titleId}>
      <div className="comments-title-row">
        <h2 id={titleId}>
          {t('comments.title')} {total > 0 && <span className="ig-count">{total}</span>}
        </h2>
        {social && threads.length > 1 && (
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
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.1-4.2A8.5 8.5 0 1 1 20.5 12z" />
            </svg>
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

      {err && <p className="error small" role="alert">{err}</p>}

      {!allowed ? null : can ? (
        <form onSubmit={submit} className="ig-composer">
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
            <Avatar id={session.userId} name={me} size={32} />
            <div className="ig-input">
              <textarea
                ref={inputRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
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
              <button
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
              </button>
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
            <button className="ig-send" disabled={busy || empty || photoState === 'preparing'} aria-busy={busy} title={busy ? t('cphoto.sending') : undefined}>
              {t('ig.post')}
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
