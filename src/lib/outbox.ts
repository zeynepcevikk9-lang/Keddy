// Çevrimdışı yakalanan kediler: bağlantı yokken cihazda (IndexedDB) bekler, bağlantı gelince yüklenir.
// - Konum kediyle aynı kurala uyar: cihazda bile yalnızca ~150 m'lik hücresi tutulur, tam yer yazılmaz.
// - Her kaydın kimliği (id) baştan bellidir ve sunucuya onunla gider: yarıda kalan bir yükleme
//   yeniden denenince ikinci bir kedi ya da görme oluşmaz.
// - Görme zamanını sunucu yazar (geçmiş tarihli kayıt yok): kedi, yüklendiği gün sayılır.
import { del as idbDel, get as idbGet, keys as idbKeys, set as idbSet } from 'idb-keyval';
import { snapToCell } from './geo';
import { type Coat, type RuleError, ruleError } from './matching';
import type { MomentId } from './moments';
import { isNetworkError } from './net';

const PREFIX = 'keddy.outbox.';
export const OUTBOX_MAX = 30;

export type PendingProblem = 'notcat' | 'unsure' | RuleError;
export type Pending = {
  id: string;
  userId: string;
  /** Tanıdık bir kediyse onun kimliği; yeni kediyse null. */
  catId: string | null;
  name: string;
  area: string;
  lat: number;
  lng: number;
  photo: ArrayBuffer; // Safari, IndexedDB'deki Blob'u bazen okuyamıyor
  coat: Coat | null;
  moment: MomentId | null;
  galleryHidden: boolean;
  /** Kedi kontrolü çevrimdışıyken yapılamadı: yüklemeden önce yapılır. */
  unchecked: boolean;
  at: number;
  /** Kendiliğinden yüklenemeyecek kayıt: kullanıcı karar verir. */
  problem: PendingProblem | null;
};
export type NewPending = Omit<Pending, 'photo' | 'at' | 'problem'> & { photo: Blob };

export class OutboxFullError extends Error {}

/** Hata sonrası ne yapılır? stop: bağlantı yok, sonra dene. wait: bu kayıt beklesin. Kod: kullanıcı karar versin. */
export function afterError(e: unknown): 'stop' | 'wait' | RuleError {
  if (isNetworkError(e)) return 'stop';
  const code = ruleError(e);
  // Bekleme süresi ve günlük sınır kendiliğinden geçer.
  if (!code || code === 'cooldown' || code === 'rate_limit') return 'wait';
  return code;
}

let items: Pending[] = [];
let owner: string | null = null;
let sending = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const setItems = (next: Pending[]) => {
  items = next.sort((a, b) => a.at - b.at);
  emit();
};

export function subscribeOutbox(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const outboxItems = () => items;

async function readAll(userId: string): Promise<Pending[]> {
  const ks = (await idbKeys()).filter((k): k is string => typeof k === 'string' && k.startsWith(PREFIX));
  const all = await Promise.all(ks.map((k) => idbGet<Pending>(k)));
  return all.filter((p): p is Pending => p?.userId === userId);
}

/** Bu hesabın bekleyen kayıtlarını okur (başka hesabın kaydı ne görünür ne yüklenir). */
export async function loadOutbox(userId: string | null) {
  owner = userId;
  const list = userId ? await readAll(userId).catch(() => []) : [];
  if (owner === userId) setItems(list);
}

export async function addToOutbox(p: NewPending): Promise<void> {
  if (items.length >= OUTBOX_MAX) throw new OutboxFullError('outbox full');
  const cell = snapToCell(p);
  const row: Pending = { ...p, lat: cell.lat, lng: cell.lng, photo: await p.photo.arrayBuffer(), at: Date.now(), problem: null };
  await idbSet(PREFIX + row.id, row);
  // Tarayıcı yer açmak için silmesin (izin sorulmaz; tarayıcı kendisi karar verir).
  void globalThis.navigator?.storage?.persist?.().catch(() => false);
  if (owner === row.userId) setItems([...items.filter((x) => x.id !== row.id), row]);
}

export async function removePending(id: string) {
  await idbDel(PREFIX + id);
  setItems(items.filter((x) => x.id !== id));
}

export async function patchPending(id: string, patch: Partial<Pending>) {
  const cur = await idbGet<Pending>(PREFIX + id);
  if (!cur) return;
  const next = { ...cur, ...patch };
  await idbSet(PREFIX + id, next);
  setItems(items.map((x) => (x.id === id ? next : x)));
}

/** Misafir çıkış yapınca hesabı da biter: bekleyenleri kimse yükleyemez. */
export async function clearOutbox(userId: string) {
  for (const p of await readAll(userId).catch(() => [])) await idbDel(PREFIX + p.id).catch(() => {});
  setItems(items.filter((x) => x.userId !== userId));
}

export type Sender = {
  send: (p: Pending, photo: Blob) => Promise<unknown>;
  /** Cihazdaki kedi kontrolü; model yüklenemezse null. */
  check: (photo: Blob) => Promise<'cat' | 'unsure' | 'notcat' | null>;
};

/** Bekleyenleri sırayla yükler, yüklenen kedilerin adlarını döner. Aynı anda tek sekme çalıştırır. */
export async function flushOutbox(userId: string, sender: Sender): Promise<string[]> {
  if (sending) return [];
  sending = true;
  try {
    const locks = globalThis.navigator?.locks;
    if (!locks) return await run(userId, sender);
    return await locks.request('keddy-outbox', { ifAvailable: true }, (lock) => (lock ? run(userId, sender) : []));
  } finally {
    sending = false;
  }
}

async function run(userId: string, { send, check }: Sender): Promise<string[]> {
  const sent: string[] = [];
  for (const { id } of (await readAll(userId)).sort((a, b) => a.at - b.at)) {
    const p = await idbGet<Pending>(PREFIX + id); // bu arada silinmiş olabilir
    if (!p || p.problem) continue;
    const photo = new Blob([p.photo], { type: 'image/jpeg' });
    if (p.unchecked) {
      const verdict = await check(photo).catch(() => null);
      if (verdict === 'notcat' || verdict === 'unsure') {
        await patchPending(id, { problem: verdict });
        continue;
      }
    }
    try {
      await send(p, photo);
    } catch (e) {
      const next = afterError(e);
      if (next === 'stop') break;
      if (next !== 'wait') await patchPending(id, { problem: next });
      continue;
    }
    await removePending(id);
    sent.push(p.name);
  }
  return sent;
}
