import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE, CAT_BODY, LOGO_INK, iconSvg, logoMark, logoSvg } from '../src/lib/logo';

const pub = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

describe('Keddy logosu', () => {
  it('public/ altındaki SVG ikonlar logo.ts ile aynı (scripts/icons.mjs ile üretilir)', () => {
    expect(pub('icon.svg')).toBe(iconSvg() + '\n');
    expect(pub('icon-maskable.svg')).toBe(iconSvg({ maskable: true }) + '\n');
    expect(pub('logo.svg')).toBe(logoSvg() + '\n');
  });

  it('logo: tek renk sade kedi silüeti (çizgi film yüz yok)', () => {
    const mark = logoMark();
    expect(mark).toContain(CAT_BODY);
    expect(mark).toContain(LOGO_INK);
    expect(mark).not.toContain('<ellipse');
    expect(mark).not.toContain('gradient');
  });

  it('palet CSS değişkenleriyle aynı', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').toLowerCase();
    expect(css).toContain(`--sea: ${PALETTE.sea}`);
    expect(css).toContain(`--sand: ${PALETTE.sand}`);
    expect(css).toContain(`--ink: ${PALETTE.ink}`);
    expect(css).toContain(`--coral: ${PALETTE.coral}`);
    expect(css).toContain(`--gold: ${PALETTE.gold}`);
    const theme = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8').toLowerCase();
    expect(theme).toContain(`--color-brand-primary: ${PALETTE.sea}`);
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
