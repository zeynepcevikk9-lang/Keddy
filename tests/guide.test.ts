import { describe, expect, it } from 'vitest';
import { HOODS, hoodById, routeArea, routeFerryMinutes, routeHue, routeMeters, routeMinutes, ROUTE_THEMES, ROUTES, routesNear, routesWithTheme } from '../src/data/guide';
import { distanceMeters, inIstanbul } from '../src/lib/geo';
import { PASSPORT_STOPS } from '../src/lib/passport';
import { exploreEn, exploreTr } from '../src/locales/explore';

describe('Keşfet rehberi', () => {
  it('her semt bir pasaport durağıdır (harita #/map/<id> ile oraya uçar)', () => {
    for (const h of HOODS) expect(PASSPORT_STOPS.some((s) => s.id === h.id)).toBe(true);
  });

  it('her metnin iki dilde karşılığı var', () => {
    for (const h of HOODS) for (const x of [h.tagline, h.story, h.transport, ...h.tips]) expect(x.tr && x.en).toBeTruthy();
    for (const r of ROUTES) for (const x of [r.title, r.summary, ...r.stops.map((s) => s.note)]) expect(x.tr && x.en && x.tr !== x.en, r.id).toBeTruthy();
    expect(Object.keys(exploreEn).sort()).toEqual(Object.keys(exploreTr).sort());
  });

  it('rotalar İstanbul içinde, semtine yakın ve yürünebilir', () => {
    for (const r of ROUTES) {
      expect(r.hood || r.area, r.id).toBeTruthy();
      expect(routeArea(r), r.id).toBeTruthy();
      expect(routeHue(r), r.id).toBeTruthy();
      if (r.hood) {
        expect(hoodById(r.hood), r.id).toBeTruthy();
        const stop = PASSPORT_STOPS.find((s) => s.id === r.hood)!;
        for (const s of r.stops) expect(distanceMeters(s, stop), `${r.id}/${s.name}`).toBeLessThan(2500);
      }
      expect(r.stops.length).toBeGreaterThanOrEqual(3);
      expect(r.stops[0].by, `${r.id} ilk durak vapur olamaz`).toBeUndefined();
      for (const s of r.stops) expect(inIstanbul(s), `${r.id}/${s.name}`).toBe(true);
      for (let i = 1; i < r.stops.length; i++) {
        const d = distanceMeters(r.stops[i - 1], r.stops[i]);
        // yürüyüş ayakları kısa; vapur ayakları gerçek bir karşıya geçiş
        if (r.stops[i].by === 'ferry') expect(d, `${r.id} #${i}`).toBeGreaterThan(1500);
        else expect(d, `${r.id} #${i}`).toBeLessThan(1500);
      }
      expect(routeMeters(r)).toBeGreaterThan(300);
      expect(routeMeters(r)).toBeLessThan(6000);
      expect(routeMinutes(r)).toBeGreaterThanOrEqual(30);
      expect(routeMinutes(r)).toBeLessThanOrEqual(180);
    }
  });

  it('rota kimlikleri ve durak adları benzersiz', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    for (const r of ROUTES) expect(new Set(r.stops.map((s) => s.name)).size, r.id).toBe(r.stops.length);
  });

  it('turistler için bol rota: her temada en az 3, her zorlukta en az 1', () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(20);
    for (const th of ROUTE_THEMES) expect(routesWithTheme(th).length, th).toBeGreaterThanOrEqual(3);
    for (const lv of ['easy', 'moderate', 'hard'] as const) expect(ROUTES.some((r) => r.level === lv), lv).toBe(true);
    for (const r of ROUTES) {
      expect(r.themes.length, r.id).toBeGreaterThan(0);
      for (const th of r.themes) expect(ROUTE_THEMES).toContain(th);
    }
    expect(routesWithTheme('all')).toHaveLength(ROUTES.length);
  });

  it('vapur ayağı yürüyüşe sayılmaz ama süreye eklenir', () => {
    const r = ROUTES.find((x) => x.id === 'two-continents')!;
    const ferry = routeFerryMinutes(r);
    expect(ferry).toBeGreaterThan(20);
    expect(ferry).toBeLessThan(45);
    expect(routeMeters(r)).toBeLessThan(2000);
    expect(routeFerryMinutes(ROUTES.find((x) => x.id === 'peninsula')!)).toBe(0);
  });

  it('konuma göre en yakın rota önce gelir', () => {
    const kadikoy = { lat: 40.9905, lng: 29.0245 };
    expect(routesNear(kadikoy)[0].route.id).toBe('kadikoy-moda');
    const galata = { lat: 41.0262, lng: 28.974 };
    expect(routesNear(galata)[0].route.id).toBe('galata-stairs');
  });
});
