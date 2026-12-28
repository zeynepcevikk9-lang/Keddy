import { useMemo, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import { renderAtlasCard } from '../lib/atlasCard';
import { atlasFound, type AtlasSlot, catAtlas, seldomSeen, untagged } from '../lib/catAtlas';
import { shareOrDownload } from '../lib/image';
import { CatSilhouette } from './Art';
import { useFmtDate } from './Postcard';
import './atlas.css';

function Slot({ s, open, onOpen }: { s: AtlasSlot; open: boolean; onOpen: () => void }) {
  const t = useT();
  const url = usePhoto(s.photoPath, true);
  const found = s.mine > 0;
  const name = t(`coat.${s.coat}` as TKey);
  return (
    <button type="button" className={`at-slot${found ? ' on' : ''}${open ? ' open' : ''}`} aria-expanded={open} onClick={onOpen}>
      <span className="at-pic" style={url ? { backgroundImage: `url(${url})` } : undefined}>
        {!url && <CatSilhouette size={40} body={found ? '#A39585' : '#CFC3B4'} bg="#EBE3D6" />}
        {s.mine > 1 && <span className="at-n" aria-hidden="true">×{s.mine}</span>}
      </span>
      <span className="at-name">{name}</span>
      {!found && <span className="sr-only">, {t('atlas.unknown')}</span>}
    </button>
  );
}

/** Koleksiyonun başındaki dokuz boşluk: tanıdığın renkler fotoğrafla, diğerleri siluetle. */
export function Atlas() {
  const t = useT();
  const { cats, sightings } = useApp();
  const fmtDate = useFmtDate();
  const slots = useMemo(() => catAtlas(cats, sightings), [cats, sightings]);
  const missing = useMemo(() => untagged(cats, sightings)[0], [cats, sightings]);
  const [openCoat, setOpenCoat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const found = atlasFound(slots);
  const cur = slots.find((s) => s.coat === openCoat);

  const share = async () => {
    setBusy(true);
    setErr('');
    try {
      const pics = await Promise.all(slots.map((s) => (s.photoPath ? store.photoUrl(s.photoPath, true).catch(() => null) : null)));
      const line = t('atlas.shareLine', { n: found, total: slots.length });
      const blob = await renderAtlasCard({
        title: t('atlas.title'),
        line,
        footer: 'Keddy · İstanbul',
        slots: slots.map((s, i) => ({ name: t(`coat.${s.coat}` as TKey), found: s.mine > 0, photoUrl: pics[i] })),
      });
      await shareOrDownload(blob, 'keddy-kedi-atlasi.png', `${line} · Keddy`);
    } catch (e) {
      setErr(t('common.error', { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="tasks-card atlas">
      <div className="passport-head">
        <h2>{t('atlas.title')}</h2>
        <span className="chip chip-static chip-count-lg">{found}/{slots.length}</span>
      </div>
      <p className="muted small">{t(found === slots.length ? 'atlas.done' : 'atlas.intro')}</p>
      <div className="at-grid">
        {slots.map((s) => (
          <Slot key={s.coat} s={s} open={s.coat === openCoat} onOpen={() => setOpenCoat(s.coat === openCoat ? null : s.coat)} />
        ))}
      </div>
      {cur && (
        <div className="at-note" aria-live="polite">
          <strong>
            {t(`coat.${cur.coat}` as TKey)}
            {seldomSeen(cur.coat, cats) && <span className="at-seldom">{t('atlas.seldom')}</span>}
          </strong>
          <p>{t(`atlas.fact.${cur.coat}` as TKey)}</p>
          <p className="muted small">
            {cur.firstCat ? (
              <>
                {t('atlas.count', { n: cur.mine })} · <a href={`#/cat/${cur.firstCat.id}`}>{t('atlas.first', { name: cur.firstCat.name, date: fmtDate(cur.firstAt!) })}</a>
              </>
            ) : cur.areas.length ? (
              t('atlas.where', { areas: cur.areas.join(', ') })
            ) : (
              t('atlas.nowhere')
            )}
          </p>
        </div>
      )}
      {(missing || found > 0) && (
        <div className="at-foot">
          {missing ? <a className="linkbtn small" href={`#/cat/${missing.id}`}>{t('atlas.untagged', { name: missing.name })}</a> : <span />}
          {found > 0 && <button type="button" className="linkbtn small" onClick={share} disabled={busy}>{t('atlas.share')}</button>}
        </div>
      )}
      {err && <p className="error small">{err}</p>}
    </section>
  );
}
