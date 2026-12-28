// "Çıkartma yap": kediyi fotoğraftan keser, beyaz kenarlı şeffaf çıkartma olarak paylaşır ya da kopyalar.
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type TKey, useT } from '../i18n';
import type { Point } from '../lib/catCut';
import { cutPhoto } from '../lib/catCutRun';
import { loadImage, shareOrDownload } from '../lib/image';
import { isIos } from '../lib/notify';
import { canCopySticker, copySticker, renderSticker } from '../lib/sticker';
import './sticker.css';

type State = { at: 'working' } | { at: 'tap'; hint: TKey } | { at: 'done'; url: string; blob: Blob } | { at: 'error' };

export function StickerMaker({ photoUrl, onClose }: { photoUrl: string; onClose: () => void }) {
  const t = useT();
  const [state, setState] = useState<State>({ at: 'working' });
  const [note, setNote] = useState('');
  const image = useRef<HTMLImageElement | null>(null);
  const run = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  const cut = useCallback(
    async (point?: Point) => {
      const mine = ++run.current;
      const show = (s: State) => mine === run.current && setState(s);
      setNote('');
      show({ at: 'working' });
      try {
        image.current ??= await loadImage(photoUrl);
        const result = await cutPhoto(image.current, point);
        if (!result?.sure) return show({ at: 'tap', hint: point ? 'sticker.failed' : 'sticker.tap' });
        const blob = await renderSticker(image.current, result);
        if (mine === run.current) setState({ at: 'done', blob, url: URL.createObjectURL(blob) });
      } catch {
        show({ at: 'error' });
      }
    },
    [photoUrl],
  );
  useEffect(() => {
    image.current = null;
    void cut();
    return () => {
      run.current++; // kapandıysa geç gelen sonuç yok sayılır
    };
  }, [cut]);

  const url = state.at === 'done' ? state.url : '';
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, [onClose]);

  const tap = (e: MouseEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    void cut([((e.clientX - r.left) / r.width) * el.naturalWidth, ((e.clientY - r.top) / r.height) * el.naturalHeight]);
  };

  const done = state.at === 'done' ? state : null;
  const share = async () => {
    if (done) await shareOrDownload(done.blob, 'keddy-cikartma.png');
  };
  const copy = async () => {
    if (done) setNote(t((await copySticker(done.blob)) ? 'sticker.copied' : 'sticker.copyFailed'));
  };
  // iPhone'da WhatsApp, yapıştırılan şeffaf görseli çıkartma yapar; Paylaş ise düz fotoğraf olarak gönderir.
  const buttons = [
    { key: 'sticker.share' as const, go: share },
    ...(canCopySticker() ? [{ key: 'sticker.copy' as const, go: copy }] : []),
  ];
  if (isIos()) buttons.reverse();

  return createPortal(
    <div className="stk-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="stk" role="dialog" aria-modal="true" aria-label={t('sticker.title')}>
        <div className="stk-top">
          <h2>{t('sticker.title')}</h2>
          <button ref={closeRef} className="iconbtn" onClick={onClose} aria-label={t('common.close')}>×</button>
        </div>
        {done ? (
          <img className="stk-art" src={done.url} alt={t('sticker.title')} width={512} height={512} />
        ) : (
          <div className={`stk-photo ${state.at}`}>
            <img src={photoUrl} alt="" onClick={state.at === 'tap' ? tap : undefined} />
          </div>
        )}
        <div className="stk-text" role="status">
          {state.at === 'working' && <p><strong>{t('sticker.working')}</strong> <span className="muted">{t('sticker.first')}</span></p>}
          {state.at === 'tap' && <p><strong>{t(state.hint)}</strong></p>}
          {state.at === 'error' && <p>{t('sticker.error')}</p>}
          {note && <p><strong>{note}</strong></p>}
        </div>
        {state.at === 'error' && <button className="btn btn-primary" onClick={() => cut()}>{t('sticker.retry')}</button>}
        {done && (
          <>
            <div className="stk-actions">
              {buttons.map((b, i) => (
                <button key={b.key} className={`btn ${i ? 'btn-ghost' : 'btn-primary'}`} onClick={b.go}>{t(b.key)}</button>
              ))}
            </div>
            <button type="button" className="linkbtn small" onClick={() => { setNote(''); setState({ at: 'tap', hint: 'sticker.tapAgain' }); }}>
              {t('sticker.fix')}
            </button>
          </>
        )}
      </div>
    </div>,
    document.querySelector('.app-frame') ?? document.body,
  );
}
