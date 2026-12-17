// İlçe kartpostalları: konumdan ilçe, kedi anı listesi, hileye karşı kurallar, sunucu ile eşlik ve metinler.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DISTRICTS, districtById, districtFor, PALETTES } from '../src/data/istanbulDistricts';
import { translate } from '../src/i18n';
import { snapToCell } from '../src/lib/geo';
import { isMoment, istanbulDay, MOMENTS, type MomentId } from '../src/lib/moments';
import { postcardArtSvg } from '../src/lib/postcardArt';
import { albumOrder, allPostcards, type MomentSighting, postcardProgress, sightingContribution } from '../src/lib/postcards';
import { postcardsEn, postcardsTr } from '../src/locales/postcards';

const MIGRATION = readFileSync('supabase/migrations/0010_district_postcards.sql', 'utf8');

describe('ilçe verisi', () => {
  it('39 ilçe, tekil kimlikler, geçerli palet ve anlar', () => {
    expect(DISTRICTS).toHaveLength(39);
    expect(new Set(DISTRICTS.map((d) => d.id)).size).toBe(39);
    expect(new Set(DISTRICTS.map((d) => d.name)).size).toBe(39);
    for (const d of DISTRICTS) {
      expect(d.id, d.id).toMatch(/^[a-z]+$/);
      expect(PALETTES[d.palette], d.id).toBeTruthy();
      expect(d.anchors.length, d.id).toBeGreaterThan(0);
      expect(d.moments.length, d.id).toBe(4);
      expect(new Set(d.moments).size, d.id).toBe(d.moments.length);
      for (const m of d.moments) expect(isMoment(m), `${d.id} ${m}`).toBe(true);
      expect(d.line.tr.length && d.line.en.length && d.line.tr !== d.line.en, d.id).toBeTruthy();
      for (const [lat, lng] of d.anchors) {
        expect(lat, d.id).toBeGreaterThanOrEqual(40.7);
        expect(lat, d.id).toBeLessThanOrEqual(41.6);
        expect(lng, d.id).toBeGreaterThanOrEqual(27.9);
        expect(lng, d.id).toBeLessThanOrEqual(29.95);
      }
    }
  });

  it('ibadet yeri adı yok (kullanıcı kuralı)', () => {
    const text = JSON.stringify(DISTRICTS) + JSON.stringify(postcardsTr) + JSON.stringify(postcardsEn);
    expect(text).not.toMatch(/cami|mosque|ayasofya|hagia sophia|minare|minaret|kilise|church|sinagog/i);
  });

  it('her ilçenin resmi çizilir (yeşil yok, yazı yok)', () => {
    for (const d of DISTRICTS) {
      const svg = postcardArtSvg(d, d.id);
      expect(svg.startsWith('<svg'), d.id).toBe(true);
      expect(svg).not.toContain('<text');
    }
  });
});

