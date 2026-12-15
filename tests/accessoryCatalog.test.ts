// Aksesuar kataloğu, kategoriler, galeri yasağı ve yeşilsiz palet.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESSORIES, bySlot, SLOTS, toggleWorn } from '../src/lib/accessories';
import { translate } from '../src/i18n';

describe('aksesuar kataloğu', () => {
  it('her kategori dolu, kimlikler tekil, hepsinin TR/EN adı var', () => {
    expect(ACCESSORIES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
    for (const s of SLOTS) expect(bySlot(s).length, s).toBeGreaterThanOrEqual(3);
    for (const a of ACCESSORIES) {
      expect(SLOTS).toContain(a.slot);
      for (const l of ['tr', 'en'] as const) expect(translate(l, `acc.${a.id}` as never), `${l} ${a.id}`).not.toBe(`acc.${a.id}`);
    }
  });
  it('gözlük ayrı kategori: şapkayla birlikte takılır, iki gözlük birlikte takılmaz', () => {
    let w = toggleWorn([], 'beret');
    w = toggleWorn(w, 'glasses');
    expect(w.map((x) => x.id).sort()).toEqual(['beret', 'glasses']);
    w = toggleWorn(w, 'sunglasses');
    expect(w.map((x) => x.id).sort()).toEqual(['beret', 'sunglasses']);
  });
});

describe('yakalama yalnızca kamerayla', () => {
  it('Yakala ekranında galeri seçici yok: her dosya girişi capture taşır', () => {
    const src = readFileSync('src/screens/CatchScreen.tsx', 'utf8');
    const inputs = src.match(/<input[^>]*type="file"[^>]*>/g) ?? [];
    for (const i of inputs) expect(i).toContain('capture=');
    expect(src).toContain('getUserMedia');
  });
});

describe('palet', () => {
  it('arayüzde yeşil/zeytin/nane tonu yok', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx|css)$/.test(f)) files.push(p);
      }
    };
    walk('src');
    files.push('index.html', 'vite.config.ts');
    const greens: string[] = [];
    for (const f of files) {
      for (const m of readFileSync(f, 'utf8').matchAll(/#([0-9a-fA-F]{6})\b/g)) {
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
        let h = 0;
        if (max !== min) h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
        h = (h * 60 + 360) % 360;
        if (h >= 65 && h <= 180 && s > 0.15 && l > 0.08 && l < 0.97) greens.push(`${f}: #${m[1]}`);
      }
    }
    expect(greens).toEqual([]);
  });
});
