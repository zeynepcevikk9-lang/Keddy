import { useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette, PawIcon } from '../components/Art';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { type TKey, useT } from '../i18n';
import { nameProblem } from '../lib/catNames';
import { approxDistance, getCurrentPosition, inIstanbul, type LatLng, type LocationErrorKind, locationErrorKind, locationMessageKey, locationPermission, MATCH_RADIUS_M, snapToCell } from '../lib/geo';
import { LocationPicker } from '../components/LocationPicker';
import { framePhoto, resizePhoto } from '../lib/image';
import { feelShutter, primeSound } from '../lib/feel';
import { isCalm } from '../lib/motion';
import { isNetworkError, isOffline, withTimeout } from '../lib/net';
import { addToOutbox, OUTBOX_MAX, OutboxFullError } from '../lib/outbox';
import { useOnline } from '../components/OfflineBanner';
import { usePending } from '../components/Outbox';
import { checkCatPhoto, loadCatCheck, warmUpCatCheck } from '../lib/catCheck';
import { canOverride, recordOverride } from '../lib/catOverride';
import { type Candidate as Cand, type Coat, cooldownLeft, rankCandidates } from '../lib/matching';
import { CoatBadge, CoatPicker, useRuleMessage } from '../components/Matching';
import { loadCatCutter } from '../lib/catCutRun';
import { areaIsAddress } from '../lib/textFilter';
import { stopForCat } from '../lib/passport';
import { districtFor } from '../data/istanbulDistricts';

const SHOW_FIRST = 5;
const SHOW_MAX = 20;
/** Kayıt bu sürede bitmezse kedi telefonda saklanır, arkadan yüklenir. */
const SEND_WAIT_MS = 20_000;
/** Çekimden sonra kamera bu kadar açık kalır: "Yeniden çek" beklemeden çalışır, sonra pil için kapanır. */
const CAMERA_HOLD_MS = 20_000;
/** Vizör açıkken alınan konum bundan eskiyse deklanşörde yeniden alınır. */
const FIX_FRESH_MS = 60_000;
const RULES_SEEN_KEY = 'keddy.cameraRules';

function Candidate({ c, onPick, label }: { c: Cand<Cat>; onPick: () => void; label: string }) {
  const t = useT();
  const { cat } = c;
  const url = usePhoto(cat.photoPath, true);
  return (
    <li className="candidate">
      <div className="candidate-photo" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <div className="grow">
        <div className="cat-title small-title">{cat.name}</div>
        <div className="muted small">{[cat.area, approxDistance(c.distance) ?? t('map.near')].filter(Boolean).join(' · ')}</div>
        <div className="candidate-tags">
          {cat.coat && <CoatBadge coat={cat.coat} />}
          {c.mine && <span className="mini-tag">{t('match.yours')}</span>}
        </div>
      </div>
      <button className="btn btn-small btn-primary" onClick={onPick}>
        {label}
      </button>
    </li>
  );
}

