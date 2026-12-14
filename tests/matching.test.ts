import { beforeEach, describe, expect, it, vi } from 'vitest';
import { snapToCell } from '../src/lib/geo';
import { bondLevel } from '../src/lib/levels';
import {
  COATS,
  cooldownLeft,
  isCoat,
  mergeCandidates,
  mergeDirection,
  mergeSightings,
  rankCandidates,
  ruleError,
  SIGHTING_COOLDOWN_MS,
} from '../src/lib/matching';

// Galata çevresi; 0.0009 derece enlem ≈ 100 m
const here = { lat: 41.0256, lng: 28.9744 };
const cat = (id: string, dLat: number, coat: (typeof COATS)[number] | null = null, createdAt = '2026-12-01T10:00:00Z') => ({
  id,
  lat: here.lat + dLat,
  lng: here.lng,
  coat,
  createdAt,
});

describe('"Bu kedi mi?" aday listesi', () => {
  const cats = [cat('far', 0.01, 'tabby'), cat('tabby1', 0.0009, 'tabby'), cat('black1', 0.0001, 'black'), cat('nocoat', 0.0018), cat('tabby2', 0.0027, 'tabby')];

  it('yalnızca yakındaki (~350 m) kedileri gösterir, en yakın önce', () => {
    const r = rankCandidates(cats, here);
    expect(r.map((c) => c.cat.id)).not.toContain('far');
    expect(r[0].cat.id).toBe('black1');
    expect(r.every((c, i) => i === 0 || c.distance >= r[i - 1].distance)).toBe(true);
  });

  it('renk seçilince aynı renk önce, rengi bilinmeyen sonra; farklı renk elenir', () => {
    const r = rankCandidates(cats, here, { coat: 'tabby' });
    expect(r.map((c) => c.cat.id)).toEqual(['tabby1', 'tabby2', 'nocoat']);
    expect(r.map((c) => c.coatMatch)).toEqual(['same', 'same', 'unknown']);
  });

  it('"farklı renktekileri de göster" ile yanlış etiketli kedi kaybolmaz', () => {
    const r = rankCandidates(cats, here, { coat: 'tabby', includeDifferent: true });
    expect(r.at(-1)?.cat.id).toBe('black1');
    expect(r.at(-1)?.coatMatch).toBe('different');
  });

  it('aynı renkteki kediler arasında tanıdığın kedi öne çıkar', () => {
    const r = rankCandidates(cats, here, { coat: 'tabby', seen: new Set(['tabby2']) });
    expect(r[0].cat.id).toBe('tabby2');
    expect(r[0].mine).toBe(true);
  });

  it('aynı yerde yüzlerce benzer kedi olsa da sıralama kararlıdır ve sınırlanabilir', () => {
    const crowd = Array.from({ length: 500 }, (_, i) => cat(`t${String(i).padStart(3, '0')}`, (i % 30) * 0.0001, i % 3 ? 'tabby' : 'ginger'));
    const a = rankCandidates(crowd, here, { coat: 'ginger' });
    const b = rankCandidates([...crowd].reverse(), here, { coat: 'ginger' });
    expect(a.map((c) => c.cat.id)).toEqual(b.map((c) => c.cat.id));
    expect(a.every((c) => c.cat.coat === 'ginger')).toBe(true);
    expect(a.length).toBe(167);
  });

  it('konum hücreye yuvarlanarak karşılaştırılır (gerçek nokta kullanılmaz)', () => {
    const r1 = rankCandidates(cats, here);
    const r2 = rankCandidates(cats, snapToCell(here));
    expect(r1.map((c) => c.distance)).toEqual(r2.map((c) => c.distance));
  });

  it('renk listesi geçerli değerleri tanır', () => {
    expect(COATS).toContain('calico');
    expect(isCoat('tabby')).toBe(true);
    expect(isCoat('purple')).toBe(false);
    expect(isCoat(null)).toBe(false);
  });
});

describe('aynı kediyi tekrar sayma (30 dk)', () => {
  const t0 = Date.parse('2026-12-14T10:00:00Z');
  const s = [{ catId: 'a', createdAt: '2026-12-14T10:00:00Z' }];
  it('hemen sonra bekletir, 30 dakika sonra izin verir', () => {
    expect(cooldownLeft(s, 'a', t0 + 60_000)).toBe(SIGHTING_COOLDOWN_MS - 60_000);
    expect(cooldownLeft(s, 'a', t0 + SIGHTING_COOLDOWN_MS)).toBe(0);
  });
  it('başka kedi beklemez', () => {
    expect(cooldownLeft(s, 'b', t0)).toBe(0);
  });
  it('gece yarısı hilesi: 23:50 ve 00:05 iki gün sayılırdı, bekleme bunu engeller', () => {
    const late = new Date(2026, 11, 14, 23, 50).toISOString();
    const early = new Date(2026, 11, 15, 0, 5).getTime();
    expect(cooldownLeft([{ catId: 'a', createdAt: late }], 'a', early)).toBeGreaterThan(0);
  });
});

