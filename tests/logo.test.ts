import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { iconSvg, logoMark, logoSvg } from '../src/lib/logo';

const pub = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

describe('Keddy logosu', () => {
  it('public/ altındaki SVG ikonlar logo.ts ile aynı (scripts/icons.mjs ile üretilir)', () => {
    expect(pub('icon.svg')).toBe(iconSvg() + '\n');
    expect(pub('icon-maskable.svg')).toBe(iconSvg({ maskable: true }) + '\n');
    expect(pub('logo.svg')).toBe(logoSvg() + '\n');
  });

  it('iki ton farklı renklerle çizilir', () => {
    expect(logoMark('blue')).toContain('#3D73B5');
    expect(logoMark('cream')).toContain('#FBFAF7');
    expect(logoMark('blue')).not.toBe(logoMark('cream'));
  });

  it('maskable ikonda zemin kenara kadar taşar', () => {
    expect(iconSvg({ maskable: true })).toContain('rx="0"');
    expect(iconSvg()).toContain('rx="116"');
  });
});
