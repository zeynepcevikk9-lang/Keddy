import { describe, expect, it } from 'vitest';
import { FIRST_AFTER_MS, GAP_MS, IDLE_MS, logVisit, MAX_PER_DAY, nextScene, SCENES, visitDue, type VisitLog, visitRoute } from '../src/lib/visitCat';

const NOW = new Date(2026, 11, 28, 12).getTime();
const EMPTY: VisitLog = { day: '', count: 0, last: 0, scene: null };
const due = (log: VisitLog, now = NOW) => visitDue(log, now, FIRST_AFTER_MS, IDLE_MS);

describe('uğrayan kedi', () => {
  it('uygulama yeni açıldıysa ya da ekrana az önce dokunulduysa gelmez', () => {
    expect(visitDue(EMPTY, NOW, FIRST_AFTER_MS - 1, IDLE_MS)).toBe(false);
    expect(visitDue(EMPTY, NOW, FIRST_AFTER_MS, IDLE_MS - 1)).toBe(false);
    expect(due(EMPTY)).toBe(true);
  });
  it('iki ziyaret arasında bekler, günde en çok üç kez gelir, ertesi gün yeniden başlar', () => {
    let log = EMPTY;
    let now = NOW;
    for (let i = 0; i < MAX_PER_DAY; i++) {
      expect(due(log, now)).toBe(true);
      log = logVisit(log, now, 'knock');
      expect(due(log, now + GAP_MS - 1)).toBe(false);
      now += GAP_MS;
    }
    expect(due(log, now)).toBe(false);
    const tomorrow = NOW + 24 * 3600_000;
    expect(due(log, tomorrow)).toBe(true);
    expect(logVisit(log, tomorrow, 'yarn').count).toBe(1);
  });
  it('aynı sahne üst üste gelmez, hepsi sırası gelince çıkar', () => {
    for (const last of SCENES) for (const r of [0, 0.4, 0.6, 0.999]) expect(nextScene(last, r)).not.toBe(last);
    expect(new Set([0, 0.4, 0.99].map((r) => nextScene(null, r))).size).toBe(3);
  });
  it('yalnızca sakin ekranlarda', () => {
    expect(['', 'map', 'explore', 'collection', 'profile', 'tasks'].every(visitRoute)).toBe(true);
    expect(['catch', 'cat', 'help', 'wrapped', 'auth', 'privacy'].some(visitRoute)).toBe(false);
  });
});
