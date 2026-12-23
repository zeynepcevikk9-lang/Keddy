// Animasyon tercihi: telefonun "hareketi azalt" ayarı ya da Profil'deki "Animasyonları azalt" düğmesi.
// İkisinden biri açıksa süs animasyonları hiç oynamaz (html.calm sınıfı, styles.css).
const KEY = 'keddy.calm';

export function calmPref(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Hareket azaltılsın mı? Animasyona bağlı bileşenler çizmeden önce buna bakar. */
export function isCalm(): boolean {
  if (calmPref()) return true;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function applyCalm() {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm', calmPref());
}

export function setCalmPref(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* gizli sekme: tercih bu açılışlık kalır */
  }
  applyCalm();
}
