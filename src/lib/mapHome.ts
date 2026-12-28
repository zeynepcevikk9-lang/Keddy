// Alt menüdeki "Harita"ya dokunulunca harita ilk açılıştaki hâline döner.
const EVENT = 'keddy:map-home';
export const VIEW_KEY = 'keddy.mapView';

/** Son bakılan yeri unutur; harita zaten açıksa ona da haber verir. */
export function goMapHome() {
  try {
    sessionStorage.removeItem(VIEW_KEY);
  } catch {
    /* gizli mod */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onMapHome(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
