// Seviye, bağ, görev ve rozet mantığının kapsamlı denetimi (kenar durumlar dahil).
import { describe, expect, it } from 'vitest';
import { ACCESSORIES, isUnlocked } from '../src/lib/accessories';
import {
  BOND_DAY_THRESHOLDS,
  bondLevel,
  bondProgress,
  POINTS,
  totalXp,
  unlocksFor,
  USER_TITLES,
  userLevelNumber,
  userTitle,
  xpForLevel,
} from '../src/lib/levels';
import { AREA_TIERS, areaCollections, dailyTasks, localDayKey, streak, taskProgress, TASK_IDS, TASK_TARGETS, tasksForDay } from '../src/lib/tasks';

const at = (catId: string, day: number, hour = 12, lat = 41, lng = 29) => ({
  catId,
  createdAt: new Date(2026, 11, day, hour).toISOString(),
  lat,
  lng,
});
const days = (n: number, catId = 'a') => Array.from({ length: n }, (_, i) => at(catId, i + 1));

describe('bağ seviyesi', () => {
  it('her eşikte tam olarak bir seviye atlar', () => {
    const expected = [0, 1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6];
    expected.forEach((lvl, n) => expect(bondLevel(days(n)), `${n} gün`).toBe(lvl));
    BOND_DAY_THRESHOLDS.forEach((t, i) => {
      expect(bondLevel(days(t))).toBe(i + 1);
      expect(bondLevel(days(t - 1))).toBe(i);
    });
  });
  it('aynı gün kaç kez görülürse görülsün bir gün sayılır (saat farkı önemsiz)', () => {
    expect(bondLevel([at('a', 1, 0), at('a', 1, 9), at('a', 1, 23)])).toBe(1);
  });
  it('ilerleme 0..1 arasında, seviye içinde artan ve eşikte sıfırlanan bir değerdir', () => {
    let prevLevel = 0;
    let prev = -1;
    for (let n = 0; n <= 25; n++) {
      const p = bondProgress(days(n));
      const l = bondLevel(days(n));
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
      if (l === prevLevel && l < 6) expect(p).toBeGreaterThan(prev);
      prev = p;
      prevLevel = l;
    }
    expect(bondProgress([])).toBe(0);
  });
  it('başka kedinin görmeleri bağ seviyesini etkilemez (çağıran filtreler)', () => {
    expect(bondLevel(days(4, 'a'))).toBe(3);
  });
});

describe('açılan şeyler', () => {
  it('seviye arttıkça hiçbir şey kilitlenmez', () => {
    for (let l = 0; l < 6; l++) {
      const a = unlocksFor(l);
      const b = unlocksFor(l + 1);
      for (const k of Object.keys(a) as (keyof typeof a)[]) if (a[k]) expect(b[k]).toBe(true);
    }
  });
  it('aksesuar seviyeleri kart kilitleriyle aynı (bere 3, atkı 4, simit/çay 5, fes 6)', () => {
    const lvl = Object.fromEntries(ACCESSORIES.map((a) => [a.id, a.minLevel]));
    expect(lvl).toMatchObject({ beret: 3, scarf: 4, simit: 5, tea: 5, fez: 6 });
    for (const a of ACCESSORIES) {
      expect(isUnlocked(a, a.minLevel, 20)).toBe(true);
      expect(isUnlocked(a, a.minLevel - 1, 20)).toBe(false);
    }
    expect(unlocksFor(3).hat && unlocksFor(4).scarf && unlocksFor(5).istanbulItems && unlocksFor(6).goldFrame).toBe(true);
    expect(unlocksFor(2).hat || unlocksFor(3).scarf || unlocksFor(4).istanbulItems || unlocksFor(5).goldFrame).toBe(false);
  });
});

describe('puan ve kullanıcı seviyesi', () => {
  it('ilk keşif puanı yalnızca keşfedilen kediler için', () => {
    expect(totalXp([at('a', 1), at('b', 1)], new Set(['a']))).toBe(POINTS.firstDiscovery + 2 * POINTS.newDay);
  });
  it('aynı gün aynı kediyi 10 kez görmek puanı artırmaz', () => {
    const once = totalXp([at('a', 1)], new Set());
    const many = totalXp(Array.from({ length: 10 }, (_, h) => at('a', 1, h + 8)), new Set());
    expect(many).toBe(once);
  });
  it('yeni yer bonusu: ilk yer sayılmaz, aynı yere dönmek sayılmaz, her kedi ayrı', () => {
    const s = [at('a', 1, 12, 41, 29), at('a', 2, 12, 41.01, 29), at('a', 3, 12, 41, 29), at('b', 3, 12, 41.01, 29)];
    expect(totalXp(s, new Set())).toBe(4 * POINTS.newDay + POINTS.newPlace);
  });
  it('görmelerin sırası sonucu değiştirmez', () => {
    const s = [at('a', 3, 12, 41.02), at('b', 1), at('a', 1), at('a', 2, 12, 41.01), at('b', 1, 18, 41.01)];
    expect(totalXp([...s].reverse(), new Set(['a']))).toBe(totalXp(s, new Set(['a'])));
  });
  it('seviye eşikleri ve seviye numarası birbirinin tersi (1..20), 20 en üst seviye', () => {
    for (let n = 1; n <= 20; n++) {
      expect(userLevelNumber(xpForLevel(n))).toBe(n);
      if (n > 1) expect(userLevelNumber(xpForLevel(n) - 1)).toBe(n - 1);
    }
    expect(userLevelNumber(0)).toBe(1);
    expect(userLevelNumber(1_000_000)).toBe(20);
  });
  it('unvan sınırları', () => {
    for (const u of USER_TITLES) {
      expect(userTitle(u.minXp)).toBe(u.key);
      if (u.minXp > 0) expect(userTitle(u.minXp - 1)).not.toBe(u.key);
    }
  });
});

