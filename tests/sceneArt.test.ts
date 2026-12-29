import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_SCENES, type SceneName, SCENES, sceneImage } from '../src/data/sceneArt';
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
  it('klasörde kullanılmayan görsel yok, ana sayfadakiler birbirinden farklı', () => {
    expect(readdirSync(resolve(root, 'public/photos/sahne')).length).toBe(NAMES.length * PARTS.length);
    expect(new Set(HOME_SCENES).size).toBe(HOME_SCENES.length);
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
