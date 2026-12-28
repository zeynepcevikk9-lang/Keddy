import { useEffect, useState, useSyncExternalStore } from 'react';
import { useApp } from '../AppContext';
import { type TKey, useT } from '../i18n';
import { canOverride, recordOverride } from '../lib/catOverride';
import { outboxItems, patchPending, type Pending, removePending, subscribeOutbox } from '../lib/outbox';
import './pwa.css';

export const usePending = () => useSyncExternalStore(subscribeOutbox, outboxItems, outboxItems);

function Row({ p }: { p: Pending }) {
  const t = useT();
  const { sendPending } = useApp();
  const [url, setUrl] = useState('');
  const [sure, setSure] = useState(false);
  const [limit, setLimit] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([p.photo], { type: 'image/jpeg' }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [p.photo]);
  const noCat = p.problem === 'notcat' || p.problem === 'unsure';
  const status = limit ? t('catCheck.limit') : noCat ? t('outbox.notcat') : p.problem ? t(`rule.${p.problem}` as TKey) : t('outbox.waiting');
  // Kamera ekranındaki kuralın aynısı: "kedi yok" denen fotoğraf günde sınırlı onaylanır, galeride gizli başlar.
  const itsCat = async () => {
    if (p.problem === 'notcat') {
      if (!canOverride()) return setLimit(true);
      recordOverride();
    }
    await patchPending(p.id, { problem: null, unchecked: false, galleryHidden: true });
    sendPending();
  };
  return (
    <li className="outbox-row">
      <span className="outbox-photo" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <span className="grow">
        <strong>{p.name}</strong>
        <span className="muted small">{status}</span>
        {noCat && !limit && (
          <button className="linkbtn" onClick={() => void itsCat()}>{t('outbox.itsCat')}</button>
        )}
      </span>
      <button className="linkbtn" onClick={() => (sure ? void removePending(p.id) : setSure(true))} onBlur={() => setSure(false)}>
        {t(sure ? 'outbox.deleteSure' : 'outbox.delete')}
      </button>
    </li>
  );
}

/** Koleksiyonun üstünde, yalnızca bekleyen kedi varken görünür. */
export function OutboxPanel() {
  const t = useT();
  const { guest } = useApp();
  const pending = usePending();
  if (pending.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="outbox-title">
      <h2 id="outbox-title">{t('outbox.title')}</h2>
      <ul className="outbox-list">
        {pending.map((p) => (
          <Row key={p.id} p={p} />
        ))}
      </ul>
      <p className="muted small">{t(guest ? 'outbox.guest' : 'outbox.hint')}</p>
    </section>
  );
}
