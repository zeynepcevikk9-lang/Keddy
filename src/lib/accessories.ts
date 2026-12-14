// Aksesuarlar: kediyle bağ seviyesi arttıkça açılır ve YALNIZCA dijital kartta görünür.
// Gerçek kediye hiçbir şey takılmaz. Seçimler kişiseldir (takma ad gibi), bu cihazda saklanır.

export const SLOTS = ['head', 'neck', 'side'] as const;
export type Slot = (typeof SLOTS)[number];

export type AccessoryDef = {
  id: string;
  slot: Slot;
  minLevel: number; // bağ seviyesi
  /** Varsayılan yer ve boyut: fotoğrafın yüzdesi olarak (merkez noktası). */
  x: number;
  y: number;
  size: number;
  aspect: number; // yükseklik / genişlik
  svg: string;
};

const BERET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 64"><path d="M50 4c3 0 4 2 4 5" stroke="#6b3a54" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="34" rx="46" ry="24" fill="#ff8fb0"/><ellipse cx="50" cy="30" rx="38" ry="17" fill="#ffa9c2"/><path d="M12 46c20 12 56 12 76 0" stroke="#e0628a" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="34" cy="26" r="3" fill="#fff" opacity=".7"/><circle cx="60" cy="22" r="2.5" fill="#fff" opacity=".7"/></svg>`;
const FEZ = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90"><path d="M24 82 32 14h36l8 68z" fill="#d9374b"/><path d="M24 82h52l-2-12H26z" fill="#b52638"/><ellipse cx="50" cy="14" rx="18" ry="5" fill="#b52638"/><path d="M50 12c10 2 16 14 18 34" stroke="#2b2236" stroke-width="3" fill="none"/><path d="M64 44l4 16 5-15z" fill="#2b2236"/></svg>`;
const SCARF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70"><path d="M6 14c28 16 60 16 88 0v18c-28 16-60 16-88 0z" fill="#9ad8c0"/><path d="M18 22c4 4 4 14 0 18M38 28c3 4 3 12 0 16M60 28c-3 4-3 12 0 16M82 22c-4 4-4 14 0 18" stroke="#fff" stroke-width="4" opacity=".75" fill="none"/><path d="M66 34l-6 32 14-2 4-28z" fill="#7cc6ab"/><path d="M62 52h14M61 60h14" stroke="#fff" stroke-width="3" opacity=".75"/></svg>`;
const SIMIT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#c9813e" stroke-width="22"/><circle cx="50" cy="50" r="38" fill="none" stroke="#e3a35c" stroke-width="12" stroke-dasharray="14 10" opacity=".7"/><g fill="#fff6dc"><ellipse cx="22" cy="40" rx="2.4" ry="1.4"/><ellipse cx="30" cy="22" rx="2.4" ry="1.4" transform="rotate(30 30 22)"/><ellipse cx="52" cy="16" rx="2.4" ry="1.4"/><ellipse cx="74" cy="24" rx="2.4" ry="1.4" transform="rotate(-30 74 24)"/><ellipse cx="84" cy="48" rx="2.4" ry="1.4" transform="rotate(80 84 48)"/><ellipse cx="76" cy="74" rx="2.4" ry="1.4" transform="rotate(30 76 74)"/><ellipse cx="52" cy="85" rx="2.4" ry="1.4"/><ellipse cx="27" cy="76" rx="2.4" ry="1.4" transform="rotate(-30 27 76)"/><ellipse cx="17" cy="58" rx="2.4" ry="1.4" transform="rotate(70 17 58)"/></g></svg>`;
const TEA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><ellipse cx="40" cy="90" rx="36" ry="8" fill="#e85d6a"/><ellipse cx="40" cy="88" rx="26" ry="4" fill="#f58a95"/><path d="M22 10h36c-2 14-10 20-10 30s10 18 8 38c-1 6-6 8-16 8s-15-2-16-8c-2-20 8-28 8-38S24 24 22 10z" fill="#ffffff" fill-opacity=".55" stroke="#c8b6c9" stroke-width="2"/><path d="M27 24h26c-3 7-9 11-9 16s9 14 7 36c-1 5-5 6-11 6s-10-1-11-6c-2-22 7-31 7-36s-6-9-9-16z" fill="#c2412d"/><path d="M30 28c2 4 4 6 4 10" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/></svg>`;

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'beret', slot: 'head', minLevel: 3, x: 50, y: 18, size: 34, aspect: 0.64, svg: BERET },
  { id: 'scarf', slot: 'neck', minLevel: 4, x: 50, y: 60, size: 40, aspect: 0.7, svg: SCARF },
  { id: 'simit', slot: 'side', minLevel: 5, x: 80, y: 80, size: 26, aspect: 1, svg: SIMIT },
  { id: 'tea', slot: 'side', minLevel: 5, x: 82, y: 76, size: 18, aspect: 1.25, svg: TEA },
  { id: 'fez', slot: 'head', minLevel: 6, x: 50, y: 16, size: 24, aspect: 0.9, svg: FEZ },
];

export function accessoryById(id: string): AccessoryDef | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}

export function isUnlocked(a: AccessoryDef, bondLevel: number): boolean {
  return bondLevel >= a.minLevel;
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
export function visibleWorn(worn: Worn[], bondLevel: number): Worn[] {
  return worn.filter((w) => {
    const def = accessoryById(w.id);
    return def && isUnlocked(def, bondLevel);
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
