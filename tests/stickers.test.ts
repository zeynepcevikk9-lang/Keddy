// Koleksiyondaki çıkartmalar: hangi kedi, hangi fotoğraf, ne zaman kesilir.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stickerCats } from '../src/lib/stickerCats';

const idb = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({ get: async (k: string) => idb.get(k), set: async (k: string, v: unknown) => void idb.set(k, v) }));
const cutPhoto = vi.fn();
vi.mock('../src/lib/catCutRun', () => ({ cutPhoto: (...a: unknown[]) => cutPhoto(...a) }));
vi.mock('../src/lib/image', () => ({ loadImage: async (u: string) => ({ u }) }));
vi.mock('../src/lib/sticker', () => ({ renderSticker: async (img: { u: string }) => new Blob([img.u]) }));

describe('koleksiyon listesi', () => {
  const cats = [{ id: 'a', name: 'Reis' }, { id: 'b', name: 'Ada' }, { id: 'c', name: 'Görmediğim' }];
  const see = (catId: string, day: string, photoPath: string | null) => ({ catId, createdAt: `2026-12-${day}T09:00:00Z`, photoPath });
  it('yalnızca gördüklerim, en son görülen başta, en yeni kendi fotoğrafımla', () => {
    const list = stickerCats(cats, [see('a', '01', 'a1'), see('b', '02', 'b1'), see('a', '03', 'a2'), see('silinmis', '04', 'x')], {});
    expect(list).toEqual([{ id: 'a', name: 'Reis', photoPath: 'a2' }, { id: 'b', name: 'Ada', photoPath: 'b1' }]);
  });
  it('son görmenin fotoğrafı yoksa bir önceki; takma ad ikinci günden sonra', () => {
    expect(stickerCats(cats, [see('a', '01', 'a1'), see('a', '03', null)], { a: 'Paşam' })[0]).toEqual({ id: 'a', name: 'Paşam', photoPath: 'a1' });
    expect(stickerCats(cats, [see('a', '01', 'a1')], { a: 'Paşam' })[0].name).toBe('Reis');
  });
});

describe('otomatik kesim', () => {
  let box: typeof import('../src/lib/stickerBox');
  beforeEach(async () => {
    idb.clear();
    cutPhoto.mockReset().mockResolvedValue({ sure: true });
    vi.stubGlobal('window', globalThis);
    vi.resetModules();
    box = await import('../src/lib/stickerBox');
  });
  const url = (p: string) => async () => `http://x/${p}`;
  const until = (p: string, want: (s: unknown) => boolean) => vi.waitFor(() => expect(want(box.knownSticker(p))).toBe(true));

  it('bir kez keser, telefona yazar; sonraki açılışta yeniden kesmez', async () => {
    box.watchSticker('p1', url('p1'), () => {});
    await until('p1', (s) => typeof s === 'object');
    await vi.waitFor(() => expect(idb.has('keddy.sticker.p1')).toBe(true));
    vi.resetModules();
    box = await import('../src/lib/stickerBox');
    box.watchSticker('p1', url('p1'), () => {});
    await until('p1', (s) => typeof s === 'object');
    expect(cutPhoto).toHaveBeenCalledTimes(1);
  });
  it('kedi seçilemezse bunu da hatırlar; kullanıcı kesince onunki geçerli', async () => {
    cutPhoto.mockResolvedValue({ sure: false });
    box.watchSticker('p1', url('p1'), () => {});
    await until('p1', (s) => s === 'none');
    await vi.waitFor(() => expect(idb.get('keddy.sticker.p1')).toEqual({ png: null }));
    await box.setSticker('p1', new Blob(['elle']));
    expect(box.isSticker(box.knownSticker('p1'))).toBe(true);
    expect((idb.get('keddy.sticker.p1') as { png: ArrayBuffer }).png.byteLength).toBe(4);
  });
  it('ağ hatası saklanmaz, yeniden denenir', async () => {
    cutPhoto.mockRejectedValueOnce(new Error('offline'));
    const stop = box.watchSticker('p1', url('p1'), () => {});
    await until('p1', (s) => s === 'fail');
    expect(idb.size).toBe(0);
    stop();
    box.watchSticker('p1', url('p1'), () => {});
    await until('p1', (s) => typeof s === 'object');
  });
  it('sırayla keser; açık olan kedi öne geçer, ekrandan çıkan kesilmez', async () => {
    const order: string[] = [];
    let release = () => {};
    cutPhoto.mockImplementation(async (img: { u: string }) => {
      order.push(img.u.slice(9));
      if (order.length === 1) await new Promise<void>((r) => (release = r));
      return { sure: true };
    });
    box.watchSticker('a', url('a'), () => {});
    await vi.waitFor(() => expect(order).toEqual(['a']));
    const stop = box.watchSticker('b', url('b'), () => {});
    box.watchSticker('c', url('c'), () => {});
    await until('c', (s) => s === 'cut');
    box.watchSticker('d', url('d'), () => {}, true);
    await until('d', (s) => s === 'cut');
    stop();
    release();
    await until('c', (s) => typeof s === 'object');
    expect(order).toEqual(['a', 'd', 'c']);
  });
});
