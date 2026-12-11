import { useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette, PawIcon } from '../components/Art';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { distanceMeters, getCurrentPosition, type LatLng, MATCH_RADIUS_M, snapToCell } from '../lib/geo';
import { resizePhoto } from '../lib/image';

function Candidate({ cat, onPick, label }: { cat: Cat; onPick: () => void; label: string }) {
  const url = usePhoto(cat.photoPath);
  return (
    <li className="candidate">
      <div className="candidate-photo" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <div className="grow">
        <div className="cat-title small-title">{cat.name}</div>
        <div className="muted small">{cat.area}</div>
      </div>
      <button className="btn btn-small btn-primary" onClick={onPick}>
        {label}
      </button>
    </li>
  );
}

export function CatchScreen() {
  const t = useT();
  const { cats, refresh, sightings } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [pos, setPos] = useState<LatLng | null>(null);
  const [locState, setLocState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [mode, setMode] = useState<'match' | 'new'>('match');
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const locate = () => {
    setLocState('loading');
    getCurrentPosition()
      .then((p) => {
        setPos(p);
        setLocState('idle');
      })
      .catch(() => setLocState('error'));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr('');
    try {
      const small = await resizePhoto(f);
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
      if (!pos) locate();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const nearby = useMemo(() => {
    if (!pos) return [];
    const p = snapToCell(pos);
    return cats
      .map((c) => ({ c, d: distanceMeters(p, c) }))
      .filter((x) => x.d <= MATCH_RADIUS_M)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5)
      .map((x) => x.c);
  }, [cats, pos]);

  useEffect(() => {
    if (pos && nearby.length === 0) setMode('new');
  }, [pos, nearby.length]);

  // Fotoğraf ve konum hazır olunca isim/eşleştirme paneline kaydır.
  useEffect(() => {
    if (photo && pos)
      setTimeout(() => document.querySelector('.catch-screen .panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [photo, pos, mode]);

  // semt önerisi: en yakın kedinin semti
  useEffect(() => {
    if (!area && nearby[0]?.area) setArea(nearby[0].area);
  }, [nearby, area]);

  const pick = async (cat: Cat) => {
    if (!photo || !pos) return;
    setBusy(true);
    setErr('');
    try {
      const already = sightings.some((s) => s.catId === cat.id);
      await store.addSighting({ catId: cat.id, lat: pos.lat, lng: pos.lng, photo });
      await refresh();
      navigate(`/cat/${cat.id}/${already ? 'again' : 'new'}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || !pos || !name.trim() || !area.trim()) return;
    setBusy(true);
    setErr('');
    try {
      const { cat } = await store.createCat({ name, area, lat: pos.lat, lng: pos.lng, photo });
      await refresh();
      navigate(`/cat/${cat.id}/new`);
    } catch (e2) {
      setErr((e2 as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="catch-screen">
      <div className="catch-glow" aria-hidden="true" />
      <div className="catch-top">
        <button className="roundbtn" onClick={() => (history.length > 1 ? history.back() : navigate('/map'))} aria-label={t('catch.close')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <span className="chip chip-static">{t('catch.flashOff')}</span>
      </div>
      <p className="catch-rule" role="note">{t('catch.rules')}</p>

      <div className={`viewfinder ${preview ? 'has-photo' : ''}`} style={preview ? { backgroundImage: `url(${preview})` } : undefined}>
        <span className="corner tl" />
        <span className="corner tr" />
        <span className="corner bl" />
        <span className="corner br" />
        {!preview && (
          <div className="vf-cat">
            <CatSilhouette size={150} />
          </div>
        )}
      </div>
      {!photo && <p className="catch-hint">{t('catch.hint')}</p>}

      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="shutter-row">
        <button className="sidebtn" onClick={() => galleryRef.current?.click()} aria-label={t('catch.gallery')} title={t('catch.gallery')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M4 17l5-4 4 3 3-2 4 3" /></svg>
        </button>
        <button className="shutter" onClick={() => fileRef.current?.click()} aria-label={photo ? t('catch.retake') : t('catch.shutter')}>
          <span />
        </button>
        <span className="sidebtn ghost" aria-hidden="true" />
      </div>
      <p className="muted tiny center">{t('catch.ownPhoto')}</p>

      {photo && locState === 'loading' && <p className="muted">{t('catch.locating')}</p>}
      {photo && locState === 'error' && (
        <div className="panel">
          <p>{t('catch.locationNeeded')}</p>
          <button className="btn btn-ghost" onClick={locate}>{t('catch.locationRetry')}</button>
        </div>
      )}

      {photo && pos && mode === 'match' && nearby.length > 0 && (
        <div className="panel">
          <h2>{t('catch.isThis')}</h2>
          <p className="muted small">{t('catch.isThisHint')}</p>
          <ul className="candidates">
            {nearby.map((c) => (
              <Candidate key={c.id} cat={c} onPick={() => !busy && pick(c)} label={t('catch.thisOne')} />
            ))}
          </ul>
          <button className="btn btn-ghost" onClick={() => setMode('new')} disabled={busy}>
            {t('catch.newCat')}
          </button>
        </div>
      )}

      {photo && pos && mode === 'new' && (
        <form className="panel" onSubmit={create}>
          <div className="name-hero">
            <PawIcon />
            <div>
              <h2>{t('catch.nameTitle')}</h2>
              <p className="muted small">{t('catch.nameBody')}</p>
            </div>
          </div>
          <label className="field">
            <span>{t('catch.name')}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('catch.namePh')} maxLength={40} required />
          </label>
          <label className="field">
            <span>{t('catch.area')}</span>
            <input value={area} onChange={(e) => setArea(e.target.value)} placeholder={t('catch.areaPh')} maxLength={40} required />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy || !name.trim() || !area.trim()}>
            {busy ? t('catch.saving') : t('catch.save')}
          </button>
        </form>
      )}
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}