describe('konumdan ilçe', () => {
  it('39 ilçenin bütün çapaları kendi ilçesine düşer (ızgaraya yuvarlanınca da)', () => {
    for (const d of DISTRICTS) {
      for (const [lat, lng] of d.anchors) {
        expect(districtFor({ lat, lng }).id, `${d.id} ${lat},${lng}`).toBe(d.id);
        expect(districtFor(snapToCell({ lat, lng })).id, `${d.id} snapped`).toBe(d.id);
      }
    }
  });

  it('bilinen yerler doğru ilçede', () => {
    const places: [string, number, number, string][] = [
      ['Galata Kulesi', 41.0256, 28.9741, 'beyoglu'],
      ['Taksim', 41.0369, 28.985, 'beyoglu'],
      ['Karaköy', 41.0222, 28.9785, 'beyoglu'],
      ['Cihangir', 41.0318, 28.9829, 'beyoglu'],
      ['Sultanahmet', 41.0058, 28.9768, 'fatih'],
      ['Balat', 41.0294, 28.9487, 'fatih'],
      ['Eminönü', 41.0171, 28.9706, 'fatih'],
      ['Kız Kulesi kıyısı', 41.0233, 29.0125, 'uskudar'],
      ['Kuzguncuk', 41.0365, 29.0315, 'uskudar'],
      ['Çengelköy', 41.051, 29.051, 'uskudar'],
      ['Moda', 40.9836, 29.0257, 'kadikoy'],
      ['Kadıköy iskele', 40.9921, 29.0235, 'kadikoy'],
      ['Bostancı', 40.958, 29.094, 'kadikoy'],
      ['Ortaköy', 41.0473, 29.027, 'besiktas'],
      ['Bebek', 41.0768, 29.0433, 'besiktas'],
      ['Dolmabahçe', 41.0391, 28.9994, 'besiktas'],
      ['Nişantaşı', 41.0505, 28.994, 'sisli'],
      ['Mecidiyeköy', 41.0672, 28.9963, 'sisli'],
      ['Rumeli Hisarı', 41.0847, 29.0563, 'sariyer'],
      ['Emirgan', 41.1063, 29.0545, 'sariyer'],
      ['Anadolu Hisarı', 41.0826, 29.0665, 'beykoz'],
      ['Kanlıca', 41.0995, 29.0663, 'beykoz'],
      ['Büyükada', 40.8577, 29.1197, 'adalar'],
      ['Heybeliada', 40.8765, 29.0935, 'adalar'],
      ['Eyüp', 41.0478, 28.9339, 'eyupsultan'],
      ['Sabiha Gökçen', 40.8986, 29.3092, 'pendik'],
      ['İstanbul Havalimanı', 41.2619, 28.7419, 'arnavutkoy'],
      ['Şile Feneri', 41.1778, 29.6115, 'sile'],
      ['Büyükçekmece Köprüsü', 41.0213, 28.5818, 'buyukcekmece'],
      ['Küçükçekmece Gölü kıyısı', 41.0, 28.775, 'kucukcekmece'],
      ['Tuzla tersaneler', 40.83, 29.31, 'tuzla'],
      ['Yeşilköy', 40.958, 28.822, 'bakirkoy'],
      ['Ataşehir', 40.9923, 29.1244, 'atasehir'],
    ];
    for (const [name, lat, lng, want] of places) expect(districtFor({ lat, lng }).id, name).toBe(want);
  });

  it('sunucudaki çapalar istemcideki çapalarla birebir aynı', () => {
    const rows = [...MIGRATION.matchAll(/\('([a-z]+)', (\d+), ([\d.]+), ([\d.]+)\)/g)].map((m) => [m[1], Number(m[2]), Number(m[3]), Number(m[4])]);
    const want = DISTRICTS.flatMap((d) => d.anchors.map(([lat, lng], i) => [d.id, i + 1, lat, lng]));
    expect(rows).toEqual(want);
    // aynı formül: cos(41°) sabiti ve eşitlikte ilçe kimliği
    expect(MIGRATION).toContain('0.7547');
    expect(MIGRATION).toMatch(/a\.district collate "C"/);
  });

  it('sunucudaki an listesi istemcidekiyle aynı', () => {
    const m = MIGRATION.match(/moment in \(([^)]+)\)/);
    expect(m).toBeTruthy();
    expect(m![1].split(',').map((x) => x.trim().replace(/'/g, ''))).toEqual([...MOMENTS]);
  });

  it('migration izinleri açıkça verir', () => {
    expect(MIGRATION).toMatch(/grant select on public\.district_anchors to anon, authenticated/);
    expect(MIGRATION).toMatch(/grant execute on function public\.district_for\(double precision, double precision\) to anon, authenticated/);
    expect(MIGRATION).toMatch(/grant select, insert on public\.sightings to authenticated/);
    expect(MIGRATION).toMatch(/alter table public\.district_anchors enable row level security/);
  });
});

// ---------------------------------------------------------------
// Kartpostal kuralları
// ---------------------------------------------------------------
const beyoglu = districtById('beyoglu')!; // stairs, window, shop, sleeping
let seq = 0;
const s = (catId: string, moment: MomentId | null, at: string, district = 'beyoglu'): MomentSighting => ({
  id: `s${++seq}`,
  catId,
  moment,
  createdAt: at,
  district,
});
const DAY1 = '2026-12-10T09:00:00Z';
const DAY1b = '2026-12-10T15:00:00Z';
const DAY2 = '2026-12-11T09:00:00Z';
const DAY2b = '2026-12-11T12:00:00Z';

describe('kartpostal kilidi', () => {
  it('tek kedi görmek kartpostalı açmaz', () => {
    const p = postcardProgress(beyoglu, [s('a', null, DAY1)]);
    expect(p.unlocked).toBe(false);
    expect(p.done).toBe(0);
    expect(p.started).toBe(false);
  });

  it('dört an, dört farklı kedi, iki gün: açılır; açılış anı tamamlayan görme', () => {
    const list = [s('a', 'stairs', DAY1), s('b', 'window', DAY1b), s('c', 'shop', DAY2), s('d', 'sleeping', DAY2b)];
    const p = postcardProgress(beyoglu, list);
    expect(p.done).toBe(4);
    expect(p.unlocked).toBe(true);
    expect(p.unlockedAt).toBe(DAY2b);
    expect(p.slots.map((x) => x.sighting?.catId)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('hile: aynı kedi iki anı dolduramaz', () => {
    const list = [s('a', 'stairs', DAY1), s('a', 'window', DAY1b), s('c', 'shop', DAY2), s('d', 'sleeping', DAY2b)];
    const p = postcardProgress(beyoglu, list);
    expect(p.done).toBe(3);
    expect(p.unlocked).toBe(false);
    const catUsed = list[1];
    expect(sightingContribution(catUsed, p)).toBe('catUsed');
    expect(sightingContribution(list[0], p)).toBe('counted');
  });

  it('hile: hepsi aynı gün olursa açılmaz, başka gün bir an daha gelince açılır', () => {
    const sameDay = [s('a', 'stairs', '2026-12-10T06:00:00Z'), s('b', 'window', '2026-12-10T07:00:00Z'), s('c', 'shop', '2026-12-10T08:00:00Z'), s('d', 'sleeping', '2026-12-10T09:00:00Z')];
    const p = postcardProgress(beyoglu, sameDay);
    expect(p.done).toBe(4);
    expect(p.needsAnotherDay).toBe(true);
    expect(p.unlocked).toBe(false);
    // ertesi gün aynı kediyle tekrar "merdivende" → iki gün kuralı tutar
    const later = s('a', 'stairs', DAY2);
    const q = postcardProgress(beyoglu, [...sameDay, later]);
    expect(q.unlocked).toBe(true);
    expect(q.needsAnotherDay).toBe(false);
    expect(q.unlockedAt).toBe(DAY2);
  });

  it('gün İstanbul saatine göre: 23:30 ile 00:30 (TSİ) iki farklı gün', () => {
    expect(istanbulDay('2026-12-10T20:30:00Z')).toBe('2026-12-10');
    expect(istanbulDay('2026-12-10T21:30:00Z')).toBe('2026-12-11');
    const list = [s('a', 'stairs', '2026-12-10T20:00:00Z'), s('b', 'window', '2026-12-10T20:10:00Z'), s('c', 'shop', '2026-12-10T20:20:00Z'), s('d', 'sleeping', '2026-12-10T21:30:00Z')];
    expect(postcardProgress(beyoglu, list).unlocked).toBe(true);
    const utcSame = [s('a', 'stairs', '2026-12-10T10:00:00Z'), s('b', 'window', '2026-12-10T11:00:00Z'), s('c', 'shop', '2026-12-10T12:00:00Z'), s('d', 'sleeping', '2026-12-10T20:59:00Z')];
    expect(postcardProgress(beyoglu, utcSame).unlocked).toBe(false);
  });

  it('başka ilçedeki ve listede olmayan anlar sayılmaz', () => {
    const list = [
      s('a', 'stairs', DAY1),
      s('b', 'window', DAY1),
      s('c', 'shop', DAY2),
      s('d', 'sleeping', DAY2, 'kadikoy'), // başka ilçe
      s('e', 'water', DAY2), // Beyoğlu listesinde yok
    ];
    const p = postcardProgress(beyoglu, list);
    expect(p.done).toBe(3);
    expect(p.unlocked).toBe(false);
    expect(p.slots.find((x) => x.moment === 'sleeping')!.sighting).toBeNull();
    expect(sightingContribution(list[4], p)).toBe('offList');
  });

  it('en iyi eşleşme: bir kedi iki anda adaysa diğer kediler boşlukları doldurur', () => {
    // a hem stairs hem window; b yalnız stairs. Doğru eşleşme: b→stairs, a→window.
    const list = [s('a', 'stairs', DAY1), s('a', 'window', DAY2), s('b', 'stairs', DAY1), s('c', 'shop', DAY2), s('d', 'sleeping', DAY1)];
    const p = postcardProgress(beyoglu, list);
    expect(p.done).toBe(4);
    expect(p.unlocked).toBe(true);
    const by = Object.fromEntries(p.slots.map((x) => [x.moment, x.sighting?.catId]));
    expect(by.stairs).toBe('b');
    expect(by.window).toBe('a');
  });

  it('fazladan görmeler "extra" sayılır, sonucu değiştirmez', () => {
    const list = [s('a', 'stairs', DAY1), s('b', 'stairs', DAY2)];
    const p = postcardProgress(beyoglu, list);
    expect(p.done).toBe(1);
    expect(sightingContribution(list[1], p)).toBe('extra');
  });

  it('çok sayıda görmede de hızlı ve doğru', () => {
    const many: MomentSighting[] = [];
    for (let i = 0; i < 400; i++) many.push(s(`k${i % 37}`, beyoglu.moments[i % 4], new Date(Date.UTC(2026, 10, 1 + (i % 20), 8)).toISOString()));
    const t0 = Date.now();
    const p = postcardProgress(beyoglu, many);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(p.unlocked).toBe(true);
  });

  it('bütün ilçeler ve albüm sırası', () => {
    const list = [s('a', 'stairs', DAY1), s('b', 'window', DAY1b), s('c', 'shop', DAY2), s('d', 'sleeping', DAY2b), s('e', 'water', DAY1, 'kadikoy')];
    const all = allPostcards(list);
    expect(all).toHaveLength(39);
    const order = albumOrder(all);
    expect(order[0].district.id).toBe('beyoglu');
    expect(order[1].district.id).toBe('kadikoy');
    expect(order[1].started).toBe(true);
    expect(order.slice(2).every((x) => !x.started)).toBe(true);
  });
});

describe('metinler', () => {
  it('TR ve EN anahtarları aynı, boş değil', () => {
    expect(Object.keys(postcardsEn).sort()).toEqual(Object.keys(postcardsTr).sort());
    for (const [k, v] of Object.entries(postcardsEn)) expect(v.trim(), k).not.toBe('');
  });
  it('her anın, her yaka adının ve katkı türünün iki dilde metni var', () => {
    const keys = [
      ...MOMENTS.map((m) => `moment.${m}`),
      'pc.side.europe',
      'pc.side.asia',
      ...['counted', 'catUsed', 'extra', 'offList'].map((c) => `moment.${c}`),
    ];
    for (const k of keys) {
      for (const l of ['tr', 'en'] as const) expect(translate(l, k as never), `${l} ${k}`).not.toBe(k);
      expect(translate('tr', k as never)).not.toBe(translate('en', k as never));
    }
  });
});

// --- Yerel (misafir/deneme) mod: ilçe cihazda, sunucudakiyle aynı çapalardan ---
const mem = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => mem.get(k),
  set: async (k: string, v: unknown) => void mem.set(k, v),
}));

describe('yerel mod: kedi anı ve ilçe', () => {
  beforeEach(() => {
    const ls = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => ls.get(k) ?? null,
      setItem: (k: string, v: string) => void ls.set(k, v),
      removeItem: (k: string) => void ls.delete(k),
    };
  });
  const photo = new Blob(['x'], { type: 'image/jpeg' });

  it('yakalarken seçilen an saklanır, ilçe yuvarlanmış konumdan yazılır', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    expect(await st.postcardsEnabled()).toBe(true);
    const { sighting } = await st.createCat({ name: 'Pamuk', area: 'Galata', lat: 41.0256, lng: 28.9741, photo, moment: 'sleeping' });
    expect(sighting.moment).toBe('sleeping');
    expect(sighting.district).toBe('beyoglu');
    expect(sighting.district).toBe(districtFor(snapToCell({ lat: 41.0256, lng: 28.9741 })).id);
    const { sighting: s2 } = await st.createCat({ name: 'Duman', area: 'Moda', lat: 40.9836, lng: 29.0257, photo });
    expect(s2.moment).toBeNull();
    expect(s2.district).toBe('kadikoy');
    // geçersiz an saklanmaz
    const { sighting: s3 } = await st.createCat({ name: 'X', area: 'Moda', lat: 40.984, lng: 29.026, photo, moment: 'flying' as MomentId });
    expect(s3.moment).toBeNull();
  });

  it('eski kayıtlarda (an/ilçe alanı yok) ilçe okunurken hesaplanır', async () => {
    localStorage.setItem(
      'catstanbul.local.sightings',
      JSON.stringify([{ id: 'old', catId: 'c', userId: 'u', lat: 41.0058, lng: 28.9768, photoPath: null, createdAt: '2026-01-01T10:00:00Z' }]),
    );
    const { LocalStore } = await import('../src/data/localStore');
    const st = new LocalStore();
    await st.init();
    const [s0] = await st.mySightings();
    expect(s0.district).toBe('fatih');
    expect(s0.moment).toBeNull();
  });
});
