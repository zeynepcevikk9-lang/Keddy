// Yeni sürüm uyarısı için küçük bir durum deposu: service worker yeni sürümü indirip beklemeye alınca
// main.tsx burayı haberdar eder, UpdateBanner şeridi gösterir, kullanıcı "Yenile"ye basınca sürüm devreye girer.

type Apply = () => Promise<void> | void;

let ready = false;
let apply: Apply | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function subscribeUpdate(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function updateReady(): boolean {
  return ready;
}

/** Yeni sürüm beklemede: şeridi göster. */
export function markUpdateReady(fn: Apply) {
  apply = fn;
  ready = true;
  emit();
}

/** "Yenile": bekleyen sürümü devreye sokar ve sayfayı yeniler. */
export async function applyUpdate(reload: () => void = () => window.location.reload()) {
  const fn = apply;
  ready = false;
  emit();
  try {
    await fn?.();
  } finally {
    // Bazı tarayıcılarda controllerchange gelmeyebilir: kısa bir süre sonra yine de yenile.
    setTimeout(reload, 1500);
  }
}

/** Şimdilik kapat: bu oturumda bir daha gösterilmez; uygulama yeniden açılınca tekrar sorulur. */
export function dismissUpdate() {
  ready = false;
  emit();
}

/** Testler için. */
export function resetUpdateState() {
  ready = false;
  apply = null;
  listeners.clear();
}
