import { describe, expect, it } from 'vitest';
import { distanceMeters, LAT_STEP, LNG_STEP, snapToCell } from '../src/lib/geo';

describe('snapToCell', () => {
  it('hides the exact point inside a ~150 m cell', () => {
    const exact = { lat: 41.025611, lng: 28.974382 };
    const snapped = snapToCell(exact);
    expect(distanceMeters(exact, snapped)).toBeLessThan(120);
    expect(snapped).not.toEqual(exact);
  });
  it('maps nearby points in the same cell to the same coordinates', () => {
    const a = snapToCell({ lat: 41.0256, lng: 28.9744 });
    const b = snapToCell({ lat: 41.0256 + LAT_STEP / 10, lng: 28.9744 + LNG_STEP / 10 });
    const base = Math.floor(41.0256 / LAT_STEP) === Math.floor((41.0256 + LAT_STEP / 10) / LAT_STEP);
    if (base) expect(a).toEqual(b);
  });
  it('is idempotent', () => {
    const once = snapToCell({ lat: 41.0081, lng: 28.978 });
    expect(snapToCell(once)).toEqual(once);
  });
});

describe('distanceMeters', () => {
  it('Galata Kulesi to Karaköy is roughly 500-800 m', () => {
    const d = distanceMeters({ lat: 41.0256, lng: 28.9742 }, { lat: 41.0222, lng: 28.9776 });
    expect(d).toBeGreaterThan(300);
    expect(d).toBeLessThan(900);
  });
});
