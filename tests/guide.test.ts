import { describe, expect, it } from 'vitest';
import { HOODS, hoodById, routeMeters, routeMinutes, ROUTES, routesNear } from '../src/data/guide';
import { distanceMeters, inIstanbul } from '../src/lib/geo';
import { PASSPORT_STOPS } from '../src/lib/passport';
import { exploreEn, exploreTr } from '../src/locales/explore';

describe('Keşfet rehberi', () => {
  it('her semt bir pasaport durağıdır (harita #/map/<id> ile oraya uçar)', () => {
    for (const h of HOODS) expect(PASSPORT_STOPS.some((s) => s.id === h.id)).toBe(true);
  });

  it('her metnin iki dilde karşılığı var', () => {
    for (const h of HOODS) for (const x of [h.tagline, h.story, h.transport, ...h.tips]) expect(x.tr && x.en).toBeTruthy();
    for (const r of ROUTES) for (const x of [r.title, r.summary, ...r.stops.map((s) => s.note)]) expect(x.tr && x.en).toBeTruthy();
    expect(Object.keys(exploreEn).sort()).toEqual(Object.keys(exploreTr).sort());
  });

  it('rotalar İstanbul içinde, semtine yakın ve yürünebilir', () => {
    for (const r of ROUTES) {
      const hood = hoodById(r.hood);
      expect(hood, r.id).toBeTruthy();
      const stop = PASSPORT_STOPS.find((s) => s.id === r.hood)!;
      expect(r.stops.length).toBeGreaterThanOrEqual(3);
      for (const s of r.stops) {
        expect(inIstanbul(s), `${r.id}/${s.name}`).toBe(true);
        expect(distanceMeters(s, stop), `${r.id}/${s.name}`).toBeLessThan(2500);
      }
      for (let i = 1; i < r.stops.length; i++) expect(distanceMeters(r.stops[i - 1], r.stops[i]), `${r.id} #${i}`).toBeLessThan(1500);
      expect(routeMeters(r)).toBeGreaterThan(300);
      expect(routeMeters(r)).toBeLessThan(6000);
      expect(routeMinutes(r)).toBeGreaterThanOrEqual(30);
      expect(routeMinutes(r)).toBeLessThanOrEqual(180);
    }
  });

  it('konuma göre en yakın rota önce gelir', () => {
    const kadikoy = { lat: 40.9905, lng: 29.0245 };
    expect(routesNear(kadikoy)[0].route.id).toBe('kadikoy-moda');
    const galata = { lat: 41.0262, lng: 28.974 };
    expect(routesNear(galata)[0].route.id).toBe('galata-stairs');
  });
});
