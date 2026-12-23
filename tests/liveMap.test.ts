import { describe, expect, it, vi } from 'vitest';

vi.mock('leaflet', () => ({ default: {} }));
const { ferriesRunning, FERRY_LINES, ferryAt } = await import('../src/lib/ferry');
const { mapLight, sunAltitude } = await import('../src/lib/daylight');

describe('günün ışığı', () => {
  it('güneş yüksekliği İstanbul için doğru (gündönümü, öğle)', () => {
    expect(sunAltitude(new Date('2026-06-21T10:06:00Z'))).toBeCloseTo(72.4, 0);
    expect(sunAltitude(new Date('2026-12-21T10:02:00Z'))).toBeCloseTo(25.5, 0);
    expect(Math.abs(sunAltitude(new Date('2026-12-23T14:39:00Z')))).toBeLessThan(2); // 17:39 gün batımı
  });
  it('gündüz ton yok, gece hafif; ani sıçrama yok', () => {
    expect(mapLight(new Date('2026-06-21T10:00:00Z')).opacity).toBe(0);
    expect(mapLight(new Date('2026-12-22T00:00:00Z')).opacity).toBe(0.2);
    let prev = mapLight(new Date('2026-12-23T00:00:00Z')).opacity;
    for (let m = 5; m < 1440; m += 5) {
      const o = mapLight(new Date(Date.parse('2026-12-23T00:00:00Z') + m * 60_000)).opacity;
      expect(Math.abs(o - prev)).toBeLessThan(0.03);
      prev = o;
    }
  });
});

describe('vapurlar', () => {
  const line = FERRY_LINES[0];
  const end = line.path[line.path.length - 1];
  it('iskeleden iskeleye gider, bekler ve geri döner', () => {
    expect(ferryAt(line, 0)).toMatchObject({ lat: line.path[0][0], lng: line.path[0][1], west: false });
    for (const s of [line.crossS, line.crossS + line.dockS - 1]) {
      expect(ferryAt(line, s).lat).toBeCloseTo(end[0], 6);
      expect(ferryAt(line, s).lng).toBeCloseTo(end[1], 6);
    }
    expect(ferryAt(line, line.crossS + line.dockS + line.crossS / 2).west).toBe(true);
    expect(ferryAt(line, 2 * (line.crossS + line.dockS)).lng).toBeCloseTo(line.path[0][1], 6);
  });
  it('gece sefer yok (İstanbul saati)', () => {
    expect(ferriesRunning(new Date('2026-12-23T01:00:00Z'))).toBe(false);
    expect(ferriesRunning(new Date('2026-12-23T09:00:00Z'))).toBe(true);
    expect(ferriesRunning(new Date('2026-12-23T20:30:00Z'))).toBe(false);
  });
});
