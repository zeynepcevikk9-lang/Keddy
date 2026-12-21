import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import type { NamedFeature } from '../lib/baseMap';
import { mergeResults, searchLocal, searchOnline, searchTiles, type SearchKind, type SearchResult } from '../lib/placeSearch';
import { CameraIcon, CompassIcon, PawIcon, PinIcon, RouteIcon } from './Icons';

const KIND_ICON: Record<SearchKind, JSX.Element> = {
  district: <CompassIcon size={17} />,
  hood: <PinIcon size={17} />,
  spot: <CameraIcon size={16} />,
  stop: <RouteIcon size={16} />,
  cat: <PawIcon size={17} />,
  place: <PinIcon size={17} />,
  street: <RouteIcon size={16} />,
};

type CatLite = { id: string; name: string; area: string; lat: number; lng: number };

/** Harita üstündeki arama kutusu: yazarken yerel sonuçlar anında, sokak/yer sonuçları kısa bir beklemeyle gelir. */
export function MapSearch({
  lang,
  cats,
  tileNames,
  onPick,
  onOpenChange,
}: {
  lang: 'tr' | 'en';
  cats: CatLite[];
  /** Haritada yüklü karolardaki adlar (sokak, mahalle, yer) */
  tileNames?: () => NamedFeature[];
  onPick: (r: SearchResult) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useT();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [online, setOnline] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const local = useMemo(() => searchLocal(q, lang, cats), [q, lang, cats]);
  const tiles = useMemo(() => (tileNames ? searchTiles(q, tileNames()) : []), [q, tileNames]);
  // Sıra: uygulamanın verisi, sonra dış arama, en son haritadaki adlar (aynı ad ve yer bir kez)
  const results = useMemo(() => mergeResults(mergeResults(local, online), tiles), [local, online, tiles]);
  const open = focused && q.trim().length >= 2;

  useEffect(() => onOpenChange?.(focused), [focused, onOpenChange]);

  useEffect(() => {
    setOnline([]);
    setActive(0);
    if (q.trim().length < 3 || !navigator.onLine) return;
    const ctl = new AbortController();
    setLoading(true);
    const id = setTimeout(() => {
      searchOnline(q, lang, ctl.signal)
        .then((r) => !ctl.signal.aborted && setOnline(r))
        .catch(() => {})
        .finally(() => !ctl.signal.aborted && setLoading(false));
    }, 380);
    return () => {
      clearTimeout(id);
      ctl.abort();
      setLoading(false);
    };
  }, [q, lang]);

  // Dışarı dokununca kapan
  useEffect(() => {
    if (!focused) return;
    const off = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocused(false);
    };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [focused]);

  const pick = (r: SearchResult) => {
    onPick(r);
    setQ(r.label);
    setFocused(false);
    inputRef.current?.blur();
  };

  return (
    <div className={`msearch${open ? ' open' : ''}${focused ? ' focused' : ''}`} ref={boxRef}>
      <div className="msearch-bar">
        <svg className="msearch-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={q}
          placeholder={t('msearch.placeholder')}
          aria-label={t('msearch.placeholder')}
          role="combobox"
          aria-expanded={open}
          aria-controls="msearch-list"
          aria-autocomplete="list"
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter' && results[active]) {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === 'Escape') {
              setFocused(false);
              inputRef.current?.blur();
            }
          }}
        />
        {q && (
          <button
            className="msearch-clear"
            aria-label={t('msearch.clear')}
            onClick={() => {
              setQ('');
              setOnline([]);
              inputRef.current?.focus();
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )}
      </div>
      {focused && q.trim().length < 2 && <div className="msearch-panel msearch-hint">{t('msearch.hint')}</div>}
      {open && (
        <ul className="msearch-panel" id="msearch-list" role="listbox">
          {results.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === active}>
              <button className={`msearch-item k-${r.kind}${i === active ? ' active' : ''}`} onPointerEnter={() => setActive(i)} onClick={() => pick(r)}>
                <span className="msearch-ico">{KIND_ICON[r.kind]}</span>
                <span className="msearch-text">
                  <strong>{r.label}</strong>
                  {r.sub && <small>{r.sub}</small>}
                </span>
                <span className="msearch-kind">{t(`msearch.kind.${r.kind}`)}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="msearch-note">{loading ? t('msearch.searching') : t('msearch.empty')}</li>}
          {results.length > 0 && loading && <li className="msearch-note">{t('msearch.searching')}</li>}
        </ul>
      )}
    </div>
  );
}
