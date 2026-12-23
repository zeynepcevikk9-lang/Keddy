import { describe, expect, it } from 'vitest';
import { cardNumbers, cardRarity, fmtCardNo, hoodRaised, hoodsSeen, nextRarity, rarityRank } from '../src/lib/cardRarity';
import { cardsEn, cardsTr } from '../src/locales/cards';

const cats = [...Array(12)].map((_, i) => ({ id: `m${i}`, area: i % 2 ? 'Moda' : ' MODA ' }));
cats.push({ id: 'b0', area: 'Balat' }, { id: 'x', area: '' });
const see = (id: string, day: number, month = '2027-03') => ({ catId: id, createdAt: `${month}-${String(day).padStart(2, '0')}T09:00:00Z` });
const moda = (n: number, day = 1) => [...Array(n)].map((_, i) => see(`m${i}`, day));
const rarity = (list: ReturnType<typeof see>[], id = 'm0', area = 'moda') => cardRarity(hoodsSeen(cats, list).get(area), list.filter((s) => s.catId === id));

describe('kart nadirliği', () => {
  it('semtte görülen farklı kediyle yükselir: 3, 6, 10', () => {
    expect([1, 2, 3, 5, 6, 9].map((n) => rarity(moda(n)))).toEqual(['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare']);
    expect(rarity([...moda(9), see('m9', 2)])).toBe('legendary');
    expect([rarityRank('common'), rarityRank('legendary')]).toEqual([1, 4]);
  });
  it('Efsane bir günde toplanamaz; başka gün tanıdık bir kedi de yeter', () => {
    expect(rarity(moda(12))).toBe('rare');
    expect(rarity([...moda(12), see('m0', 2)])).toBe('legendary');
  });
  it('aynı kediyi tekrar görmek kartı yükseltmez; başka semt ve semtsiz kedi sayılmaz', () => {
    expect(rarity([...Array(25)].map((_, i) => see('m0', i + 1)))).toBe('common');
    const list = [...moda(10), see('b0', 2), see('x', 3)];
    expect(rarity(list, 'b0', 'balat')).toBe('common');
    expect(rarity(list, 'x', '')).toBe('common');
    expect(cardRarity({ cats: 10, days: 5 }, [])).toBe('common'); // tanışılmamış kedi
  });
  it('eski kuralla yükselmiş kart geri düşmez', () => {
    const old = (n: number) => [...Array(n)].map((_, i) => see('b0', i + 1, '2026-12'));
    expect([3, 4, 12, 20].map((n) => rarity(old(n), 'b0', 'balat'))).toEqual(['common', 'uncommon', 'rare', 'legendary']);
  });
  it('sonraki basamak', () => {
    expect(nextRarity('common', { cats: 2, days: 1 })).toEqual({ rarity: 'uncommon', have: 2, need: 3, anotherDay: false });
    expect(nextRarity('rare', { cats: 11, days: 1 })).toEqual({ rarity: 'legendary', have: 10, need: 10, anotherDay: true });
    expect(nextRarity('rare', { cats: 1, days: 12 })).toMatchObject({ have: 1, need: 10, anotherDay: false }); // eski kuralla yükselmiş
    expect(nextRarity('legendary', { cats: 10, days: 2 })).toBeNull();
  });
  it('açılış yalnızca semtin basamağı geçilince', () => {
    const raised = (list: ReturnType<typeof see>[], id: string) => hoodRaised(cats, list, id);
    expect(raised([...moda(2), see('m2', 2)], 'm2')).toBe('uncommon');
    expect(raised([...moda(3), see('m3', 2)], 'm3')).toBeNull();
    expect(raised([...moda(3), see('m0', 2)], 'm0')).toBeNull();
    expect(raised([...moda(10), see('m0', 2)], 'm0')).toBe('legendary');
  });
});

describe('kart numarası', () => {
  it('ilk karşılaşma sırası, eşitlikte kimliğe göre', () => {
    const n = cardNumbers([
      { catId: 'b', createdAt: '2026-12-02T10:00:00Z' },
      { catId: 'a', createdAt: '2026-12-03T10:00:00Z' },
      { catId: 'b', createdAt: '2026-12-01T10:00:00Z' },
      { catId: 'c', createdAt: '2026-12-03T10:00:00Z' },
    ]);
    expect([...n.entries()]).toEqual([['b', 1], ['a', 2], ['c', 3]]);
    expect(fmtCardNo(7)).toBe('007');
  });

  it('İngilizce metinler eksiksiz', () => {
    expect(Object.keys(cardsEn).sort()).toEqual(Object.keys(cardsTr).sort());
  });
});

describe('fmtCardNo', () => {
  it('koleksiyondaki kart üç haneli, tanışılmamış kedi çizgi', () => {
    expect(fmtCardNo(7)).toBe('007');
    expect(fmtCardNo(123)).toBe('123');
    expect(fmtCardNo(0)).toBe('—');
  });
});
