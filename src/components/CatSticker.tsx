// Kedi çıkartması: koleksiyondaki küçük hâli ve kedi sayfasının başındaki büyük hâli (kopyala, paylaş, düzelt).
// Kesim kendiliğinden yapılır (src/lib/stickerBox.ts); yalnızca kullanıcının kendi çektiği fotoğraftan.
import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { photoUrl, usePhoto } from '../AppContext';
import { type TKey, useT } from '../i18n';
import { cutPhoto } from '../lib/catCutRun';
import { loadImage, shareOrDownload } from '../lib/image';
import { isIos } from '../lib/notify';
import { canCopySticker, copySticker, renderSticker } from '../lib/sticker';
import { isSticker, knownSticker, setSticker, type StickerState, watchSticker } from '../lib/stickerBox';
import { CatSilhouette } from './Art';
import './sticker.css';

/** Fotoğrafın çıkartması. `on` false iken (ör. ekranda değilken) beklenir, kesim istenmez. */
function useSticker(path: string | null, on: boolean, first = false): StickerState {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!path || !on) return;
    return watchSticker(path, () => photoUrl(path), () => redraw((n) => n + 1), first);
  }, [path, on, first]);
  return path ? knownSticker(path) : 'none';
}

/** Koleksiyondaki kedi: çıkartması ve adı. Kesilene kadar (ya da kesilemezse) beyaz kenarlı fotoğrafı görünür. */
export function StickerTile({ href, path, name }: { href: string; path: string | null; name: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '300px 0px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  const s = useSticker(path, near);
  const photo = usePhoto(near && !isSticker(s) && s !== 'look' ? path : null, true);
  return (
    <a ref={ref} className="stk-tile" href={href}>
      <span className="stk-pic">
        {isSticker(s) ? (
          <img className="stk-img" src={s.url} alt="" width={512} height={512} />
        ) : photo ? (
          <span className={`stk-plain${s === 'cut' ? ' working' : ''}`} style={{ backgroundImage: `url(${photo})` }} />
        ) : (
          !path && <CatSilhouette size={56} body="#CFC3B4" />
        )}
      </span>
      <span className="stk-name">{name}</span>
    </a>
  );
}

/** Kedi sayfasının başı: büyük çıkartma, Kopyala ve Paylaş. Kedi seçilemediyse fotoğrafta dokunarak kesilir. */
export function StickerPanel({ path, name }: { path: string; name: string }) {
  const t = useT();
  const s = useSticker(path, true, true);
  const url = usePhoto(path);
  const [fix, setFix] = useState<'off' | 'tap' | 'working' | 'failed' | 'error'>('off');
  const [note, setNote] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (retry) return watchSticker(path, () => photoUrl(path), () => {}, true);
  }, [retry, path]);

  const tap = async (e: MouseEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const at: [number, number] = [((e.clientX - r.left) / r.width) * el.naturalWidth, ((e.clientY - r.top) / r.height) * el.naturalHeight];
    setFix('working');
    try {
      const img = await loadImage(url);
      const cut = await cutPhoto(img, at);
      if (!cut) return setFix('failed');
      await setSticker(path, await renderSticker(img, cut));
      setFix('off');
    } catch {
      setFix('error');
    }
  };

  const done = isSticker(s) && fix === 'off' ? s : null;
  const working = fix === 'working' || (fix === 'off' && (s === 'cut' || s === 'look'));
  const canTap = !working && !done && (fix !== 'off' || s === 'none');
  const text: TKey | null = done
    ? null
    : fix === 'working' || (fix === 'off' && s === 'cut')
      ? 'sticker.working'
      : fix === 'failed'
        ? 'sticker.failed'
        : fix === 'error' || s === 'fail'
          ? 'sticker.error'
          : fix === 'tap'
            ? 'sticker.tapAgain'
            : s === 'none'
              ? 'sticker.tap'
              : null;

  // iPhone'da WhatsApp, yapıştırılan şeffaf görseli çıkartma yapar; Paylaş ise düz fotoğraf olarak gönderir.
  const buttons = [
    { key: 'sticker.share' as const, go: async (b: Blob) => void (await shareOrDownload(b, 'keddy-cikartma.png')) },
    ...(canCopySticker() ? [{ key: 'sticker.copy' as const, go: async (b: Blob) => setNote(t((await copySticker(b)) ? 'sticker.copied' : 'sticker.copyFailed')) }] : []),
  ];
  if (isIos()) buttons.reverse();

  return (
    <section className="stk" aria-label={t('sticker.title')}>
      <div className="stk-stage">
        {done ? (
          <img key={done.url} className="stk-img stk-pop" src={done.url} alt={t('sticker.alt', { name })} width={512} height={512} />
        ) : (
          url && (
            <span className={`stk-photo${working ? ' working' : ''}`}>
              <img src={url} alt="" className={canTap ? 'can-tap' : undefined} onClick={canTap ? tap : undefined} />
            </span>
          )
        )}
      </div>
      {(text || note) && <p className="stk-text" role="status">{text ? t(text) : note}</p>}
      {done && (
        <>
          <div className="stk-actions">
            {buttons.map((b, i) => (
              <button key={b.key} className={`btn ${i ? 'btn-ghost' : 'btn-primary'}`} onClick={() => b.go(done.blob)}>{t(b.key)}</button>
            ))}
          </div>
          <button type="button" className="linkbtn small" onClick={() => { setNote(''); setFix('tap'); }}>{t('sticker.fix')}</button>
        </>
      )}
      {!done && fix === 'off' && s === 'fail' && <button className="btn btn-ghost btn-small" onClick={() => setRetry((n) => n + 1)}>{t('sticker.retry')}</button>}
      {fix === 'tap' && isSticker(s) && <button type="button" className="linkbtn small" onClick={() => setFix('off')}>{t('sticker.keep')}</button>}
    </section>
  );
}
