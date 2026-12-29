import { beforeEach, describe, expect, it, vi } from 'vitest';
import { translate } from '../src/i18n';
import { ruleError } from '../src/lib/matching';

const idb = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k),
  set: async (k: string, v: unknown) => void idb.set(k, v),
  del: async (k: string) => void idb.delete(k),
}));
const mem = new Map<string, string>();
const at = { area: 'Moda', lat: 40.9836, lng: 29.0257 };

describe('kendi kedini sil (deneme modu)', () => {
  beforeEach(() => {
    mem.clear();
    idb.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
  });
  const open = async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const s = new LocalStore();
    await s.init();
    return s;
  };

  it('kedi, görmeleri, yorumları, takibi, takma adı ve fotoğrafı gider; diğer kediye dokunulmaz', async () => {
    const s = await open();
    const a = (await s.createCat({ ...at, name: 'Pamuk', photo: new Blob(['a']) })).cat.id;
    const b = (await s.createCat({ ...at, name: 'Boncuk', photo: new Blob(['b']) })).cat.id;
    for (const id of [a, b]) {
      await s.addComment(id, 'çok tatlı', []);
      await s.setFollow(id, true);
      await s.setCatNickname(id, 'Minnoş');
    }
    expect(idb.size).toBe(2);
    expect(await s.deleteCat(a)).toBe('deleted');
    expect((await s.listCats()).map((c) => c.id)).toEqual([b]);
    expect((await s.mySightings()).map((x) => x.catId)).toEqual([b]);
    expect(await s.listComments(a)).toEqual([]);
    expect(await s.listComments(b)).toHaveLength(1);
    expect((await s.myFollows()).map((f) => f.catId)).toEqual([b]);
    expect(Object.keys(await s.myNicknames())).toEqual([b]);
    expect(idb.size).toBe(1);
    expect(await s.resolveCatId(a)).toBeNull();
    await expect(s.deleteCat(a)).rejects.toThrow('keddy:cat_gone');
  });

  it('katılmış çift kayıt da silinir, haritada yeniden belirmez', async () => {
    const s = await open();
    const a = (await s.createCat({ ...at, name: 'Pamuk', photo: new Blob(['a']) })).cat.id;
    const b = (await s.createCat({ ...at, name: 'Pamuk 2', photo: new Blob(['b']) })).cat.id;
    await s.reportCat(b, 'duplicate', a);
    const kept = (await s.listCats())[0].id;
    await s.deleteCat(kept);
    expect(await s.listCats()).toEqual([]);
    expect(await s.resolveCatId(kept === a ? b : a)).toBeNull();
    expect(idb.size).toBe(0);
  });

  it('başkasının kedisi silinemez', async () => {
    const s = await open();
    const id = (await s.createCat({ ...at, name: 'Pamuk', photo: new Blob(['a']) })).cat.id;
    const key = [...mem.keys()].find((k) => k.endsWith('.cats'))!;
    mem.set(key, JSON.stringify([{ ...JSON.parse(mem.get(key)!)[0], firstDiscovererId: 'baskasi' }]));
    await expect(s.deleteCat(id)).rejects.toThrow('keddy:not_your_cat');
    expect(await s.listCats()).toHaveLength(1);
  });

  it('sunucu hatası okunur metne çevrilir', () => {
    expect(ruleError(new Error('keddy:not_your_cat'))).toBe('not_your_cat');
    expect(translate('tr', 'catDelete.button', { name: 'Pamuk' })).toBe('Pamuk kedisini sil');
    expect(translate('en', 'catDelete.deleted', { name: 'Pamuk' })).toBe('Pamuk was deleted.');
  });
});
