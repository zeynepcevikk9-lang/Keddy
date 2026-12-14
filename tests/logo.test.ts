import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND, CAT_BODY, iconSvg, logoMark, logoSvg } from '../src/lib/logo';

const pub = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

describe('Keddy logosu', () => {
  it('public/ altındaki SVG ikonlar logo.ts ile aynı (scripts/icons.mjs ile üretilir)', () => {
    expect(pub('icon.svg')).toBe(iconSvg() + '\n');
    expect(pub('icon-maskable.svg')).toBe(iconSvg({ maskable: true }) + '\n');
    expect(pub('logo.svg')).toBe(logoSvg() + '\n');
  });

  it('logo tek renk damga: zeytin yeşili, eski turkuaz/mavi yok', () => {
    const mark = logoMark();
    expect(mark).toContain(BRAND.olive);
    for (const old of ['#1E7C78', '#3D73B5', '#2F5597']) expect(mark).not.toContain(old);
    expect(mark).toContain(CAT_BODY);
  });

  it('palet CSS değişkenleriyle aynı', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').toLowerCase();
    expect(css).toContain(`--amber: ${BRAND.olive.toLowerCase()}`);
    expect(css).toContain(`--bg: ${BRAND.bone.toLowerCase()}`);
    expect(css).toContain(`--text: ${BRAND.ink.toLowerCase()}`);
    expect(css).toContain(`--pink: ${BRAND.wine.toLowerCase()}`);
  });

  it('favicon halkasız, yalnızca kedi', () => {
    expect(iconSvg({ small: true })).not.toContain('seal-ring');
    expect(pub('favicon.svg')).toBe(iconSvg({ small: true }) + '\n');
  });

  it('maskable ikonda zemin kenara kadar taşar', () => {
    expect(iconSvg({ maskable: true })).toContain('rx="0"');
    expect(iconSvg()).toContain('rx="116"');
  });
});
