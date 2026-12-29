import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const here = { verdict: 'cat', isCat: true, score: 0.9, raw: 0.9 };
const inWorker = { verdict: 'notcat', isCat: false, score: 0, raw: 0 };
const model = { loadModel: vi.fn(async () => ({})), warmModel: vi.fn(async () => {}), runCatCheck: vi.fn(async () => here), MODEL_DIR: '/' };
vi.mock('../src/lib/catModel', () => model);

type Msg = { id: number; type: string };
/** İşçi yerine geçer: her isteğe `answer` ile cevap verir. */
function fakeWorker(answer: (m: Msg, w: { onmessage?: (e: unknown) => void; onerror?: () => void }) => void) {
  vi.stubGlobal('OffscreenCanvas', class {});
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (e: unknown) => void;
      onerror?: () => void;
      postMessage(m: Msg) {
        queueMicrotask(() => answer(m, this));
      }
      terminate() {}
    },
  );
}
const photo = new Blob(['x']);
const check = async () => (await import('../src/lib/catCheck')).checkCatPhoto(photo);

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('kedi kontrolü işçide çalışır', () => {
  it('işçi varsa sonucu işçiden alır, sayfada model yüklenmez', async () => {
    fakeWorker((m, w) => w.onmessage?.({ data: { id: m.id, result: m.type === 'check' ? inWorker : undefined } }));
    expect(await check()).toEqual(inWorker);
    expect(model.runCatCheck).not.toHaveBeenCalled();
  });
  it('işçi desteklenmiyorsa sayfada çalışır', async () => {
    fakeWorker((m, w) => w.onmessage?.({ data: { id: m.id, error: 'unsupported' } }));
    expect(await check()).toEqual(here);
  });
  it('işçi dosyası yüklenemezse sayfada çalışır', async () => {
    fakeWorker((_, w) => w.onerror?.());
    expect(await check()).toEqual(here);
  });
  it('işçi takılırsa beklemeyi bırakıp sayfada çalışır', async () => {
    vi.useFakeTimers();
    fakeWorker((m, w) => m.type === 'load' && w.onmessage?.({ data: { id: m.id } }));
    const r = check();
    await vi.advanceTimersByTimeAsync(46_000);
    expect(await r).toEqual(here);
  });
  it('model indirilemezse kontrol atlanır (null)', async () => {
    fakeWorker((m, w) => w.onmessage?.({ data: { id: m.id, error: 'Failed to fetch' } }));
    expect(await check()).toBeNull();
    expect(model.runCatCheck).not.toHaveBeenCalled();
  });
});
