import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BAD_EXACT,
  BAD_JOINED,
  BAD_PREFIX,
  cleanName,
  foldName,
  isNameKing,
  istanbulDays,
  nameEventsSince,
  nameProblem,
  renameBlock,
  type RenameStatus,
} from '../src/lib/catNames';
import { ruleError } from '../src/lib/matching';

const sql = readFileSync(new URL('../supabase/migrations/0016_cat_renames.sql', import.meta.url), 'utf8');
function sqlList(tag: string): string[] {
  const line = sql.split('\n').find((l) => l.includes(`-- name-filter:${tag}`));
  if (!line) throw new Error(`no ${tag} list in SQL`);
  return [...line.slice(line.indexOf('array['), line.lastIndexOf(']')).matchAll(/'([^']*)'/g)].map((m) => m[1]);
}

describe('uygunsuz isim süzgeci', () => {
  it('SQL ile aynı listeler', () => {
    expect(sqlList('exact')).toEqual(BAD_EXACT);
    expect(sqlList('prefix')).toEqual(BAD_PREFIX);
    expect(sqlList('joined')).toEqual(BAD_JOINED);
  });
  it('liste sözcükleri katlanmış biçimde', () => {
    for (const w of [...BAD_EXACT, ...BAD_PREFIX, ...BAD_JOINED]) expect(foldName(w)).toBe(w);
  });
  it('masum isimler geçer', () => {
    for (const n of ['Pamuk Hanım', 'Yaramaz', 'Sıkıcı', 'Duman Bey', 'Minnoş', 'Şükrü', 'Tarçın', 'Amina', 'Sarıkız', 'Kara Kedi 2', 'O’Malley', 'Mr. Whiskers', 'Gofret-Bey', 'Sikke', 'Pisik'])
      expect(nameProblem(n), n).toBeNull();
  });
  it('küfür ve kaçamak yazımlar takılır', () => {
    for (const n of ['orospu', 'SİKTİR', 's1kt1r', 'Siktir git', 'fuuuuck', 'o r o s p u', 'f.u.c.k', 'amk', 'Bitch', 'YARRAK', 'p1ç', 'göt', 'pezevenk', 'gotveren kedi', 'motherfucker', 'ibneler', 'porno'])
      expect(nameProblem(n), n).toBe('bad');
  });
  it('uzunluk, karakter ve bağlantı', () => {
    expect(nameProblem(' a ')).toBe('short');
    expect(nameProblem('a'.repeat(25))).toBe('long');
    expect(nameProblem('a'.repeat(30), 40)).toBeNull();
    expect(nameProblem('kedi.com')).toBe('chars');
    expect(nameProblem('www.kedi')).toBe('chars');
    expect(nameProblem('<b>Kedi</b>')).toBe('chars');
    expect(nameProblem('1234')).toBe('chars');
    expect(nameProblem('Kedi 😺')).toBe('chars');
  });
  it('boşluklar temizlenir', () => {
    expect(cleanName('  Duman   Bey ')).toBe('Duman Bey');
  });
});

const DAY = 86_400_000;
const now = new Date('2026-12-21T12:00:00Z');
const ago = (d: number) => new Date(now.getTime() - d * DAY).toISOString();
const base: RenameStatus = { days: 6, lastSeenAt: ago(1), namer: false, namedAt: ago(10), myLastRenameAt: null, renamesToday: 0 };

describe('kim isim değiştirebilir', () => {
  it('6 farklı gün gören hesaplı kişi değiştirir', () => {
    expect(renameBlock(base, false, now)).toBeNull();
  });
  it('engeller sırayla', () => {
    expect(renameBlock(base, true, now)?.code).toBe('need_account');
    expect(renameBlock({ ...base, namer: true }, false, now)?.code).toBe('already_namer');
    expect(renameBlock({ ...base, days: 5 }, false, now)?.code).toBe('need_days');
    expect(renameBlock({ ...base, lastSeenAt: ago(31) }, false, now)?.code).toBe('need_recent');
    expect(renameBlock({ ...base, renamesToday: 3 }, false, now)?.code).toBe('rate_limit');
  });
  it('yeni isim 3 gün korunur', () => {
    const b = renameBlock({ ...base, namedAt: ago(2) }, false, now);
    expect(b?.code).toBe('name_fresh');
    expect(b?.until?.toISOString()).toBe(new Date(Date.parse(ago(2)) + 3 * DAY).toISOString());
    expect(renameBlock({ ...base, namedAt: ago(3.01) }, false, now)).toBeNull();
  });
  it('aynı kişi aynı kediyi 7 günde bir', () => {
    expect(renameBlock({ ...base, myLastRenameAt: ago(6) }, false, now)?.code).toBe('rename_cooldown');
    expect(renameBlock({ ...base, myLastRenameAt: ago(8) }, false, now)).toBeNull();
  });
  it('günler İstanbul saatine göre sayılır; aynı gün tek', () => {
    // 21:30Z ve 22:30Z: İstanbul'da (UTC+3) iki ayrı gün
    expect(istanbulDays(['2026-12-20T20:30:00Z', '2026-12-20T21:30:00Z', '2026-12-20T10:00:00Z'])).toBe(2);
  });
});

describe('isim yardımcıları', () => {
  it('İsim kralı aynı anda 3 kedi', () => {
    expect(isNameKing({ held: 3, taken: 0, lost: 0 })).toBe(true);
    expect(isNameKing({ held: 2, taken: 5, lost: 0 })).toBe(false);
    expect(isNameKing(null)).toBe(false);
  });
  it('bildirim başlangıcı', () => {
    expect(nameEventsSince('2026-12-20T00:00:00.000Z', now)).toBe('2026-12-20T00:00:00.000Z');
    expect(nameEventsSince(null, now)).toBe(ago(7));
    expect(nameEventsSince('bozuk', now)).toBe(ago(7));
  });
  it('sunucu hataları koda çevrilir', () => {
    expect(ruleError(new Error('keddy:need_days'))).toBe('need_days');
    expect(ruleError(new Error('keddy:bad_name'))).toBe('bad_name');
  });
});
