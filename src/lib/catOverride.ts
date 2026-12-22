// "Fotoğrafta kedi var" onayları: kedi kontrolünün kedi bulamadığı fotoğraflar için günde en çok
// OVERRIDE_LIMIT kez onay verilebilir. Tarayıcıda tutulur (atlatılabilir); amacı kedi olmayan
// fotoğrafları alışkanlıkla onaylayıp geçmeyi zorlaştırmak. "Emin değilim" sonuçları sayılmaz.
const KEY = 'keddy.catOverrides';
export const OVERRIDE_LIMIT = 3;
const DAY = 24 * 60 * 60 * 1000;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function recent(store: Store, now: number): number[] {
  try {
    const list = JSON.parse(store.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((t): t is number => typeof t === 'number' && now - t < DAY && t <= now) : [];
  } catch {
    return [];
  }
}

export function canOverride(store: Store = localStorage, now = Date.now()): boolean {
  return recent(store, now).length < OVERRIDE_LIMIT;
}

export function recordOverride(store: Store = localStorage, now = Date.now()) {
  try {
    store.setItem(KEY, JSON.stringify([...recent(store, now), now]));
  } catch {
    // depolama kapalıysa sınır uygulanmaz
  }
}