describe('çift kayıt birleştirme', () => {
  const old = cat('old', 0, 'tabby', '2026-11-01T10:00:00Z');
  const neu = cat('new', 0.0005, null, '2026-12-10T10:00:00Z');
  it('her zaman yeni kayıt eskisine katılır (yön önemli değil)', () => {
    expect(mergeDirection(old, neu)).toEqual({ duplicate: neu, survivor: old });
    expect(mergeDirection(neu, old)).toEqual({ duplicate: neu, survivor: old });
  });
  it('aynı anda açılan kayıtlarda kimliğe göre karar verir', () => {
    const x = { ...neu, id: 'x', createdAt: old.createdAt };
    expect(mergeDirection(old, x)).toEqual(mergeDirection(x, old));
  });
  it('yalnızca yakındaki (600 m) kediler birleştirme adayıdır', () => {
    const list = [old, neu, cat('far', 0.01)];
    expect(mergeCandidates(list, neu).map((c) => c.id)).toEqual(['old']);
  });
  it('birleşince görmeler taşınır, bağ seviyesi aynı günü iki kez saymaz', () => {
    const d = (day: number) => new Date(2026, 11, day, 12).toISOString();
    const s = [
      { catId: 'old', createdAt: d(1) },
      { catId: 'new', createdAt: d(1) },
      { catId: 'new', createdAt: d(2) },
      { catId: 'other', createdAt: d(2) },
    ];
    const merged = mergeSightings(s, 'new', 'old');
    expect(merged.filter((x) => x.catId === 'new')).toHaveLength(0);
    expect(bondLevel(merged.filter((x) => x.catId === 'old').map((x) => ({ ...x, lat: 0, lng: 0 })))).toBe(2);
    expect(merged.find((x) => x.catId === 'other')).toBeDefined();
  });
});

describe('sunucu kural hataları', () => {
  it('"keddy:" mesajlarını tanır', () => {
    expect(ruleError(new Error('keddy:cooldown'))).toBe('cooldown');
    expect(ruleError(new Error('P0001: keddy:too_far'))).toBe('too_far');
    expect(ruleError(new Error('keddy:unknown_thing'))).toBeNull();
    expect(ruleError(new Error('network down'))).toBeNull();
  });
});

// --- Yerel (deneme) mod: sunucu kurallarının aynısı uygulanır ---
const mem = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => mem.get(k),
  set: async (k: string, v: unknown) => void mem.set(k, v),
}));

describe('yerel mod', () => {
  beforeEach(() => {
    const ls = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => ls.get(k) ?? null,
      setItem: (k: string, v: string) => void ls.set(k, v),
      removeItem: (k: string) => void ls.delete(k),
    };
  });
  const photo = new Blob(['x'], { type: 'image/jpeg' });

  it('kedi oluşturur, renk etiketini saklar, 30 dk içinde tekrar saymaz', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    const { cat: c } = await st.createCat({ name: 'Pamuk', area: 'Galata', ...here, photo, coat: 'white' });
    expect((await st.getCat(c.id))?.coat).toBe('white');
    await expect(st.addSighting({ catId: c.id, ...here, photo })).rejects.toThrow('keddy:cooldown');
    expect(await st.mySightings()).toHaveLength(1);
  });

  it('çift kaydı birleştirir: görmeler, takma ad ve eski bağlantı eskiye gider', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    const { cat: a } = await st.createCat({ name: 'Eski', area: 'Moda', ...here, photo, coat: null });
    await new Promise((r) => setTimeout(r, 5));
    const { cat: b } = await st.createCat({ name: 'Yeni', area: 'Moda', lat: here.lat + 0.0005, lng: here.lng, photo, coat: 'tabby' });
    await st.setCatNickname(b.id, 'Minnoş');
    // eski kartın sayfasından bildirilse bile yeni kayıt eskisine katılır
    expect(await st.reportCat(a.id, 'duplicate', b.id)).toBe('merged');
    const cats = await st.listCats();
    expect(cats.map((c) => c.id)).toEqual([a.id]);
    expect(cats[0].coat).toBe('tabby'); // eskinin etiketi yoktu, yeniden alındı
    expect((await st.mySightings()).every((s) => s.catId === a.id)).toBe(true);
    expect((await st.myNicknames())[a.id]).toBe('Minnoş');
    expect(await st.resolveCatId(b.id)).toBe(a.id);
  });

  it('"kedi değil" bildirimi kaydı gizler ve yeni görmeyi reddeder', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    const { cat: c } = await st.createCat({ name: 'Poşet', area: 'Moda', ...here, photo });
    expect(await st.reportCat(c.id, 'not_a_cat')).toBe('hidden');
    expect(await st.listCats()).toHaveLength(0);
    expect(await st.resolveCatId(c.id)).toBeNull();
    await expect(st.addSighting({ catId: c.id, ...here, photo })).rejects.toThrow('keddy:cat_gone');
  });

  it('yakındaki kediler listeden bağımsız bulunur', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    await st.createCat({ name: 'Yakın', area: 'Galata', ...here, photo });
    await st.createCat({ name: 'Uzak', area: 'Kadıköy', lat: 40.99, lng: 29.03, photo });
    expect((await st.nearbyCats(here, 350)).map((c) => c.name)).toEqual(['Yakın']);
  });
});
