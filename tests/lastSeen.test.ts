import { describe, expect, it, vi } from 'vitest';
import { loadSeen } from '../src/lib/lastSeen';

describe('son bilinen değer', () => {
  it('aynı anda ve hemen ardından istenince tek istek gider', async () => {
    const load = vi.fn(async () => 7);
    expect(await Promise.all([loadSeen('a', load), loadSeen('a', load)])).toEqual([7, 7]);
    expect(await loadSeen('a', load)).toBe(7);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('eskiyince yeniden istenir', async () => {
    const load = vi.fn(async () => 1);
    await loadSeen('b', load);
    await loadSeen('b', load, Date.now() + 61_000);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('hata saklanmaz, sonraki deneme yeniden ister', async () => {
    await expect(loadSeen('c', () => Promise.reject(new Error('ağ')))).rejects.toThrow('ağ');
    expect(await loadSeen('c', async () => 3)).toBe(3);
  });
});
