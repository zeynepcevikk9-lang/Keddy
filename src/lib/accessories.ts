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




import { BANDANA, BELL, BERET, BOWTIE, COFFEE, CROWN, FERRY as FERRYTOY, FEZ, FISH, FLOWERS, GLASSES, GULL, KASKET, LOKUM, MUSTACHE, NAZAR, SAILOR, SCARF, SIMIT, SUNGLASSES, TEA, TULIP } from './accessoryArt';

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'beret', slot: 'head', minLevel: 3, x: 50, y: 18, size: 34, aspect: 0.667, svg: BERET },
  { id: 'scarf', slot: 'neck', minLevel: 4, x: 50, y: 60, size: 40, aspect: 0.833, svg: SCARF },
  { id: 'simit', slot: 'side', minLevel: 5, x: 80, y: 80, size: 26, aspect: 1, svg: SIMIT },
  { id: 'tea', slot: 'side', minLevel: 5, x: 82, y: 76, size: 18, aspect: 1.4, svg: TEA },
  { id: 'fez', slot: 'head', minLevel: 6, x: 50, y: 16, size: 24, aspect: 1.11, svg: FEZ },
  // Kaşif seviyesi ödülleri (bütün kedilerde, bağ seviyesi 1'den itibaren)
  { id: 'nazar', slot: 'neck', minLevel: 1, minUserLevel: 3, x: 50, y: 64, size: 16, aspect: 1.08, svg: NAZAR },
  { id: 'tulip', slot: 'side', minLevel: 1, minUserLevel: 6, x: 82, y: 74, size: 16, aspect: 1, svg: TULIP },
  { id: 'gull', slot: 'head', minLevel: 1, minUserLevel: 10, x: 50, y: 12, size: 30, aspect: 0.742, svg: GULL },
  { id: 'coffee', slot: 'side', minLevel: 1, minUserLevel: 14, x: 82, y: 80, size: 22, aspect: 0.92, svg: COFFEE },
  { id: 'crown', slot: 'head', minLevel: 1, minUserLevel: 19, x: 50, y: 14, size: 30, aspect: 0.76, svg: CROWN },
  // Bağ seviyesiyle açılan İstanbul süsleri
  { id: 'bowtie', slot: 'neck', minLevel: 1, x: 50, y: 62, size: 22, aspect: 0.56, svg: BOWTIE },
  { id: 'fish', slot: 'side', minLevel: 2, x: 80, y: 82, size: 24, aspect: 0.484, svg: FISH },
  { id: 'glasses', slot: 'face', minLevel: 2, x: 50, y: 40, size: 34, aspect: 0.369, svg: GLASSES },
  { id: 'bell', slot: 'neck', minLevel: 3, x: 50, y: 62, size: 30, aspect: 0.66, svg: BELL },
  { id: 'mustache', slot: 'face', minLevel: 4, x: 50, y: 54, size: 30, aspect: 0.367, svg: MUSTACHE },
  { id: 'lokum', slot: 'side', minLevel: 4, x: 80, y: 82, size: 22, aspect: 0.709, svg: LOKUM },
  { id: 'sailor', slot: 'head', minLevel: 5, x: 50, y: 16, size: 30, aspect: 0.727, svg: SAILOR },
  // Kaşif seviyesi ödülü olan İstanbul süsleri
  { id: 'cap', slot: 'head', minLevel: 1, minUserLevel: 4, x: 50, y: 16, size: 32, aspect: 0.617, svg: KASKET },
  { id: 'sunglasses', slot: 'face', minLevel: 1, minUserLevel: 8, x: 50, y: 40, size: 34, aspect: 0.369, svg: SUNGLASSES },
  { id: 'bandana', slot: 'neck', minLevel: 1, minUserLevel: 12, x: 50, y: 64, size: 30, aspect: 0.74, svg: BANDANA },
  { id: 'ferry', slot: 'side', minLevel: 1, minUserLevel: 15, x: 78, y: 84, size: 30, aspect: 0.59, svg: FERRYTOY },
  { id: 'flowers', slot: 'head', minLevel: 1, minUserLevel: 18, x: 50, y: 14, size: 36, aspect: 0.413, svg: FLOWERS },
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

/** Takılı süs: merkez noktası ve genişlik fotoğrafın yüzdesi, rot derece (isteğe bağlı). */
export type Worn = { id: string; x: number; y: number; size: number; rot?: number };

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

/** Döndürme: -180..180 dereceye sarılır. */
export function rotateWorn(worn: Worn[], id: string, rot: number): Worn[] {
  const r = ((((rot + 180) % 360) + 360) % 360) - 180;
  return worn.map((w) => (w.id === id ? { ...w, rot: Math.round(r * 10) / 10 } : w));
}

export function resizeWorn(worn: Worn[], id: string, size: number): Worn[] {
  return worn.map((w) => (w.id === id ? { ...w, size: clamp(size, 8, 90) } : w));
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

/** Silinen kedinin süsleri. */
export function forgetWorn(catId: string) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Worn[]>;
    if (!(catId in all)) return;
    delete all[catId];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* bozuk veri ya da gizli sekme */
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
