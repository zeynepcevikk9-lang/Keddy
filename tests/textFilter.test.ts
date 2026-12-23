import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as F from '../src/lib/textFilter';

const sql = readFileSync(new URL('../supabase/migrations/0017_comment_filter.sql', import.meta.url), 'utf8');
// Küfür listelerinin son hâli 0019'da; iletişim desenleri 0017'de.
const sqlWords = readFileSync(new URL('../supabase/migrations/0019_security_hardening.sql', import.meta.url), 'utf8');
const corpus = readFileSync(new URL('../supabase/tests/95_comment_filter.sql', import.meta.url), 'utf8');
function sqlList(tag: string): string[] {
  const line = sqlWords.split('\n').find((l) => l.includes(`-- text-filter:${tag}`));
  if (!line) throw new Error(`no ${tag} list in SQL`);
  return [...line.slice(line.indexOf('array['), line.lastIndexOf(']')).matchAll(/'([^']*)'/g)].map((m) => m[1]);
}
/** Örnek cümleler SQL testindedir; iki süzgeç de aynı örneklerle sınanır. */
function samples(want: string): string[] {
  const body = corpus.split(`-- samples:${want}\n`)[1].split('-- end')[0];
  return [...body.matchAll(/^\s*\(\$s\$([^]*?)\$s\$\)/gm)].map((m) => m[1]);
}

describe('yorum süzgeci', () => {
  it('SQL ile aynı listeler', () => {
    expect(sqlList('exact')).toEqual(F.EXACT);
    expect(sqlList('exact_tr')).toEqual(F.EXACT_TR);
    expect(sqlList('prefix')).toEqual(F.PREFIX);
    expect(sqlList('prefix_tr')).toEqual(F.PREFIX_TR);
    expect(sqlList('contains')).toEqual(F.CONTAINS);
    expect(sqlList('phrases')).toEqual(F.PHRASES);
    expect(sqlList('leet')).toEqual(F.LEET_EXACT);
  });
  it('SQL ile aynı iletişim desenleri', () => {
    const inSql = sql.split('\n').filter((l) => l.endsWith('-- text-filter:contact')).map((l) => l.slice(l.indexOf("'") + 1, l.lastIndexOf("'")));
    expect(inSql).toEqual(F.CONTACT.map((r) => r.source.replaceAll('\\/', '/')));
  });
  it('liste sözcükleri katlanmış biçimde (tekrar eden harf yok)', () => {
    for (const w of [...F.EXACT, ...F.EXACT_TR, ...F.PREFIX, ...F.PREFIX_TR, ...F.CONTAINS]) expect(w).not.toMatch(/(.)\1/);
    for (const w of [...F.EXACT, ...F.PREFIX, ...F.CONTAINS, ...F.PHRASES]) expect(w).toMatch(/^[a-zı ]+$/);
  });
  it.each(['bad_words', 'address', 'contact', 'ok'])('örnekler: %s', (want) => {
    const list = samples(want);
    expect(list.length).toBeGreaterThan(5);
    for (const s of list) expect(F.textProblem(s) ?? 'ok', s).toBe(want);
  });
  it('semt alanı: açık adres gösterilmez, semt ve cadde adı kalır', () => {
    for (const a of ['Selami Ali Sokak', 'Bülbül Sk. No:4', 'Moda Cad. 12/3', 'Yıldız Apartmanı', 'No 7']) expect(F.safeArea(a), a).toBe('');
    for (const a of ['Üsküdar', 'Moda', 'İstiklal Caddesi', 'Cihangir', '19 Mayıs', 'Kuzguncuk']) expect(F.safeArea(a), a).toBe(a);
  });
});
