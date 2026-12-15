// Aksesuarlar: kediyle bağ seviyesi arttıkça açılır ve YALNIZCA dijital kartta görünür.
// Gerçek kediye hiçbir şey takılmaz. Seçimler kişiseldir (takma ad gibi), bu cihazda saklanır.

/** Kategoriler: şapka, yüz (gözlük), boyun, yanında. Her kategoriden aynı anda bir tane takılır. */
export const SLOTS = ['head', 'face', 'neck', 'side'] as const;
export type Slot = (typeof SLOTS)[number];

export type AccessoryDef = {
  id: string;
  slot: Slot;
  minLevel: number; // bağ seviyesi
  /** Kaşif seviyesi ödülü olan aksesuarlar: bu seviyeye gelince bütün kedilerde açılır. */
  minUserLevel?: number;
  /** Varsayılan yer ve boyut: fotoğrafın yüzdesi olarak (merkez noktası). */
  x: number;
  y: number;
  size: number;
  aspect: number; // yükseklik / genişlik
  svg: string;
};

const BERET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 64"><path d="M50 4c3 0 4 2 4 5" stroke="#5a1f2a" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="34" rx="46" ry="24" fill="#7a2e3a"/><ellipse cx="50" cy="30" rx="38" ry="17" fill="#9a4a55"/><path d="M12 46c20 12 56 12 76 0" stroke="#7a2e3a" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="34" cy="26" r="3" fill="#fff" opacity=".7"/><circle cx="60" cy="22" r="2.5" fill="#fff" opacity=".7"/></svg>`;
const FEZ = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90"><path d="M24 82 32 14h36l8 68z" fill="#d9374b"/><path d="M24 82h52l-2-12H26z" fill="#b52638"/><ellipse cx="50" cy="14" rx="18" ry="5" fill="#b52638"/><path d="M50 12c10 2 16 14 18 34" stroke="#2b2236" stroke-width="3" fill="none"/><path d="M64 44l4 16 5-15z" fill="#2b2236"/></svg>`;
const SCARF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><path d="M6 14c28 16 60 16 88 0v18c-28 16-60 16-88 0z" fill="#98a5da"/><path d="M18 22c4 4 4 14 0 18M38 28c3 4 3 12 0 16M60 28c-3 4-3 12 0 16M82 22c-4 4-4 14 0 18" stroke="#fff" stroke-width="4" opacity=".75" fill="none"/><path d="M66 34l-6 32 14-2 4-28z" fill="#7a8ac8"/><path d="M62 52h14M61 60h14" stroke="#fff" stroke-width="3" opacity=".75"/></svg>`;
const SIMIT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#c9813e" stroke-width="22"/><circle cx="50" cy="50" r="38" fill="none" stroke="#e3a35c" stroke-width="12" stroke-dasharray="14 10" opacity=".7"/><g fill="#fff6dc"><ellipse cx="22" cy="40" rx="2.4" ry="1.4"/><ellipse cx="30" cy="22" rx="2.4" ry="1.4" transform="rotate(30 30 22)"/><ellipse cx="52" cy="16" rx="2.4" ry="1.4"/><ellipse cx="74" cy="24" rx="2.4" ry="1.4" transform="rotate(-30 74 24)"/><ellipse cx="84" cy="48" rx="2.4" ry="1.4" transform="rotate(80 84 48)"/><ellipse cx="76" cy="74" rx="2.4" ry="1.4" transform="rotate(30 76 74)"/><ellipse cx="52" cy="85" rx="2.4" ry="1.4"/><ellipse cx="27" cy="76" rx="2.4" ry="1.4" transform="rotate(-30 27 76)"/><ellipse cx="17" cy="58" rx="2.4" ry="1.4" transform="rotate(70 17 58)"/></g></svg>`;
const TEA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><ellipse cx="40" cy="90" rx="36" ry="8" fill="#e85d6a"/><ellipse cx="40" cy="88" rx="26" ry="4" fill="#f58a95"/><path d="M22 10h36c-2 14-10 20-10 30s10 18 8 38c-1 6-6 8-16 8s-15-2-16-8c-2-20 8-28 8-38S24 24 22 10z" fill="#ffffff" fill-opacity=".55" stroke="#c8b6c9" stroke-width="2"/><path d="M27 24h26c-3 7-9 11-9 16s9 14 7 36c-1 5-5 6-11 6s-10-1-11-6c-2-22 7-31 7-36s-6-9-9-16z" fill="#c2412d"/><path d="M30 28c2 4 4 6 4 10" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/></svg>`;

const NAZAR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4v14" stroke="#c9a14a" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="58" r="38" fill="#2f63c9"/><circle cx="50" cy="58" r="27" fill="#fff"/><circle cx="50" cy="58" r="18" fill="#8fd0ff"/><circle cx="50" cy="58" r="9" fill="#1d2440"/><circle cx="38" cy="42" r="5" fill="#fff" opacity=".8"/></svg>`;
const TULIP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 110"><path d="M35 50v56" stroke="#9b86e6" stroke-width="5" stroke-linecap="round"/><path d="M35 84c-6-16-20-20-28-18 4 12 14 20 28 22z" fill="#c3b2f7"/><path d="M35 74c6-14 18-18 26-16-4 11-13 17-26 18z" fill="#c3b2f7"/><path d="M35 54C18 52 8 38 12 10l12 12 11-18 11 18 12-12c4 28-6 42-23 44z" fill="#f2707f"/><path d="M35 54c-8-4-11-18-11-32l11-18 11 18c0 14-3 28-11 32z" fill="#ff98a6"/></svg>`;
const GULL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><path d="M6 30c18-14 36-10 50 8 6-4 10-4 14 0 14-18 32-22 50-8-18 0-32 10-44 26H50C38 40 24 30 6 30z" fill="#fff" stroke="#8a93a8" stroke-width="3" stroke-linejoin="round"/><circle cx="63" cy="44" r="8" fill="#fff" stroke="#8a93a8" stroke-width="3"/><circle cx="66" cy="42" r="1.8" fill="#2e3a5c"/><path d="M70 46l10 3-10 2z" fill="#ffc44d"/></svg>`;
const COFFEE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90"><ellipse cx="50" cy="80" rx="44" ry="8" fill="#5b7fe0"/><ellipse cx="50" cy="78" rx="32" ry="4" fill="#8ea8f0"/><path d="M22 30h56l-6 38c-1 6-6 8-22 8s-21-2-22-8z" fill="#fff" stroke="#5b7fe0" stroke-width="3"/><path d="M26 42h48" stroke="#5b7fe0" stroke-width="4"/><path d="M78 38c12 0 12 18 0 18" stroke="#5b7fe0" stroke-width="5" fill="none"/><ellipse cx="50" cy="31" rx="27" ry="5" fill="#6b4226"/><path d="M40 20c-4-6 4-8 0-14M56 20c-4-6 4-8 0-14" stroke="#c8b6c9" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
const CROWN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><path d="M8 62 4 16l24 20L50 4l22 32 24-20-4 46z" fill="#ffc44d" stroke="#e0a21e" stroke-width="3" stroke-linejoin="round"/><rect x="8" y="54" width="84" height="10" rx="3" fill="#e0a21e"/><circle cx="50" cy="34" r="6" fill="#f2707f"/><circle cx="27" cy="42" r="4.5" fill="#6b8af2"/><circle cx="73" cy="42" r="4.5" fill="#5b7fe0"/><circle cx="4" cy="16" r="4" fill="#ffc44d"/><circle cx="50" cy="4" r="4" fill="#ffc44d"/><circle cx="96" cy="16" r="4" fill="#ffc44d"/></svg>`;

