import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOODS, ROUTES } from './guide';
import { PHOTO_SPOTS } from './photoSpots';
import { HOOD_PHOTOS, hoodPhoto, PHOTOS, ROUTE_PHOTOS, routePhoto, SPOT_PHOTOS, spotPhoto } from './placePhotos';

const root = resolve(__dirname, '../..');
const credits = readFileSync(resolve(root, 'CREDITS.md'), 'utf8');

/**
 * Henüz fotoğrafı eklenmemiş yerler (Wikimedia Commons'tan indirilmeyi bekliyor). Fotoğraf eklenince
 * buradan çıkar; listede kalıp fotoğrafı olan bir kimlik testi bozar (liste yalnızca küçülür).
 */
const PENDING = {
  hoods: ['sultanahmet', 'cihangir', 'balat', 'kadikoy', 'moda', 'ortakoy'],
  spots: ['balat-houses', 'cihangir', 'moda', 'kadikoy-pier', 'ortakoy'],
  routes: [
    'peninsula', 'cihangir-cukurcuma', 'fener-balat', 'kadikoy-moda', 'besiktas-ortakoy', 'bazaars', 'topkapi-sirkeci',
    'sultanahmet-quiet', 'kadikoy-murals', 'moda-kalamis', 'dolmabahce-besiktas', 'ortakoy-bebek', 'chora',
    'eyup-pierre-loti', 'buyukada',
  ],
};

describe('place photos', () => {
  it.each(Object.entries(PHOTOS))('%s: file exists in public/, is small and is credited', (_key, p) => {
    const file = resolve(root, 'public', p.src);
    expect(existsSync(file), p.src).toBe(true);
    expect(statSync(file).size).toBeLessThan(200 * 1024);
    expect(p.src).toMatch(/\.webp$/);
    expect(credits, `${basename(p.src)} missing from CREDITS.md`).toContain(`\`${basename(p.src)}\``);
    expect(p.credit).toMatch(/^Foto: .+ · (CC0|CC BY(-SA)? \d\.\d)$/);
  });

  it('mappings only point to known ids', () => {
    const hoodIds = new Set(HOODS.map((h) => h.id));
    const spotIds = new Set(PHOTO_SPOTS.map((s) => s.id));
    const routeIds = new Set(ROUTES.map((r) => r.id));
    for (const id of Object.keys(HOOD_PHOTOS)) expect(hoodIds.has(id), id).toBe(true);
    for (const id of Object.keys(SPOT_PHOTOS)) expect(spotIds.has(id), id).toBe(true);
    for (const id of Object.keys(ROUTE_PHOTOS)) expect(routeIds.has(id), id).toBe(true);
  });

  it('every hood, spot and route resolves to a photo (except the pending list)', () => {
    const check = (kind: keyof typeof PENDING, id: string, has: boolean) => {
      const pending = PENDING[kind].includes(id);
      expect(has, `${kind}/${id}: ${pending ? 'has a photo now, remove it from PENDING' : 'has no photo'}`).toBe(!pending);
    };
    for (const h of HOODS) check('hoods', h.id, !!hoodPhoto(h.id));
    for (const s of PHOTO_SPOTS) check('spots', s.id, !!spotPhoto(s));
    for (const r of ROUTES) check('routes', r.id, !!routePhoto(r));
  });
});
