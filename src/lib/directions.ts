// Yol tarifi: kedinin haritada gösterilen YAKLAŞIK konumuna (hücre merkezi; kesin nokta değil) yürüyüş tarifi.
// iPhone/iPad'de Apple Haritalar, diğer cihazlarda Google Haritalar açılır.

export type LatLngLike = { lat: number; lng: number };

export function isApplePlatform(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints) {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
}

const fmt = (n: number) => n.toFixed(5);

export function directionsUrl(to: LatLngLike, apple = isApplePlatform()): string {
  const dest = `${fmt(to.lat)},${fmt(to.lng)}`;
  return apple
    ? `https://maps.apple.com/?daddr=${dest}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
}
