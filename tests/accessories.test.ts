import { describe, expect, it } from 'vitest';
import { ACCESSORIES, accessoryById, isUnlocked, moveWorn, resizeWorn, rotateWorn, toggleWorn, visibleWorn } from '../src/lib/accessories';
import { BOND_DAY_THRESHOLDS } from '../src/lib/levels';

describe('accessories', () => {
  it('unlock by bond level: beret 3, scarf 4, simit and tea 5, fez 6', () => {
    const lv = (id: string) => accessoryById(id)!.minLevel;
    expect([lv('beret'), lv('scarf'), lv('simit'), lv('tea'), lv('fez')]).toEqual([3, 4, 5, 5, 6]);
    expect(isUnlocked(accessoryById('beret')!, 2)).toBe(false);
    expect(isUnlocked(accessoryById('beret')!, 3)).toBe(true);
    for (const a of ACCESSORIES) expect(a.minLevel).toBeLessThanOrEqual(BOND_DAY_THRESHOLDS.length);
  });
  it('one item per slot: wearing the fez takes off the beret', () => {
    let w = toggleWorn([], 'beret');
    w = toggleWorn(w, 'scarf');
    w = toggleWorn(w, 'fez');
    expect(w.map((x) => x.id).sort()).toEqual(['fez', 'scarf']);
    expect(toggleWorn(w, 'scarf').map((x) => x.id)).toEqual(['fez']);
  });
  it('move and resize stay within bounds', () => {
    let w = toggleWorn([], 'simit');
    w = moveWorn(w, 'simit', 120, -5);
    expect(w[0]).toMatchObject({ x: 100, y: 0 });
    expect(resizeWorn(w, 'simit', 500)[0].size).toBe(90);
    expect(resizeWorn(w, 'simit', 1)[0].size).toBe(8);
  });
  it('rotation wraps to -180..180 and is optional', () => {
    const w = toggleWorn([], 'fez');
    expect(w[0].rot).toBeUndefined();
    expect(rotateWorn(w, 'fez', 190)[0].rot).toBe(-170);
    expect(rotateWorn(w, 'fez', -45)[0].rot).toBe(-45);
  });
  it('hides items above the current level', () => {
    const w = toggleWorn(toggleWorn([], 'beret'), 'fez');
    expect(visibleWorn(w, 5)).toEqual([]);
    expect(visibleWorn(toggleWorn([], 'beret'), 3)).toHaveLength(1);
  });
});
