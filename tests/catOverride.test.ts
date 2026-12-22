import { describe, expect, it } from 'vitest';
import { OVERRIDE_LIMIT, canOverride, recordOverride } from '../src/lib/catOverride';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('kedi onayı sınırı', () => {
  it('günde en çok OVERRIDE_LIMIT onay', () => {
    const s = mem();
    const now = Date.UTC(2026, 11, 21, 12);
    for (let i = 0; i < OVERRIDE_LIMIT; i++) {
      expect(canOverride(s, now + i)).toBe(true);
      recordOverride(s, now + i);
    }
    expect(canOverride(s, now + 10)).toBe(false);
  });
  it('24 saat sonra hak geri gelir', () => {
    const s = mem();
    const now = Date.UTC(2026, 11, 21, 12);
    for (let i = 0; i < OVERRIDE_LIMIT; i++) recordOverride(s, now);
    expect(canOverride(s, now + 24 * 60 * 60 * 1000 + 1)).toBe(true);
  });
  it('bozuk kayıtta sınır sıfırlanır', () => {
    const s = mem();
    s.setItem('keddy.catOverrides', '{bozuk');
    expect(canOverride(s)).toBe(true);
  });
});
