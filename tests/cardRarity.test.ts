import { describe, expect, it } from 'vitest';
import { cardNumbers, fmtCardNo, nextRarity, rarityFor, rarityRank } from '../src/lib/cardRarity';
import { cardsEn, cardsTr } from '../src/locales/cards';

describe('kart nadirliği', () => {
  it('bağ seviyesinden gelir', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(rarityFor)).toEqual(['common', 'common', 'common', 'uncommon', 'uncommon', 'rare', 'legendary']);
    expect(rarityRank('common')).toBe(1);
    expect(rarityRank('legendary')).toBe(4);
  });

  it('bir sonraki nadirliğe kalan farklı gün sayısı', () => {
    expect(nextRarity(1, 1)).toEqual({ rarity: 'uncommon', days: 3, need: 4 }); // bağ 3 = 4 gün
    expect(nextRarity(4, 7)).toEqual({ rarity: 'rare', days: 5, need: 12 }); // bağ 5 = 12 gün
    expect(nextRarity(5, 12)).toEqual({ rarity: 'legendary', days: 8, need: 20 }); // bağ 6 = 20 gün
    expect(nextRarity(6, 25)).toBeNull();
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
