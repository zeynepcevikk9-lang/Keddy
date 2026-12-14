import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND, iconSvg, logoMark, logoSvg } from '../src/lib/logo';

const pub = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

describe('Keddy logosu', () => {
  it('public/ altındaki SVG ikonlar logo.ts ile aynı (scripts/icons.mjs ile üretilir)', () => {
    expect(pub('icon.svg')).toBe(iconSvg() + '\n');
    expect(pub('icon-maskable.svg')).toBe(iconSvg({ maskable: true }) + '\n');
    expect(pub('logo.svg')).toBe(logoSvg() + '\n');
  });

  it('logo uygulama paletini kullanır (turkuaz, simit altını, lale kırmızısı)', () => {
    const mark = logoMark();
    for (const c of [BRAND.teal, BRAND.gold, BRAND.tulip, BRAND.cream]) expect(mark).toContain(c);
    // eski mavi tema renkleri kalmadı
    expect(mark).not.toContain('#3D73B5');
  });

  it('palet CSS değişkenleriyle aynı', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').toLowerCase();
    expect(css).toContain(`--amber: ${BRAND.teal.toLowerCase()}`);
    expect(css).toContain(`--bg: ${BRAND.cream.toLowerCase()}`);
    expect(css).toContain(`--tulip: ${BRAND.tulip.toLowerCase()}`);
  });

  it('maskable ikonda zemin kenara kadar taşar', () => {
    expect(iconSvg({ maskable: true })).toContain('rx="0"');
    expect(iconSvg()).toContain('rx="116"');
  });
});
