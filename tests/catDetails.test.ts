import { describe, expect, it, vi } from 'vitest';
import { DICTS } from '../src/i18n';
import { greetingKey, greetingPart } from '../src/lib/greetings';
import { pawFill } from '../src/lib/pawStreak';

describe('seri patisi', () => {
  it('seri uzadıkça dolar, bir haftada tamamlanır', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 40].map(pawFill)).toEqual([0, 1, 2, 3, 3, 4, 4, 5, 5]);
  });
});

describe('karşılama cümlesi', () => {
  it('saate göre grup', () => {
    expect([4, 5, 11, 12, 17, 18, 22, 23, 0].map(greetingPart)).toEqual(['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night']);
  });
  it('gün içinde aynı, üç günde üç ayrı cümle; hepsinin TR ve EN metni var', () => {
    const days = ['2026-12-31', '2027-01-01', '2027-01-02'];
    for (const h of [8, 14, 20, 1]) {
      const keys = days.map((d) => greetingKey(h, d));
      expect(new Set(keys).size).toBe(3);
      for (const k of keys) {
        expect(DICTS.tr[k]).toBeTruthy();
        expect(DICTS.en[k]).toBeTruthy();
      }
    }
  });
});

describe('ses ve titreşim', () => {
  it('ses ayarı ya da "Animasyonları azalt" kapatır', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) });
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    const { buzz, feelOn, setSoundPref } = await import('../src/lib/feel');
    const { setCalmPref } = await import('../src/lib/motion');
    expect(feelOn()).toBe(true);
    buzz(15);
    setSoundPref(false);
    buzz(15);
    setSoundPref(true);
    setCalmPref(true);
    expect(feelOn()).toBe(false);
    buzz(15);
    expect(vibrate).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
