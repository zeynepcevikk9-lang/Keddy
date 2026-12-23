// Bağlantı durumu ve ağ hatalarını tanıma (depo ve çevrimdışı kuyruk ortak kullanır).
export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Sunucunun verdiği bir hata değil, isteğin hiç ulaşamaması. */
export const isNetworkError = (e: unknown) =>
  e instanceof TimeoutError || /failed to fetch|networkerror|load failed|network request failed|network connection was lost|appears to be offline/i.test(String((e as Error)?.message ?? e));

export class TimeoutError extends Error {
  constructor() {
    super('timeout');
    this.name = 'TimeoutError';
  }
}

/** Vapurda/metroda bağlantı "var" görünüp yanıt vermeyebilir: kullanıcı sonsuza dek beklemesin. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new TimeoutError()), ms);
    p.then(resolve, reject).finally(() => clearTimeout(id));
  });
}
