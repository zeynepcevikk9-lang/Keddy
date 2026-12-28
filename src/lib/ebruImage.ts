// Hazır ebru resimleri: her desen oturumda bir kez boyanır, sonra düz bir resim gibi kullanılır.
// Koleksiyondaki küçük kart ile kedi sayfasındaki büyük kart aynı resmi paylaşır.
import { EBRU_H, EBRU_W, type EbruSpec, paintEbru } from './ebruPaint';

export type EbruJob = { key: string; spec: EbruSpec; scale: number; rim: boolean };

/** Anahtar → resim adresi. Kenar resimleri küçüktür (~100 KB); sınır aşılınca en eskisi bırakılır. */
const MAX = 160;
const done = new Map<string, string>();
const waiting = new Map<string, { job: EbruJob; want: Set<(url: string) => void> }>();
let running = false;

export const readyEbru = (key: string) => done.get(key);

/** Deseni sıraya koyar. Dönen işlev beklemekten vazgeçer; kimse beklemiyorsa desen hiç boyanmaz. */
export function requestEbru(job: EbruJob, onReady: (url: string) => void): () => void {
  const known = done.get(job.key);
  if (known) {
    onReady(known);
    return () => {};
  }
  const w = waiting.get(job.key) ?? { job, want: new Set() };
  w.want.add(onReady);
  waiting.set(job.key, w);
  if (!running) {
    running = true;
    window.setTimeout(pump, 0);
  }
  return () => {
    w.want.delete(onReady);
    if (!w.want.size && waiting.get(job.key) === w) waiting.delete(job.key);
  };
}

/** Sıradan birer birer boyar; aralarda dokunma ve çizime yer bırakır. */
async function pump() {
  for (;;) {
    // Kapalı kartın arkası (bütün desen) önce: açılışta ilk o görünür.
    const next = [...waiting.values()].find((w) => !w.job.rim) ?? waiting.values().next().value;
    if (!next) break;
    const { job } = next;
    const url = await render(job).catch(() => '');
    waiting.delete(job.key);
    if (url) {
      done.set(job.key, url);
      next.want.forEach((f) => f(url));
      if (done.size > MAX) {
        const [oldest, old] = done.entries().next().value!;
        done.delete(oldest);
        URL.revokeObjectURL(old); // ekrandaki <img> çözülmüş resmini korur
      }
    }
    await new Promise((r) => window.setTimeout(r, 0));
  }
  running = false;
}

async function render({ spec, scale, rim }: EbruJob): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = EBRU_W * scale;
  canvas.height = EBRU_H * scale;
  canvas.getContext('2d')!.putImageData(new ImageData(paintEbru(spec, scale, rim), canvas.width, canvas.height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  canvas.width = canvas.height = 0; // iPhone tuval belleğini hemen geri versin
  return blob ? URL.createObjectURL(blob) : '';
}
