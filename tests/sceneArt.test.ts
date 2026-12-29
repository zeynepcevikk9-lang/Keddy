import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CITY_PHOTOS, GATE_PHOTO, HOME_PHOTOS } from '../src/data/cityPhotos';
import { type SceneName, SCENES, sceneImage } from '../src/data/sceneArt';
import { scenePart } from '../src/lib/dayPart';

const root = resolve(__dirname, '..');
const credits = readFileSync(resolve(root, 'CREDITS.md'), 'utf8');
const PARTS = ['morning', 'day', 'evening', 'night'] as const;
const NAMES = Object.keys(SCENES) as SceneName[];

describe('ekran görselleri', () => {
  it.each(NAMES)('%s: dört saatin dosyası da var ve küçük; künyesi yazılı', (name) => {
    for (const part of PARTS) {
      const file = resolve(root, 'public', sceneImage(name, part).src);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(200 * 1024);
    }
    // Her kaynak fotoğrafın satırında hem fotoğrafçı hem bu görselin adı geçer
    const rows = credits.split('\n  - ').filter((r) => r.includes(`\`${name}\``));
    const by = sceneImage(name, 'day').credit.replace(/^Foto: | \(ebru kolajı\)$/g, '').split(', ').map((x) => x.split(' · ')[0]);
    expect(rows.length).toBe(by.length);
    for (const who of by) expect(rows.some((r) => r.includes(who)), who).toBe(true);
  });
  it('klasörde kullanılmayan görsel yok', () => {
    expect(readdirSync(resolve(root, 'public/photos/sahne')).length).toBe(NAMES.length * PARTS.length);
  });
});

describe('giriş ve Keşfet fotoğrafları', () => {
  it.each(Object.values(CITY_PHOTOS).map((p) => [p.src, p] as const))('%s: dosyası var, küçük, künyesi CREDITS.md satırıyla aynı', (src, p) => {
    expect(statSync(resolve(root, 'public', src)).size).toBeLessThan(160 * 1024);
    const row = credits.split('\n').find((l) => l.includes(`\`${src.split('/').pop()}\``));
    expect(row, src).toBeTruthy();
    const [who, licence] = p.credit.replace('Foto: ', '').split(' · ');
    expect(row).toContain(`, ${who}, ${licence ?? 'kamu malı'}, https://commons.wikimedia.org/`);
  });
  it('her saatte birbirinden farklı fotoğraflar geçer; eklenen her fotoğraf kullanılır', () => {
    for (const part of PARTS) expect(new Set(HOME_PHOTOS[part]).size).toBeGreaterThanOrEqual(3);
    const used = new Set([...Object.values(HOME_PHOTOS).flat(), ...Object.values(GATE_PHOTO)].map((p) => p.src));
    expect(used.size).toBe(Object.keys(CITY_PHOTOS).length);
    expect(readdirSync(resolve(root, 'public/photos/sehir')).length).toBe(used.size);
  });
});

describe('görsel ve selamın zamanı', () => {
  const at = (iso: string) => scenePart(new Date(`${iso}+03:00`));
  it('sabah öğlene kadar sürer, akşam güneşle gelir, gece 23.00te başlar', () => {
    expect(['04:59', '05:00', '11:59', '12:00', '22:59', '23:00'].map((h) => at(`2027-03-21T${h}:00`))).toEqual(['night', 'morning', 'morning', 'day', 'evening', 'night']);
  });
  it('kışın akşam erken gelir ama hava kararınca hemen gece olmaz; yazın 19.00 hâlâ gündüz', () => {
    expect(['15:30', '17:00', '19:00'].map((h) => at(`2026-12-23T${h}:00`))).toEqual(['day', 'evening', 'evening']);
    expect(['19:00', '20:30'].map((h) => at(`2027-06-21T${h}:00`))).toEqual(['day', 'evening']);
  });
});
