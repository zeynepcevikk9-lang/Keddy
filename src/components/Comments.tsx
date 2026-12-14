import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import { type Comment, STATUS_TAGS, type StatusTag } from '../data/types';
import { LangContext, type TKey, useT } from '../i18n';
import { ACCEPTED_TYPES, CommentPhotoError, prepareCommentPhoto } from '../lib/commentPhoto';
import { CameraIcon } from './Icons';
import './comments.css';

function useRelativeTime() {
  const t = useT();
  const { lang } = useContext(LangContext);
  return (iso: string) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 60_000;
    if (diff < 1) return t('comments.justNow');
    if (diff < 60) return t('comments.minAgo', { n: Math.floor(diff) });
    if (diff < 24 * 60) return t('comments.hourAgo', { n: Math.floor(diff / 60) });
    return new Date(iso).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short', year: diff > 300 * 24 * 60 ? 'numeric' : undefined });
  };
}

function Lightbox({ url, alt, onClose }: { url: string; alt: string; onClose: () => void }) {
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

function CommentItem({ c, mine, onDelete }: { c: Comment; mine: boolean; onDelete: () => Promise<void> }) {
  const t = useT();
  const rel = useRelativeTime();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const who = mine ? t('comments.you') : c.authorNickname ?? '—';
  return (
    <li>
      <div className="comment-head">
        <strong>{who}</strong>
        <time className="muted small" dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString()}>
          {rel(c.createdAt)}
        </time>
      </div>
      {c.tags.length > 0 && (
        <div className="tagrow">
          {c.tags.map((tag) => (
            <span key={tag} className="chip chip-static">{t(`tag.${tag}` as TKey)}</span>
          ))}
        </div>
      )}
      {c.body && <p>{c.body}</p>}
      {c.photoPath && <CommentPhoto path={c.photoPath} who={who} />}
      {mine && (
        <div className="comment-actions">
          {confirm ? (
            <>
              <span className="small">{t('comments.deleteConfirm')}</span>
              <button
                className="linklike danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onDelete().finally(() => setBusy(false));
                }}
              >
                {t('comments.deleteYes')}
              </button>
              <button className="linklike" onClick={() => setConfirm(false)}>{t('comments.cancel')}</button>
            </>
          ) : (
            <button className="linklike muted-link" onClick={() => setConfirm(true)}>{t('comments.delete')}</button>
          )}
        </div>
      )}
    </li>
  );
}

/** Kedi kartındaki yorumlar: durum etiketleri, kısa metin ve isteğe bağlı fotoğraf. */
export function Comments({ catId, hasSeen = true }: { catId: string; hasSeen?: boolean }) {
  const t = useT();
  const { session } = useApp();
  const [items, setItems] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<StatusTag[]>([]);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [photoState, setPhotoState] = useState<'idle' | 'preparing'>('idle');
  const [photosOn, setPhotosOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const can = store.canComment();

  useEffect(() => {
    if (store.mode !== 'supabase' || !hasSeen) return;
    store.listComments(catId).then(setItems).catch((e: Error) => setErr(e.message));
    store.commentPhotosEnabled().then(setPhotosOn);
  }, [catId, hasSeen]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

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

  const toggle = (tag: StatusTag) => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]));
  const empty = !body.trim() && tags.length === 0 && !photo;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (empty || busy) return;
    setBusy(true);
    setErr('');
    try {
      await store.addComment(catId, body, tags, photo);
      setBody('');
      setTags([]);
      clearPhoto();
      setItems(await store.listComments(catId));
    } catch (e2) {
      setErr(t('common.error', { msg: (e2 as Error).message }));
    }
    setBusy(false);
  };

  const remove = async (c: Comment) => {
    try {
      await store.deleteComment(c);
      setItems((cur) => cur.filter((x) => x.id !== c.id));
    } catch (e) {
      setErr(t('common.error', { msg: (e as Error).message }));
    }
  };

  return (
    <section className="panel comments-panel" aria-labelledby="comments-title">
      <div className="comments-title-row">
        <h2 id="comments-title">{t('comments.title')}</h2>
        {items.length > 0 && <span className="muted small">{t('comments.count', { n: items.length })}</span>}
      </div>
      <p className="muted small">{t('comments.onlySeen')}</p>
      {store.mode === 'local' ? (
        <p className="muted">{t('comments.needBackend')}</p>
      ) : !hasSeen ? (
        <p className="muted">{t('comments.seeFirst')}</p>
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
              <div className="textarea-wrap">
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={280}
                  rows={2}
                  placeholder={t('comments.placeholder')}
                  aria-label={t('comments.placeholder')}
                />
                {body.length > 200 && <span className="char-count muted tiny" aria-live="polite">{t('comments.chars', { n: body.length })}</span>}
              </div>
              {preview && (
                <div className="photo-preview">
                  <img src={preview} alt={t('cphoto.preview')} />
                  <button type="button" className="iconbtn photo-remove" onClick={clearPhoto} aria-label={t('cphoto.remove')}>
                    ×
                  </button>
                </div>
              )}
              {photosOn && !preview && <p className="muted tiny">{t('cphoto.rules')}</p>}
              <div className="comment-form-actions">
                {photosOn && !preview && (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      accept={ACCEPTED_TYPES.join(',')}
                      hidden
                      onChange={(e) => onFile(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => fileRef.current?.click()}
                      disabled={photoState === 'preparing' || busy}
                      title={t('cphoto.hint')}
                    >
                      <CameraIcon size={18} /> {photoState === 'preparing' ? t('cphoto.preparing') : t('cphoto.add')}
                    </button>
                  </>
                )}
                <button className="btn btn-primary btn-small" disabled={busy || empty || photoState === 'preparing'}>
                  {busy ? t('cphoto.sending') : t('comments.send')}
                </button>
              </div>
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
                <CommentItem key={c.id} c={c} mine={c.userId === session.userId} onDelete={() => remove(c)} />
              ))}
            </ul>
          )}
        </>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}
