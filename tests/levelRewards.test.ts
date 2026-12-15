// 20 kaşif seviyesi, her seviyenin ödülü, kart temaları ve kaşif ödülü aksesuarlar.
import { describe, expect, it } from 'vitest';
import { accessoryById, ACCESSORIES, isUnlocked, visibleWorn } from '../src/lib/accessories';
import { resolveTheme } from '../src/lib/cardTheme';
import { levelsEn, levelsTr } from '../src/locales/levels';
import { LEVEL_REWARDS, LEVEL_XP, levelProgress, MAX_LEVEL, nextReward, profileFrame, rewardsAt, unlockedRewards, userLevelNumber, xpForLevel } from '../src/lib/levels';

describe('kaşif seviyeleri', () => {
  it('20 seviye, puan eşikleri artan ve aralar büyüyor', () => {
    expect(MAX_LEVEL).toBe(20);
    expect(LEVEL_XP[0]).toBe(0);
    for (let i = 1; i < LEVEL_XP.length; i++) {
      expect(LEVEL_XP[i]).toBeGreaterThan(LEVEL_XP[i - 1]);
      if (i > 1) expect(LEVEL_XP[i] - LEVEL_XP[i - 1]).toBeGreaterThanOrEqual(LEVEL_XP[i - 1] - LEVEL_XP[i - 2]);
    }
  });
  it('her seviyenin en az bir ödülü var, hepsi metinli', () => {
    for (let n = 1; n <= MAX_LEVEL; n++) expect(rewardsAt(n).length, `seviye ${n}`).toBeGreaterThan(0);
    for (const r of LEVEL_REWARDS) {
      const key = (r.kind === 'title' ? `lvtitle.${r.id}` : r.kind === 'theme' ? `theme.${r.id}` : r.kind === 'frame' ? `frame.${r.id}` : `acc.${r.id}`) as keyof typeof levelsTr;
      if (r.kind !== 'accessory' || key in levelsTr) {
        expect(levelsTr[key], key).toBeTruthy();
        expect(levelsEn[key], key).toBeTruthy();
      }
    }
  });
  it('ödül aksesuarları gerçekten var ve kaşif seviyesine bağlı', () => {
    for (const r of LEVEL_REWARDS.filter((x) => x.kind === 'accessory')) {
      const a = accessoryById(r.id)!;
      expect(a, r.id).toBeTruthy();
      expect(a.minUserLevel).toBe(r.level);
      expect(isUnlocked(a, 1, r.level)).toBe(true);
      expect(isUnlocked(a, 6, r.level - 1)).toBe(false);
    }
    // eski bağ aksesuarları kaşif seviyesinden etkilenmez
    expect(isUnlocked(accessoryById('beret')!, 3, 1)).toBe(true);
    expect(ACCESSORIES.filter((a) => a.minUserLevel).length).toBe(10);
  });
  it('kilidi açılmamış ödül aksesuarı kartta görünmez', () => {
    const worn = [{ id: 'crown', x: 50, y: 10, size: 30 }, { id: 'nazar', x: 50, y: 60, size: 16 }];
    expect(visibleWorn(worn, 1, 3).map((w) => w.id)).toEqual(['nazar']);
    expect(visibleWorn(worn, 1, 19).map((w) => w.id)).toEqual(['crown', 'nazar']);
  });
  it('ilerleme ve sıradaki ödül', () => {
    expect(levelProgress(0)).toMatchObject({ level: 1, from: 0, to: 40, left: 40, max: false });
    expect(levelProgress(70).frac).toBeCloseTo(0.5);
    expect(levelProgress(6000)).toMatchObject({ level: 20, frac: 1, left: 0, max: true });
    expect(levelProgress(99999).level).toBe(20);
    expect(nextReward(1)?.level).toBe(2);
    expect(nextReward(20)).toBeNull();
    expect(userLevelNumber(xpForLevel(7))).toBe(7);
  });
  it('profil çerçevesi en iyi açılmış çerçeve', () => {
    expect(profileFrame(6)).toBeNull();
    expect(profileFrame(7)).toBe('bronze');
    expect(profileFrame(16)).toBe('silver');
    expect(profileFrame(20)).toBe('gold');
  });
  it('kart teması: kilitli seçim açılmış en son temaya düşer', () => {
    expect(unlockedRewards(1, 'theme').map((r) => r.id)).toEqual(['cream']);
    expect(resolveTheme(null, 1)).toBe('cream');
    expect(resolveTheme('gold', 5)).toBe('sea');
    expect(resolveTheme('cotton', 5)).toBe('cotton');
    expect(resolveTheme('yok', 20)).toBe('gold');
  });
});