export function CatchScreen() {
  const t = useT();
  const { cats, refresh, sightings, session, toast } = useApp();
  const online = useOnline();
  const pending = usePending();
  // Her fotoğrafın kaydı baştan bir kimlik alır: yarıda kalıp yeniden denenen kayıt iki kez oluşmaz.
  const keyRef = useRef('');
  // Fotoğraf yalnızca kameradan: canlı vizör (getUserMedia). Galeriden seçme yok (başkasının
  // fotoğrafıyla kart toplanmasın). Tarayıcı canlı kamerayı desteklemiyorsa telefonun kamera
  // uygulaması açılır (capture), o da galeri sunmaz.
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<'starting' | 'live' | 'denied' | 'nocam' | 'native'>('starting');
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [pos, setPos] = useState<LatLng | null>(null);
  const [locState, setLocState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [locErr, setLocErr] = useState<LocationErrorKind | 'outside'>('unavailable');
  const [manual, setManual] = useState(false);
  const [picking, setPicking] = useState(false);
  const manualRef = useRef(false);
  const fixAt = useRef(0);
  const [mode, setMode] = useState<'match' | 'new'>('match');
  const [name, setName] = useState('');
  // Uygunsuz isim süzgeci (sunucu da aynısını uygular, 0016_cat_renames.sql).
  const nameIssue = name.trim() ? nameProblem(name, 40) : null;
  const [area, setArea] = useState('');
  const areaIssue = areaIsAddress(area);
  const [flash, setFlash] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [coat, setCoat] = useState<Coat | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [cooldown, setCooldown] = useState<{ cat: Cat; min: number } | null>(null);
  const ruleMsg = useRuleMessage();
  // Cihazdaki kedi kontrolü. Kedi bulunamazsa yeniden çekmeye yönlendirilir; kullanıcı ancak ayrı bir
  // onay adımıyla (günde sınırlı) devam edebilir. Emin olunamazsa tek dokunuşla onaylanabilir.
  const [catCheck, setCatCheck] = useState<'idle' | 'checking' | 'ok' | 'unsure' | 'notcat' | 'confirm' | 'override' | 'skipped'>('idle');
  const [confirmed, setConfirmed] = useState(false);
  const [overrideOk, setOverrideOk] = useState(true);
  // Uyarı fotoğrafın altında, ekranın dışında kalabiliyor: çıkınca görünür yere kaydır.
  const warnRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (catCheck === 'unsure' || catCheck === 'notcat' || catCheck === 'confirm')
      warnRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [catCheck]);
  const checkRun = useRef(0);
  const retakeInPanel = catCheck === 'unsure' || catCheck === 'notcat' || catCheck === 'confirm';
  const catReady = catCheck === 'ok' || catCheck === 'override' || catCheck === 'skipped';

  // Kedi kaydedilirken çıkartma modelleri insin: kedi sayfası açılınca kesim hemen başlasın.
  useEffect(() => {
    if (catReady) loadCatCutter().catch(() => {});
  }, [catReady]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  // Konum, fotoğraf düğmesine basılınca (kullanıcı hareketiyle) istenir: iOS izni ancak böyle sorar
  // ve fotoğraf çekilirken konum da hazırlanır.
  const locate = () => {
    if (locState === 'loading') return;
    setLocState('loading');
    getCurrentPosition()
      .then((p) => {
        // Kullanıcı bu arada yeri haritada işaretlediyse geç gelen GPS onu ezmesin.
        if (manualRef.current) return;
        // Sunucu İstanbul dışı konumu reddeder: kaydederken anlamsız bir hata yerine şimdi söyleyip
        // haritada işaretlemeyi önerelim.
        if (!inIstanbul(p)) {
          setLocErr('outside');
          setLocState('error');
          return;
        }
        fixAt.current = Date.now();
        setPos(p);
        setManual(false);
        setLocState('idle');
      })
      .catch((e) => {
        if (manualRef.current) return;
        setLocErr(locationErrorKind(e));
        setLocState('error');
      });
  };
  const ensureLocation = () => {
    const stale = !manual && Date.now() - fixAt.current > FIX_FRESH_MS;
    if ((!pos || stale) && locState !== 'loading') locate();
  };

  // Kurallar yalnızca kamera ilk kez açıldığında, vizörün altında görünür.
  const [firstTime] = useState(() => {
    try {
      return !localStorage.getItem(RULES_SEEN_KEY);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (cam !== 'live' && cam !== 'native') return;
    try {
      localStorage.setItem(RULES_SEEN_KEY, '1');
    } catch {
      // depolama yoksa not bir dahaki açılışta da görünmez, sorun değil
    }
  }, [cam]);

  const holdTimer = useRef<number>();
  // Kamera açılırken ekrandan çıkılırsa geç gelen görüntü kapatılır (yoksa kamera açık kalıyordu).
  const camRun = useRef(0);
  const stopCamera = () => {
    camRun.current++;
    window.clearTimeout(holdTimer.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };
  const startCamera = async () => {
    stopCamera();
    const run = camRun.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      // eski tarayıcı: dokunmatik cihazda telefonun kamera uygulaması, yoksa açıklama
      setCam(matchMedia('(pointer: coarse)').matches ? 'native' : 'nocam');
      return;
    }
    setCam('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 } }, audio: false });
      if (run !== camRun.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      if (run !== camRun.current) return;
      setCam('live');
    } catch (e) {
      if (run !== camRun.current) return;
      const n = (e as DOMException).name;
      setCam(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'nocam');
    }
  };
  useEffect(() => {
    startCamera();
    loadCatCheck(); // model kamera açılırken arka planda insin
    // Konum izni zaten verildiyse vizör açılırken alınır; izin sorusu yine ancak deklanşörde çıkar.
    let alive = true;
    void locationPermission().then((s) => alive && s === 'granted' && locate());
    return () => {
      alive = false;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kamera açıldıktan sonra: ikisi aynı anda olunca vizörün açılması gecikir.
  useEffect(() => {
    if (cam === 'starting') return;
    const id = window.setTimeout(warmUpCatCheck, 400);
    return () => window.clearTimeout(id);
  }, [cam]);

  /** "Yeniden çek": kamera hâlâ açıksa aynı görüntü sürer, kapandıysa yeniden açılır. */
  const resumeCamera = () => {
    const v = videoRef.current;
    const track = streamRef.current?.getVideoTracks()[0];
    if (!v || !track || track.readyState !== 'live' || track.muted) return void startCamera();
    window.clearTimeout(holdTimer.current);
    v.play().catch(() => startCamera());
  };

  /** Vizördeki kareyi fotoğraf yapar. */
  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || v.paused) return;
    feelShutter();
    if (!isCalm()) setFlash((n) => n + 1);
    try {
      const shot = framePhoto(v);
      v.pause(); // çekilen kare ekranda donar
      window.clearTimeout(holdTimer.current);
      holdTimer.current = window.setTimeout(stopCamera, CAMERA_HOLD_MS);
      acceptPhoto(await shot);
    } catch (e) {
      setErr((e as Error).message);
      startCamera();
    }
  };
  const shutter = () => {
    primeSound();
    ensureLocation();
    if (photo) {
      // yeniden çek
      checkRun.current++;
      setCatCheck('idle');
      setPhoto(null);
      setPreview('');
      resumeCamera();
    } else if (cam === 'live') snap();
    else if (cam === 'native') fileRef.current?.click();
    else startCamera();
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr('');
    try {
      acceptPhoto(await resizePhoto(f));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const acceptPhoto = (small: Blob) => {
    setErr('');
    setPhoto(small);
    keyRef.current = crypto.randomUUID();
    setPreview(URL.createObjectURL(small));
    const run = ++checkRun.current;
    setConfirmed(false);
    setCatCheck('checking');
    checkCatPhoto(small)
      .catch(() => null)
      .then((r) => {
        if (run !== checkRun.current) return; // bu arada yeni fotoğraf çekildi
        setCatCheck(r === null ? 'skipped' : r.verdict === 'cat' ? 'ok' : r.verdict);
      });
  };

  const waiting = useMemo(() => pending.filter((p) => p.catId).map((p) => ({ catId: p.catId!, createdAt: new Date(p.at).toISOString() })), [pending]);
  const seen = useMemo(() => new Set(sightings.map((s) => s.catId)), [sightings]);
  // Uygulamadaki liste son 2000 kediyle sınırlı; yakındaki bütün kediler ayrıca sunucudan alınır.
  const [around, setAround] = useState<Cat[]>([]);
  useEffect(() => {
    if (!pos) return;
    let alive = true;
    store.nearbyCats(snapToCell(pos), MATCH_RADIUS_M).then((r) => alive && setAround(r), () => {});
    return () => {
      alive = false;
    };
  }, [pos]);
  const pool = useMemo(() => {
    const byId = new Map(cats.map((c) => [c.id, c]));
    for (const c of around) if (!byId.has(c.id)) byId.set(c.id, c);
    return [...byId.values()];
  }, [cats, around]);
  // Yakındaki bütün kediler (renkten bağımsız): hiç yoksa doğrudan "yeni kedi" formu açılır.
  const anyNearby = useMemo(() => (pos ? rankCandidates(pool, pos, { seen }) : []), [pool, pos, seen]);
  const ranked = useMemo(
    () => (pos ? rankCandidates(pool, pos, { coat, seen, includeDifferent: showOther }) : []),
    [pool, pos, coat, seen, showOther],
  );
  const shown = ranked.slice(0, showAll ? SHOW_MAX : SHOW_FIRST);
  const hiddenByCoat = coat ? anyNearby.filter((x) => x.cat.coat && x.cat.coat !== coat).length : 0;
  const nearby = anyNearby.map((x) => x.cat);

  useEffect(() => {
    if (pos && anyNearby.length === 0) setMode('new');
  }, [pos, anyNearby.length]);

  // Fotoğraf ve konum hazır olunca isim/eşleştirme paneline kaydır; "Yeniden çek" düğmesi de
  // ekranın üstünde kalsın ki fotoğrafı beğenmeyen yukarı kaydırmadan yeniden çekebilsin.
  useEffect(() => {
    if (photo && pos && catReady)
      setTimeout(() => document.querySelector('.catch-screen .shutter-row')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [photo, pos, mode, catReady]);

  useEffect(() => {
    if (photo && locState === 'error')
      setTimeout(() => document.querySelector('.catch-screen .panel-warn')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  }, [photo, locState]);

  // semt önerisi: en yakın kedinin semti; yakında kedi yoksa yakındaki pasaport durağı, o da yoksa ilçe
  useEffect(() => {
    if (area) return;
    if (nearby[0]?.area) setArea(nearby[0].area);
    else if (pos) setArea(stopForCat({ area: '', lat: pos.lat, lng: pos.lng })?.name ?? districtFor(pos).name);
  }, [nearby, area, pos]);

  /** Bağlantı yoksa (ya da istek ulaşamadıysa) kedi telefonda saklanır; bağlantı gelince App yükler. */
  const save = async (send: () => Promise<unknown>, cat: Cat | null): Promise<'sent' | 'queued'> => {
    const canQueue = store.mode === 'supabase';
    if (!canQueue || !isOffline()) {
      try {
        await (canQueue ? withTimeout(send(), SEND_WAIT_MS) : send());
        return 'sent';
      } catch (e) {
        if (!canQueue || !isNetworkError(e)) throw e;
      }
    }
    try {
      await addToOutbox({
        id: keyRef.current,
        userId: session.userId,
        catId: cat?.id ?? null,
        name: cat?.name ?? name.trim(),
        area: cat?.area ?? area.trim(),
        lat: pos!.lat,
        lng: pos!.lng,
        photo: photo!,
        coat: cat ? null : coat,
        moment: null,
        galleryHidden: catCheck === 'override',
        unchecked: catCheck === 'skipped',
      });
    } catch (e) {
      throw new Error(t(e instanceof OutboxFullError ? 'outbox.full' : 'outbox.failed', { n: OUTBOX_MAX }));
    }
    toast(t('outbox.saved', { name: cat?.name ?? name.trim() }));
    navigate('/collection');
    return 'queued';
  };

  const pick = async (cat: Cat) => {
    if (!photo || !pos || !catReady) return;
    primeSound();
    setErr('');
    // Aynı kediyi 30 dakika içinde tekrar saymak seviye/görev puanı getirmez (sunucu da reddeder).
    const left = cooldownLeft([...sightings, ...waiting], cat.id);
    if (left > 0) {
      setCooldown({ cat, min: Math.ceil(left / 60000) });
      return;
    }
    setBusy(true);
    try {
      const already = sightings.some((s) => s.catId === cat.id);
      const how = await save(() => store.addSighting({ key: keyRef.current, catId: cat.id, lat: pos.lat, lng: pos.lng, photo, galleryHidden: catCheck === 'override' }), cat);
      if (how === 'queued') return;
      await refresh();
      navigate(`/cat/${cat.id}/${already ? 'again' : 'new'}`);
    } catch (e) {
      setErr(ruleMsg(e));
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || !pos || !catReady || !name.trim() || !area.trim() || nameIssue || areaIssue) return;
    primeSound();
    setBusy(true);
    setErr('');
    try {
      const key = keyRef.current;
      let catId = '';
      const how = await save(async () => (catId = (await store.createCat({ key, name, area, lat: pos.lat, lng: pos.lng, photo, coat, galleryHidden: catCheck === 'override' })).cat.id), null);
      if (how === 'queued') return;
      await refresh();
      navigate(`/cat/${catId}/new`);
    } catch (e2) {
      setErr(ruleMsg(e2));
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
      </div>

      <div className={`viewfinder ${preview ? 'has-photo' : ''}`} style={preview ? { backgroundImage: `url(${preview})` } : undefined}>
        {flash > 0 && <span key={flash} className="vf-flash" aria-hidden="true" />}
        {preview && catCheck === 'checking' && (
          <p className="vf-checking" role="status">
            <span className="spinner" aria-hidden="true" /> {t('catCheck.checking')}
          </p>
        )}
        <video ref={videoRef} className="vf-video" playsInline muted autoPlay hidden={!!preview || cam !== 'live'} />
        {!preview && cam !== 'live' && (
          <>
            {cam === 'starting' || cam === 'native' ? (
              <div className="vf-cat">
                <CatSilhouette size={150} />
                {cam === 'starting' && <p role="status">{t('cam.starting')}</p>}
              </div>
            ) : (
              <div className="vf-msg" role="alert">
                <strong>{t(cam === 'denied' ? 'cam.deniedTitle' : 'cam.noneTitle')}</strong>
                <p className="small">{t(cam === 'denied' ? 'cam.denied' : 'cam.none')}</p>
                <button className="btn btn-primary btn-small" onClick={startCamera}>{t('cam.retry')}</button>
              </div>
            )}
          </>
        )}
        {firstTime && !photo && cam !== 'denied' && cam !== 'nocam' && <p className="vf-note" role="note">{t('catch.rules')}</p>}
      </div>
      {!photo && !online && <p className="catch-hint">{t('offline.banner')}</p>}

      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      {!photo ? (
        <div className="shutter-row">
          <button className="shutter" onClick={shutter} disabled={cam === 'denied' || cam === 'nocam'} aria-label={t('catch.shutter')}>
            <span />
          </button>
        </div>
      ) : (
        // Kedi kontrolü uyarılarında aynı düğme zaten var; iki kez görünmesin.
        !retakeInPanel && (
          <div className="shutter-row">
            <button className="btn btn-ghost" onClick={shutter} disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></svg>
              {t('catch.retake')}
            </button>
          </div>
        )
      )}
      {photo && catReady && <p className="muted tiny center">{catCheck === 'override' ? t('catch.galleryOverride') : t('catch.galleryNote')}</p>}

      {photo && !pos && locState === 'loading' && (
        <p className="loc-status" role="status">
          <span className="spinner" aria-hidden="true" /> {t('catch.locating')}
          <button className="linkbtn" onClick={() => setPicking(true)}>{t('loc.pickOnMap')}</button>
        </p>
      )}
      {photo && !pos && locState === 'error' && (
        <div className="panel panel-warn" role="alert">
          <p><strong>{t('catch.locationNeeded')}</strong></p>
          <p className="small muted">{t(locationMessageKey(locErr))}</p>
          <div className="actions">
            <button className="btn btn-ghost btn-small" onClick={locate}>{t('loc.retry')}</button>
            <button className="btn btn-primary btn-small" onClick={() => setPicking(true)}>{t('loc.pickOnMap')}</button>
          </div>
        </div>
      )}
      {photo && pos && manual && (
        <p className="loc-status">
          {t('loc.manual')}
          <button className="linkbtn" onClick={() => setPicking(true)}>{t('loc.change')}</button>
        </p>
      )}
      {picking && (
        <LocationPicker
          start={pos}
          onClose={() => setPicking(false)}
          onPick={(p) => {
            manualRef.current = true;
            setPos(p);
            setManual(true);
            setLocState('idle');
            setPicking(false);
          }}
        />
      )}

      {photo && catCheck === 'unsure' && (
        <div className="panel panel-warn" role="alert" ref={warnRef}>
          <p><strong>{t('catCheck.unsureTitle')}</strong></p>
          <p className="small muted">{t('catCheck.unsureBody')}</p>
          <div className="actions">
            <button className="btn btn-primary btn-small" onClick={shutter}>{t('catch.retake')}</button>
            <button className="btn btn-ghost btn-small" onClick={() => setCatCheck('override')}>{t('catCheck.unsureYes')}</button>
          </div>
        </div>
      )}
      {photo && catCheck === 'notcat' && (
        <div className="panel panel-warn" role="alert" ref={warnRef}>
          <p><strong>{t('catCheck.notCatTitle')}</strong></p>
          <p className="small muted">{t('catCheck.notCatBody')}</p>
          <p className="small muted">{t('catCheck.privacy')}</p>
          <div className="actions">
            <button className="btn btn-primary" onClick={shutter}>{t('catch.retake')}</button>
          </div>
          <button
            type="button"
            className="link-quiet small"
            onClick={() => {
              let ok = true;
              try {
                ok = canOverride();
              } catch {
                // depolama yoksa sınır uygulanmaz
              }
              setOverrideOk(ok);
              setConfirmed(false);
              setCatCheck('confirm');
            }}
          >
            {t('catCheck.claim')}
          </button>
        </div>
      )}
      {photo && catCheck === 'confirm' && (
        <div className="panel panel-warn" role="alert" ref={warnRef}>
          <p><strong>{t('catCheck.confirmTitle')}</strong></p>
          {overrideOk ? (
            <>
              <p className="small muted">{t('catCheck.confirmTips')}</p>
              <p className="small muted">{t('catCheck.confirmWarn')}</p>
              <label className="check-row">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                <span>{t('catCheck.confirmCheck')}</span>
              </label>
            </>
          ) : (
            <p className="small muted">{t('catCheck.limit')}</p>
          )}
          <div className="actions">
            <button className="btn btn-primary btn-small" onClick={shutter}>{t('catch.retake')}</button>
            {overrideOk && (
              <button
                className="btn btn-ghost btn-small"
                disabled={!confirmed}
                onClick={() => {
                  try {
                    recordOverride();
                  } catch {
                    // depolama yoksa sayılmaz
                  }
                  setCatCheck('override');
                }}
              >
                {t('catCheck.confirmGo')}
              </button>
            )}
          </div>
        </div>
      )}

      {photo && pos && catReady && mode === 'match' && anyNearby.length > 0 && (
        <div className="panel">
          <h2>{t('catch.isThis')}</h2>
          <p className="muted small">{t('catch.isThisHint')}</p>
          <div className="field">
            <span>{t('match.coatQ')}</span>
            <p className="muted tiny">{t('match.coatHint')}</p>
            <CoatPicker
              value={coat}
              onChange={(c) => {
                setCoat(c);
                setShowAll(false);
                setShowOther(false);
              }}
            />
          </div>
          <p className="muted tiny">{t('match.compareHint')}</p>
          {cooldown && (
            <div className="cooldown-box" role="status">
              <p className="small">{t('match.cooldown', { n: cooldown.min })}</p>
              <button className="btn btn-small btn-ghost" onClick={() => navigate(`/cat/${cooldown.cat.id}`)}>{t('match.goToCat')}</button>
            </div>
          )}
          {shown.length === 0 && <p className="muted small">{t('match.none')}</p>}
          <ul className="candidates">
            {shown.map((c) => (
              <Candidate key={c.cat.id} c={c} onPick={() => !busy && pick(c.cat)} label={t('catch.thisOne')} />
            ))}
          </ul>
          {!showAll && ranked.length > SHOW_FIRST && (
            <button className="linkbtn small" onClick={() => setShowAll(true)}>{t('match.more')}</button>
          )}
          {coat && !showOther && hiddenByCoat > 0 && (
            <button className="linkbtn small" onClick={() => setShowOther(true)}>{t('match.showOther')}</button>
          )}
          <button className="btn btn-ghost" onClick={() => setMode('new')} disabled={busy}>
            {t('catch.newCat')}
          </button>
        </div>
      )}

      {photo && pos && catReady && mode === 'new' && (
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
          {nameIssue && <p className="error small">{t(`names.problem.${nameIssue}` as TKey)}</p>}
          <div className="field">
            <span>{t('match.coatQ')}</span>
            <CoatPicker value={coat} onChange={setCoat} />
          </div>
          <label className="field">
            <span>{t('catch.area')}</span>
            <input value={area} onChange={(e) => setArea(e.target.value)} placeholder={t('catch.areaPh')} maxLength={40} required />
          </label>
          {areaIssue && <p className="error small">{t('catch.areaAddress')}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy || !name.trim() || !area.trim() || !!nameIssue || areaIssue}>
            {busy ? t('catch.saving') : t(online || store.mode === 'local' ? 'catch.save' : 'outbox.save')}
          </button>
        </form>
      )}
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}
