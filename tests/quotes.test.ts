import { describe, expect, it } from 'vitest';
import { QUOTES, quoteForCat } from '../src/lib/quotes';

describe('quotes', () => {
  it('every quote has TR and EN text', () => {
    for (const q of QUOTES) {
      expect(q.tr.length).toBeGreaterThan(5);
      expect(q.en.length).toBeGreaterThan(5);
    }
  });
  it('same cat gets the same base quote for everyone', () => {
    expect(quoteForCat('cat-123', 1).id).toBe(quoteForCat('cat-123', 1).id);
    expect(quoteForCat('cat-123', 3).minBond).toBe(1);
  });
  it('family level unlocks new lines', () => {
    expect(quoteForCat('cat-123', 5).minBond).toBe(5);
  });
});