describe('günlük görevler', () => {
  const D = (day: number) => localDayKey(new Date(2026, 11, day));
  const cats = [
    { id: 'a', area: 'Kadıköy' },
    { id: 'b', area: 'Moda' },
    { id: 'c', area: '' },
  ];
  it('bir yıl boyunca her gün 3 farklı geçerli görev, ilki hep "bir kedi gör"', () => {
    const counts = new Map<string, number>();
    for (let d = 0; d < 365; d++) {
      const ts = tasksForDay(localDayKey(new Date(2026, 0, 1 + d)));
      expect(new Set(ts).size).toBe(3);
      expect(ts[0]).toBe('seeOne');
      ts.forEach((id) => {
        expect(TASK_IDS).toContain(id);
        counts.set(id, (counts.get(id) ?? 0) + 1);
      });
    }
    // her görev yıl içinde makul sıklıkta çıkar
    for (const id of TASK_IDS) expect(counts.get(id) ?? 0).toBeGreaterThan(50);
  });
  it('ilerleme hedefi aşmaz', () => {
    const s = ['a', 'b', 'c', 'd', 'e'].map((c) => at(c, 5));
    for (const id of TASK_IDS) expect(taskProgress(id, D(5), s, cats)).toBeLessThanOrEqual(TASK_TARGETS[id]);
  });
  it('semti olmayan kedi "iki semt" görevine sayılmaz', () => {
    expect(taskProgress('twoAreas', D(5), [at('a', 5), at('c', 5)], cats)).toBe(1);
    expect(taskProgress('twoAreas', D(5), [at('a', 5), at('b', 5)], cats)).toBe(2);
  });
  it('dünkü görme bugünün görevine sayılmaz; gece yarısından sonrası yeni gündür', () => {
    expect(taskProgress('seeOne', D(6), [at('a', 5, 23)], cats)).toBe(0);
    expect(taskProgress('seeOne', D(6), [at('a', 6, 0)], cats)).toBe(1);
  });
  it('tamamlanma bilgisi ilerlemeyle tutarlı', () => {
    const ts = dailyTasks(D(5), [at('a', 5)], cats);
    ts.forEach((t) => expect(t.done).toBe(t.progress >= t.target));
  });
  it('hiç görme yokken seri 0', () => {
    expect(streak(D(5), [], cats)).toBe(0);
  });
});

describe('mahalle rozetleri', () => {
  const mk = (n: number, area = 'Balat') => Array.from({ length: n }, (_, i) => ({ id: `${area}${i}`, area }));
  it('basamak sınırları: 3 bronz, 6 gümüş, 10 altın; ödül yalnız altında', () => {
    const cats = mk(12);
    const cases: [number, string | null, boolean][] = [[0, null, false], [2, null, false], [3, 'bronze', false], [5, 'bronze', false], [6, 'silver', false], [9, 'silver', false], [10, 'gold', true], [12, 'gold', true]];
    for (const [n, tier, reward] of cases) {
      const seen = new Set(cats.slice(0, n).map((c) => c.id));
      const [col] = areaCollections(cats, seen);
      expect(col.tier, `${n} kedi`).toBe(tier);
      expect(col.rewardUnlocked).toBe(reward);
      expect(col.mine).toBe(n);
      expect(col.next?.need ?? null).toBe(AREA_TIERS.find((t) => n < t.need)?.need ?? null);
    }
  });
  it('semti boş kediler koleksiyon açmaz; yazım farkları tek semt', () => {
    const cols = areaCollections([{ id: '1', area: '' }, { id: '2', area: 'BALAT' }, { id: '3', area: ' balat ' }], new Set(['2']));
    expect(cols).toHaveLength(1);
    expect(cols[0].total).toBe(2);
  });
  it('birleşen (listeden kalkan) çift kayıt semt toplamını şişirmez', () => {
    // listCats birleşmiş kaydı döndürmez; aynı kedi iki kez sayılmaz
    const before = areaCollections(mk(3), new Set(['Balat0', 'Balat1', 'Balat2']));
    const after = areaCollections(mk(3).filter((c) => c.id !== 'Balat2'), new Set(['Balat0', 'Balat1']));
    expect(before[0].tier).toBe('bronze');
    expect(after[0].tier).toBe(null);
  });
});
