import { useEffect, useState } from 'react';
import { navigate, useApp } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { forgetWorn } from '../lib/accessories';
import { isNetworkError } from '../lib/net';
import { removePending } from '../lib/outbox';
import { forgetSticker } from '../lib/stickerBox';
import { useRuleMessage } from './Matching';
import './matching.css';

/** Kedi sayfasının en altı: ilk ekleyen kedisini tek dokunuşla siler (zeynep: ikinci onay yok). */
export function DeleteCat({ cat, name }: { cat: Cat; name: string }) {
  const t = useT();
  const ruleMsg = useRuleMessage();
  const { sightings, refresh, needAccount, toast } = useApp();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    void store.catDeleteEnabled().then((on) => alive && setEnabled(on));
    return () => {
      alive = false;
    };
  }, []);
  if (!enabled) return null;

  const remove = async () => {
    if (busy || needAccount()) return;
    setBusy(true);
    setErr('');
    try {
      const res = await store.deleteCat(cat.id);
      // Bu telefondaki izler: süsler, çıkartmalar ve (yanıtı kaybolmuş bir yüklemeden kalan) bekleyen kayıt.
      forgetWorn(cat.id);
      for (const s of sightings) if (s.catId === cat.id && s.photoPath) void forgetSticker(s.photoPath);
      await removePending(cat.id).catch(() => {});
      await refresh().catch(() => {});
      toast(t(`catDelete.${res}`, { name }));
      navigate('/collection');
    } catch (e) {
      setErr(isNetworkError(e) ? t('catDelete.offline') : ruleMsg(e));
      setBusy(false);
    }
  };

  return (
    <div className="cat-delete">
      <button type="button" className="linkbtn muted" onClick={remove} disabled={busy}>
        {busy ? t('catDelete.busy') : t('catDelete.button', { name })}
      </button>
      {err && <p className="error small" role="alert">{err}</p>}
    </div>
  );
}
