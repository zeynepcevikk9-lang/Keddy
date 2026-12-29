// Kedi çıkartmaları: kullanıcının kendi fotoğrafından bir kez kesilir, telefonda (IndexedDB) saklanır.
// Fotoğrafın yolu değişmediği için anahtar odur. Kesimler sırayla yapılır: aynı anda birkaçı telefonu dondurur.
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { loadImage } from './image';
import { cutPhoto } from './catCutRun';
import { renderSticker } from './sticker';

const PREFIX = 'keddy.sticker.';
export type Sticker = { url: string; blob: Blob };
/** look: telefonda aranıyor. cut: kesiliyor. none: kedi seçilemedi, kullanıcı dokunmalı. fail: şimdi olmadı (ağ). */
export type StickerState = Sticker | 'look' | 'cut' | 'none' | 'fail';
/** Safari, IndexedDB'deki Blob'u bazen okuyamıyor; baytlar saklanır. null: kedi seçilemedi. */
type Saved = { png: ArrayBuffer | null };

export const isSticker = (s: StickerState): s is Sticker => typeof s === 'object';

type Listener = (s: StickerState) => void;
type Job = { path: string; photoUrl: () => Promise<string> };
const known = new Map<string, StickerState>();
const listeners = new Map<string, Set<Listener>>();
let queue: Job[] = [];
let running = false;

export const knownSticker = (path: string): StickerState => known.get(path) ?? 'look';

function tell(path: string, s: StickerState) {
  const old = known.get(path);
  known.set(path, s);
  listeners.get(path)?.forEach((l) => l(s));
  if (old && isSticker(old)) window.setTimeout(() => URL.revokeObjectURL(old.url), 1000);
}
const toSticker = (blob: Blob): Sticker => ({ blob, url: URL.createObjectURL(blob) });

/** Kesimi saklar. Yer yoksa ya da gizli sekmede yalnızca bu açılışta durur. */
async function save(path: string, blob: Blob | null) {
  try {
    await idbSet(PREFIX + path, { png: blob && (await blob.arrayBuffer()) } satisfies Saved);
  } catch {
    /* saklanamadı: bir sonraki açılışta yeniden kesilir */
  }
}

/** Kullanıcının dokunarak düzelttiği kesim, otomatik kesimin yerine geçer. */
export async function setSticker(path: string, blob: Blob) {
  tell(path, toSticker(blob));
  await save(path, blob);
}

/** Silinen fotoğrafın çıkartması telefonda kalmasın. */
export async function forgetSticker(path: string) {
  const s = known.get(path);
  known.delete(path);
  if (s && isSticker(s)) window.setTimeout(() => URL.revokeObjectURL(s.url), 1000);
  await idbDel(PREFIX + path).catch(() => {});
}

/**
 * Fotoğrafın çıkartmasını izler: önce telefondaki, yoksa sıraya girip kesilir. Dönen işlev izlemeyi bırakır;
 * kimsenin beklemediği kesim yapılmaz. `first`: sıranın başına geçer (açık olan kedi).
 */
export function watchSticker(path: string, photoUrl: () => Promise<string>, on: Listener, first = false): () => void {
  const mine = listeners.get(path) ?? new Set<Listener>();
  listeners.set(path, mine.add(on));
  const enqueue = () => {
    if (!mine.size) return;
    const waiting = queue.find((j) => j.path === path);
    if (waiting && !first) return;
    queue = queue.filter((j) => j !== waiting);
    queue[first ? 'unshift' : 'push']({ path, photoUrl });
    tell(path, 'cut');
    void run();
  };
  const now = known.get(path);
  if (now === undefined || now === 'look') {
    known.set(path, 'look');
    void idbGet<Saved>(PREFIX + path)
      .catch(() => undefined)
      .then((s) => {
        if (known.get(path) !== 'look') return;
        if (s) tell(path, s.png ? toSticker(new Blob([s.png], { type: 'image/png' })) : 'none');
        else enqueue();
      });
  } else if (now === 'fail' || (now === 'cut' && current !== path)) enqueue();
  return () => void mine.delete(on);
}

let current = '';
async function run() {
  if (running) return;
  running = true;
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { path, photoUrl } = job;
    if (!listeners.get(path)?.size) {
      known.delete(path); // ekrandan çıktı; yeniden görünürse baştan bakılır
      continue;
    }
    current = path;
    try {
      const url = await photoUrl();
      if (!url) throw new Error('no photo');
      const img = await loadImage(url);
      const cut = await cutPhoto(img);
      const blob = cut?.sure ? await renderSticker(img, cut) : null;
      // Bu arada kullanıcı kendisi kestiyse onunki kalır.
      if (known.get(path) === 'cut') {
        tell(path, blob ? toSticker(blob) : 'none');
        await save(path, blob);
      }
    } catch {
      if (known.get(path) === 'cut') tell(path, 'fail');
    }
    current = '';
    await new Promise((r) => setTimeout(r, 60)); // dokunuşlar araya girebilsin
  }
  running = false;
}