// --- İstanbul temalı yeni süsler (15 Aralık) ---
const KASKET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><path d="M10 40c0-20 18-34 42-34s38 12 38 26c0 6-4 9-12 9H20c-6 0-10-0-10-1z" fill="#6f7e94"/><path d="M18 30c10-14 28-20 46-18" stroke="#8b9ab0" stroke-width="3" fill="none"/><path d="M8 40c20 4 60 6 88-2l2 6c-20 10-70 10-92 2z" fill="#4d5a6d"/><circle cx="50" cy="8" r="4" fill="#4d5a6d"/><path d="M20 22l10 6M34 16l8 8M50 13l4 9M66 14l0 9" stroke="#5a687c" stroke-width="2"/></svg>`;
const SAILOR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><path d="M14 46c0-24 16-38 36-38s36 14 36 38z" fill="#fff" stroke="#c9d3e6" stroke-width="3"/><rect x="10" y="44" width="80" height="12" rx="4" fill="#2f4fa8"/><path d="M6 58c26 10 62 10 88 0l-2 8c-24 6-60 6-84 0z" fill="#1d2440"/><circle cx="50" cy="34" r="9" fill="#ffc44d"/><path d="M50 27v14M43 34h14" stroke="#2f4fa8" stroke-width="3"/></svg>`;
const FLOWERS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 50"><path d="M6 38c34-16 74-16 108 0" stroke="#c3b2f7" stroke-width="5" fill="none" stroke-linecap="round"/><g><circle cx="20" cy="30" r="9" fill="#ff98a6"/><circle cx="20" cy="30" r="3.5" fill="#ffc44d"/><circle cx="42" cy="22" r="10" fill="#b9a5f2"/><circle cx="42" cy="22" r="3.5" fill="#fff"/><circle cx="62" cy="19" r="11" fill="#ffc44d"/><circle cx="62" cy="19" r="4" fill="#ff8b6e"/><circle cx="82" cy="22" r="10" fill="#8ed3f5"/><circle cx="82" cy="22" r="3.5" fill="#fff"/><circle cx="102" cy="30" r="9" fill="#ff98a6"/><circle cx="102" cy="30" r="3.5" fill="#ffc44d"/></g></svg>`;
const GLASSES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><circle cx="30" cy="22" r="17" fill="#fff" fill-opacity=".25" stroke="#2e3a5c" stroke-width="5"/><circle cx="90" cy="22" r="17" fill="#fff" fill-opacity=".25" stroke="#2e3a5c" stroke-width="5"/><path d="M47 20q13-8 26 0" stroke="#2e3a5c" stroke-width="5" fill="none"/><path d="M22 14l6-3" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
const SUNGLASSES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><path d="M8 10h44c0 18-8 28-22 28S8 28 8 10z" fill="#f2707f"/><path d="M68 10h44c0 18-8 28-22 28S68 28 68 10z" fill="#f2707f"/><path d="M4 10h112" stroke="#c2577a" stroke-width="5" stroke-linecap="round"/><path d="M52 14q8-5 16 0" stroke="#c2577a" stroke-width="4" fill="none"/><path d="M16 16l12 8M76 16l12 8" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/></svg>`;
const BOWTIE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 54"><path d="M50 27 8 6v42z" fill="#e8394f"/><path d="M50 27 92 6v42z" fill="#e8394f"/><path d="M20 14l0 26M32 20v14M80 14v26M68 20v14" stroke="#fff" stroke-width="3" opacity=".8"/><rect x="42" y="18" width="16" height="18" rx="5" fill="#c22a3d"/><path d="M47 27l3-3 3 3-3 3z" fill="#fff"/></svg>`;
const BANDANA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><path d="M4 8c30 10 62 10 92 0L54 66c-2 3-6 3-8 0z" fill="#2f63c9"/><g fill="#fff"><circle cx="30" cy="20" r="4"/><circle cx="50" cy="22" r="4"/><circle cx="70" cy="20" r="4"/><circle cx="40" cy="36" r="4"/><circle cx="60" cy="36" r="4"/><circle cx="50" cy="50" r="4"/></g><g fill="#e8394f"><circle cx="30" cy="20" r="1.6"/><circle cx="50" cy="22" r="1.6"/><circle cx="70" cy="20" r="1.6"/><circle cx="40" cy="36" r="1.6"/><circle cx="60" cy="36" r="1.6"/><circle cx="50" cy="50" r="1.6"/></g><path d="M4 8c30 10 62 10 92 0" stroke="#1d4aa0" stroke-width="5" fill="none"/></svg>`;
const BELL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><path d="M6 10c28 14 60 14 88 0" stroke="#f2707f" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M38 26c0-10 24-10 24 0v12H38z" fill="#ffc44d"/><path d="M34 38h32c0 8-8 14-16 14s-16-6-16-14z" fill="#ffc44d" stroke="#e0a21e" stroke-width="3"/><circle cx="50" cy="48" r="3.5" fill="#b07a10"/><path d="M42 32h4" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
const FISH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 60"><path d="M10 30c16-22 52-26 74 0-22 26-58 22-74 0z" fill="#8ed3f5" stroke="#5b9fd0" stroke-width="3"/><path d="M84 30l20-16v32z" fill="#8ed3f5" stroke="#5b9fd0" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="26" r="4" fill="#2e3a5c"/><path d="M44 18c6 8 6 16 0 24M58 18c6 8 6 16 0 24" stroke="#5b9fd0" stroke-width="3" fill="none"/></svg>`;
const MUSTACHE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><path d="M60 14c-8-10-26-12-38-2-8 6-14 12-20 10 4 12 22 20 40 14 8-3 14-8 18-14 4 6 10 11 18 14 18 6 36-2 40-14-6 2-12-4-20-10-12-10-30-8-38 2z" fill="#4a3a36"/><path d="M30 16c8-4 16-3 22 2" stroke="#7a625b" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
const LOKUM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><ellipse cx="50" cy="58" rx="46" ry="9" fill="#5b7fe0"/><ellipse cx="50" cy="55" rx="34" ry="5" fill="#8ea8f0"/><path d="M18 30l20-8 20 8v20l-20 8-20-8z" fill="#ff98a6"/><path d="M18 30l20 8 20-8M38 38v20" stroke="#f2707f" stroke-width="2.5" fill="none"/><path d="M46 22l18-7 18 7v18l-18 7-18-7z" fill="#fff4c9"/><path d="M46 22l18 7 18-7M64 29v18" stroke="#e8c96a" stroke-width="2.5" fill="none"/><g fill="#fff"><circle cx="26" cy="34" r="1.6"/><circle cx="32" cy="44" r="1.6"/><circle cx="56" cy="26" r="1.6"/><circle cx="72" cy="34" r="1.6"/></g></svg>`;
const FERRYTOY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 70"><path d="M6 44h98l-10 16H16z" fill="#fff" stroke="#2e3a5c" stroke-width="3" stroke-linejoin="round"/><path d="M10 50h90" stroke="#e8394f" stroke-width="4"/><rect x="22" y="28" width="66" height="16" rx="3" fill="#fff" stroke="#2e3a5c" stroke-width="3"/><g fill="#8ed3f5"><rect x="28" y="32" width="8" height="7" rx="2"/><rect x="40" y="32" width="8" height="7" rx="2"/><rect x="52" y="32" width="8" height="7" rx="2"/><rect x="64" y="32" width="8" height="7" rx="2"/></g><rect x="48" y="12" width="12" height="16" fill="#ffc44d" stroke="#2e3a5c" stroke-width="3"/><path d="M48 18h12" stroke="#2e3a5c" stroke-width="3"/><path d="M62 8c6-4 12 0 18-4" stroke="#c8b6c9" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'beret', slot: 'head', minLevel: 3, x: 50, y: 18, size: 34, aspect: 0.64, svg: BERET },
  { id: 'scarf', slot: 'neck', minLevel: 4, x: 50, y: 60, size: 40, aspect: 0.7, svg: SCARF },
  { id: 'simit', slot: 'side', minLevel: 5, x: 80, y: 80, size: 26, aspect: 1, svg: SIMIT },
  { id: 'tea', slot: 'side', minLevel: 5, x: 82, y: 76, size: 18, aspect: 1.25, svg: TEA },
  { id: 'fez', slot: 'head', minLevel: 6, x: 50, y: 16, size: 24, aspect: 0.9, svg: FEZ },
  // Kaşif seviyesi ödülleri (bütün kedilerde, bağ seviyesi 1'den itibaren)
  { id: 'nazar', slot: 'neck', minLevel: 1, minUserLevel: 3, x: 50, y: 64, size: 16, aspect: 1, svg: NAZAR },
  { id: 'tulip', slot: 'side', minLevel: 1, minUserLevel: 6, x: 82, y: 74, size: 16, aspect: 1.57, svg: TULIP },
  { id: 'gull', slot: 'head', minLevel: 1, minUserLevel: 10, x: 50, y: 12, size: 30, aspect: 0.67, svg: GULL },
  { id: 'coffee', slot: 'side', minLevel: 1, minUserLevel: 14, x: 82, y: 80, size: 22, aspect: 0.9, svg: COFFEE },
  { id: 'crown', slot: 'head', minLevel: 1, minUserLevel: 19, x: 50, y: 14, size: 30, aspect: 0.7, svg: CROWN },
  // Bağ seviyesiyle açılan İstanbul süsleri
  { id: 'bowtie', slot: 'neck', minLevel: 1, x: 50, y: 62, size: 22, aspect: 0.54, svg: BOWTIE },
  { id: 'fish', slot: 'side', minLevel: 2, x: 80, y: 82, size: 24, aspect: 0.55, svg: FISH },
  { id: 'glasses', slot: 'face', minLevel: 2, x: 50, y: 40, size: 34, aspect: 0.37, svg: GLASSES },
  { id: 'bell', slot: 'neck', minLevel: 3, x: 50, y: 62, size: 30, aspect: 0.6, svg: BELL },
  { id: 'mustache', slot: 'face', minLevel: 4, x: 50, y: 54, size: 30, aspect: 0.37, svg: MUSTACHE },
  { id: 'lokum', slot: 'side', minLevel: 4, x: 80, y: 82, size: 22, aspect: 0.7, svg: LOKUM },
  { id: 'sailor', slot: 'head', minLevel: 5, x: 50, y: 16, size: 30, aspect: 0.7, svg: SAILOR },
  // Kaşif seviyesi ödülü olan İstanbul süsleri
  { id: 'cap', slot: 'head', minLevel: 1, minUserLevel: 4, x: 50, y: 16, size: 32, aspect: 0.6, svg: KASKET },
  { id: 'sunglasses', slot: 'face', minLevel: 1, minUserLevel: 8, x: 50, y: 40, size: 34, aspect: 0.37, svg: SUNGLASSES },
  { id: 'bandana', slot: 'neck', minLevel: 1, minUserLevel: 12, x: 50, y: 64, size: 30, aspect: 0.7, svg: BANDANA },
  { id: 'ferry', slot: 'side', minLevel: 1, minUserLevel: 15, x: 78, y: 84, size: 30, aspect: 0.64, svg: FERRYTOY },
  { id: 'flowers', slot: 'head', minLevel: 1, minUserLevel: 18, x: 50, y: 14, size: 36, aspect: 0.42, svg: FLOWERS },
];

/** Bir kategorideki süsler. */
export const bySlot = (slot: Slot) => ACCESSORIES.filter((a) => a.slot === slot);

export function accessoryById(id: string): AccessoryDef | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}

/** Bağ seviyesi yeterli mi; kaşif ödülüyse kaşif seviyesi de yeterli mi. */
export function isUnlocked(a: AccessoryDef, bondLevel: number, userLevel = 1): boolean {
  return bondLevel >= a.minLevel && userLevel >= (a.minUserLevel ?? 0);
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export type Worn = { id: string; x: number; y: number; size: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Takılı/çıkarılmış hâli değiştir. Aynı yuvadaki (ör. iki şapka) eski aksesuar çıkar. */
export function toggleWorn(worn: Worn[], id: string): Worn[] {
  const def = accessoryById(id);
  if (!def) return worn;
  if (worn.some((w) => w.id === id)) return worn.filter((w) => w.id !== id);
  const rest = worn.filter((w) => accessoryById(w.id)?.slot !== def.slot);
  return [...rest, { id, x: def.x, y: def.y, size: def.size }];
}

export function moveWorn(worn: Worn[], id: string, x: number, y: number): Worn[] {
  return worn.map((w) => (w.id === id ? { ...w, x: clamp(x, 0, 100), y: clamp(y, 0, 100) } : w));
}

export function resizeWorn(worn: Worn[], id: string, size: number): Worn[] {
  return worn.map((w) => (w.id === id ? { ...w, size: clamp(size, 10, 70) } : w));
}

/** Seviye düşerse (olmaz ama veri elle değişirse) kilitli aksesuarlar görünmesin. */
export function visibleWorn(worn: Worn[], bondLevel: number, userLevel = 1): Worn[] {
  return worn.filter((w) => {
    const def = accessoryById(w.id);
    return def && isUnlocked(def, bondLevel, userLevel);
  });
}

// --- Saklama (bu cihaz) ---
const KEY = 'catstanbul.accessories';

export function loadWorn(catId: string): Worn[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Worn[]>;
    return Array.isArray(all[catId]) ? all[catId] : [];
  } catch {
    return [];
  }
}

export function saveWorn(catId: string, worn: Worn[]) {
  let all: Record<string, Worn[]> = {};
  try {
    all = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    /* bozuk veri: sıfırdan başla */
  }
  all[catId] = worn;
  localStorage.setItem(KEY, JSON.stringify(all));
}
