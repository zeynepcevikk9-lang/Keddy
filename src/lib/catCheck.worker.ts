// Kedi kontrolünün arka plan işçisi: model burada hazırlanır ve çalışır, kamera ekranı bu sırada donmaz.
import type { WorkerReply, WorkerRequest } from './catCheck';
import { loadModel, runCatCheck, warmModel } from './catModel';

const reply = (m: WorkerReply) => (self as unknown as { postMessage(m: WorkerReply): void }).postMessage(m);

/** Eski Safari (17 öncesi) işçide ekran kartını kullanamaz: o zaman kontrol sayfanın kendisinde çalışır. */
const supported = () => {
  try {
    return !!new OffscreenCanvas(1, 1).getContext('webgl2');
  } catch {
    return false;
  }
};

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  const { id, type } = data;
  try {
    if (!supported()) return reply({ id, error: 'unsupported' });
    if (type === 'check') return reply({ id, result: await runCatCheck(data.photo) });
    await (type === 'warm' ? warmModel() : loadModel());
    reply({ id });
  } catch (e) {
    reply({ id, error: String(e) });
  }
};
